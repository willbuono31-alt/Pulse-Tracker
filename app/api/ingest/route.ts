import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createHmac } from 'crypto'
import { parseEmail } from '@/lib/parsers'
import { parseSaleConfirmed } from '@/lib/parsers/sale-confirmed'

export const runtime = 'nodejs'

const MAX_AGE_MS = 5 * 60 * 1000 // 5 minutes

export async function POST(req: NextRequest) {
  const signature = req.headers.get('x-pulse-signature')
  const timestampHeader = req.headers.get('x-pulse-timestamp')

  if (!signature || !timestampHeader) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 401 })
  }

  // Reject stale requests
  const timestamp = parseInt(timestampHeader, 10)
  if (isNaN(timestamp) || Date.now() - timestamp > MAX_AGE_MS) {
    return NextResponse.json({ error: 'Request too old' }, { status: 401 })
  }

  const rawBody = await req.text()

  // Verify HMAC-SHA256
  const expected = createHmac('sha256', process.env.INGEST_SECRET ?? '')
    .update(`${timestampHeader}.${rawBody}`)
    .digest('hex')

  if (!timingSafeEqual(signature, expected)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  let payload: IngestPayload
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { gmailMessageId, storeSlug, source, from: fromAddress, subject, date, textBody, htmlBody } = payload

  if (!gmailMessageId || !storeSlug || !source || !fromAddress || !subject || !date) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  const supabase = createClient()

  // Dedupe: check if already processed
  const { data: existing } = await supabase
    .from('emails_raw')
    .select('id')
    .eq('gmail_message_id', gmailMessageId)
    .single()

  if (existing) {
    return NextResponse.json({ status: 'duplicate', id: existing.id })
  }

  // Store raw email (Phase 2 parser will process it)
  const { data, error } = await supabase
    .from('emails_raw')
    .insert({
      gmail_message_id: gmailMessageId,
      store_id: storeSlug,
      source,
      from_address: fromAddress,
      subject,
      received_at: new Date(date).toISOString(),
      text_body: textBody ?? null,
      html_body: htmlBody ?? null,
      parse_status: 'pending',
    })
    .select('id')
    .single()

  if (error) {
    console.error('Ingest insert error:', error)
    return NextResponse.json({ error: 'DB error' }, { status: 500 })
  }

  // Parse inline and write structured data
  const body = htmlBody ?? textBody ?? ''
  const parsed = parseEmail(subject, fromAddress, body)
  console.log(`[ingest] subject="${subject}" from="${fromAddress}" detected="${parsed.type}" bodyLen=${body.length} store="${storeSlug}"`)
  if (parsed.type === 'unrecognized') {
    console.log(`[ingest] UNRECOGNIZED body preview: ${body.slice(0, 300)}`)
  }

  if (parsed.type === 'sale') {
    const s = parsed.data
    // Insert into orders table; order_items gets a separate row for the item title
    const profitCents = Math.round(s.revenueCents * 0.20)
    const { data: order } = await supabase.from('orders').insert({
      email_id:      data.id,
      store_id:      storeSlug,
      ebay_order_id: s.ebayOrderId,
      buyer_username: s.buyerUsername,
      revenue_cents: s.revenueCents,
      profit_cents:  profitCents,
      profit_type:   'estimated',
      sold_at:       s.soldAt.toISOString(),
      parse_confidence: s.confidence,
    }).select('id').single()

    if (order) {
      await supabase.from('order_items').insert({
        order_id:        order.id,
        title:           s.itemTitle,
        quantity:        s.quantity,
        unit_price_cents: s.revenueCents,
      })
    }
    await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', data.id)
    await sendTelegramNotification(
      `🛒 *New Sale — ${storeSlug}*\n${s.itemTitle ?? 'Unknown item'}\n💰 $${(s.revenueCents / 100).toFixed(2)}`
    )
  } else if (parsed.type === 'payout') {
    const p = parsed.data
    await supabase.from('payouts').insert({
      email_id:    data.id,
      store_id:    storeSlug,
      amount_cents: p.amountCents,
      paid_at:     p.paidAt.toISOString().split('T')[0], // date only
      payout_type: p.payoutType,
    })
    await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', data.id)
  } else if (parsed.type === 'return_request' || parsed.type === 'refund') {
    const r = parsed.data
    await supabase.from('refunds').insert({
      email_id:     data.id,
      store_id:     storeSlug,
      amount_cents: r.amountCents,
      request_id:   r.requestId,
      refunded_at:  r.occurredAt.toISOString(),
    })
    await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', data.id)
  }
  if (parsed.type === 'cancel_request' || parsed.type === 'cancelled') {
    const c = parsed.data
    let orderId: string | null = null

    // Try exact order ID match first
    if (c.ebayOrderId) {
      const { data: order } = await supabase
        .from('orders')
        .select('id')
        .eq('ebay_order_id', c.ebayOrderId)
        .single()
      orderId = order?.id ?? null
    }

    // Fallback: most recent non-cancelled order for this store (last 30 days)
    if (!orderId) {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
      const { data: recent } = await supabase
        .from('orders')
        .select('id')
        .eq('store_id', storeSlug)
        .neq('status', 'cancelled')
        .gte('sold_at', since)
        .order('sold_at', { ascending: false })
        .limit(1)
        .single()
      orderId = recent?.id ?? null
      if (orderId) console.log(`[ingest] cancel matched by fallback (most recent) orderId=${orderId}`)
    }

    if (orderId) {
      const newStatus = parsed.type === 'cancelled' ? 'cancelled' : 'at_risk'
      await supabase.from('orders').update({ status: newStatus }).eq('id', orderId)
      await supabase.from('order_events').insert({
        order_id:    orderId,
        event_type:  parsed.type,
        email_id:    data.id,
        occurred_at: c.occurredAt.toISOString(),
        request_id:  null,
      })
    } else {
      console.log(`[ingest] cancel: no matching order found for store=${storeSlug} ebayOrderId=${c.ebayOrderId}`)
    }
    await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', data.id)
  }
  // 'offer' type: eBay offer-accepted emails — try parsing as a sale
  if (parsed.type === 'unrecognized') {
    const s = parseSaleConfirmed(subject, body)
    if (s) {
      const { data: order } = await supabase.from('orders').insert({
        email_id:      data.id,
        store_id:      storeSlug,
        ebay_order_id: s.ebayOrderId,
        buyer_username: s.buyerUsername,
        revenue_cents: s.revenueCents,
        profit_cents:  Math.round(s.revenueCents * 0.20),
        profit_type:   'estimated',
        sold_at:       s.soldAt.toISOString(),
        parse_confidence: 'low',
      }).select('id').single()
      if (order) {
        await supabase.from('order_items').insert({
          order_id:        order.id,
          title:           s.itemTitle,
          quantity:        s.quantity,
          unit_price_cents: s.revenueCents,
        })
      }
      await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', data.id)
      await sendTelegramNotification(
        `🛒 *New Sale — ${storeSlug}*\n${s.itemTitle ?? 'Unknown item'}\n💰 $${(s.revenueCents / 100).toFixed(2)}`
      )
    }
  }
  // unrecognized emails with no parseable data stay as parse_status: 'pending'

  return NextResponse.json({ status: 'ok', id: data.id, parsed: parsed.type })
}

async function sendTelegramNotification(text: string) {
  const token  = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  if (!token || !chatId) return
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
    })
  } catch (e) {
    console.error('[telegram] send failed:', e)
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return result === 0
}

interface IngestPayload {
  gmailMessageId: string
  storeSlug: string
  source: 'ebay' | 'amazon'
  from: string
  subject: string
  date: string
  textBody?: string
  htmlBody?: string
}
