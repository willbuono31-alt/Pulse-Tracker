import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { parseSaleConfirmed } from '@/lib/parsers/sale-confirmed'
import { parseEmail } from '@/lib/parsers'

export const runtime = 'nodejs'

// Simple bearer-token guard — reuse INGEST_SECRET
function authorized(req: NextRequest) {
  const auth = req.headers.get('authorization') ?? ''
  const token = auth.replace(/^Bearer\s+/i, '')
  return token && token === process.env.INGEST_SECRET
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createClient()

  // Fetch all pending emails (up to 100 at a time)
  const { data: pending, error } = await supabase
    .from('emails_raw')
    .select('id, store_id, subject, from_address, text_body, html_body')
    .eq('parse_status', 'pending')
    .limit(100)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!pending?.length) return NextResponse.json({ processed: 0, message: 'Nothing pending' })

  let processed = 0
  let skipped = 0
  const results: string[] = []

  for (const email of pending) {
    const body = email.html_body ?? email.text_body ?? ''
    const parsed = parseEmail(email.subject, email.from_address, body)

    results.push(`${email.id}: detected=${parsed.type} subject="${email.subject}"`)

    if (parsed.type === 'sale') {
      const s = parsed.data
      const { data: order } = await supabase.from('orders').insert({
        email_id:         email.id,
        store_id:         email.store_id,
        ebay_order_id:    s.ebayOrderId,
        buyer_username:   s.buyerUsername,
        revenue_cents:    s.revenueCents,
        sold_at:          s.soldAt.toISOString(),
        parse_confidence: s.confidence,
      }).select('id').single()

      if (order) {
        await supabase.from('order_items').insert({
          order_id:         order.id,
          title:            s.itemTitle,
          quantity:         s.quantity,
          unit_price_cents: s.revenueCents,
        })
      }
      await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', email.id)
      await sendTelegram(
        `🛒 *New Sale — ${email.store_id}*\n${s.itemTitle ?? 'Unknown item'}\n💰 $${(s.revenueCents / 100).toFixed(2)}`
      )
      processed++
    } else if (parsed.type === 'unrecognized') {
      // Try sale parser directly (catches offer emails that slipped through detection)
      const s = parseSaleConfirmed(email.subject, body)
      if (s) {
        const { data: order } = await supabase.from('orders').insert({
          email_id:         email.id,
          store_id:         email.store_id,
          ebay_order_id:    s.ebayOrderId,
          buyer_username:   s.buyerUsername,
          revenue_cents:    s.revenueCents,
          sold_at:          s.soldAt.toISOString(),
          parse_confidence: 'low',
        }).select('id').single()

        if (order) {
          await supabase.from('order_items').insert({
            order_id:         order.id,
            title:            s.itemTitle,
            quantity:         s.quantity,
            unit_price_cents: s.revenueCents,
          })
        }
        await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', email.id)
        await sendTelegram(
          `🛒 *New Sale — ${email.store_id}*\n${s.itemTitle ?? 'Unknown item'}\n💰 $${(s.revenueCents / 100).toFixed(2)}`
        )
        processed++
      } else {
        skipped++
      }
    } else {
      // payout / refund / cancel — mark parsed but don't re-insert (avoid duplicates)
      await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', email.id)
      processed++
    }
  }

  return NextResponse.json({ processed, skipped, total: pending.length, results })
}

async function sendTelegram(text: string) {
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
