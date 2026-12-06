import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createHmac } from 'crypto'
import { parseEmail } from '@/lib/parsers'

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

  if (parsed.type === 'sale') {
    const s = parsed.data
    await supabase.from('sales').insert({
      email_id: data.id,
      store_id: storeSlug,
      ebay_order_id: s.ebayOrderId,
      buyer_username: s.buyerUsername,
      revenue_cents: s.revenueCents,
      item_title: s.itemTitle,
      quantity: s.quantity,
      sold_at: s.soldAt.toISOString(),
      ship_by_date: s.shipByDate?.toISOString() ?? null,
      parse_confidence: s.confidence,
    })
    await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', data.id)
  } else if (parsed.type === 'payout') {
    const p = parsed.data
    await supabase.from('payouts').insert({
      email_id: data.id,
      store_id: storeSlug,
      amount_cents: p.amountCents,
      paid_at: p.paidAt.toISOString(),
      payout_type: p.payoutType,
      parse_confidence: p.confidence,
    })
    await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', data.id)
  } else if (parsed.type === 'return_request' || parsed.type === 'refund') {
    const r = parsed.data
    await supabase.from('refunds').insert({
      email_id: data.id,
      store_id: storeSlug,
      amount_cents: r.amountCents,
      ebay_order_id: r.ebayOrderId,
      request_id: r.requestId,
      occurred_at: r.occurredAt.toISOString(),
      refund_type: parsed.type,
      parse_confidence: r.confidence,
    })
    await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', data.id)
  }
  // unrecognized emails stay as parse_status: 'pending'

  return NextResponse.json({ status: 'ok', id: data.id, parsed: parsed.type })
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
