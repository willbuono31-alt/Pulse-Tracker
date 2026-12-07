import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { parseSaleConfirmed } from '@/lib/parsers/sale-confirmed'
import { parseEmail } from '@/lib/parsers'

export const runtime = 'nodejs'

export async function POST() {
  const supabase = createClient()

  const { data: pending, error } = await supabase
    .from('emails_raw')
    .select('id, store_id, subject, from_address, text_body, html_body')
    .eq('parse_status', 'pending')
    .limit(100)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!pending?.length) return NextResponse.json({ processed: 0, skipped: 0 })

  let processed = 0
  let skipped = 0

  for (const email of pending) {
    const body = email.html_body ?? email.text_body ?? ''
    const parsed = parseEmail(email.subject, email.from_address, body)

    let sale = parsed.type === 'sale' ? parsed.data : null
    if (!sale && (parsed.type === 'sale' || parsed.type === 'unrecognized')) {
      sale = parseSaleConfirmed(email.subject, body)
    }

    if (sale) {
      const { data: order } = await supabase.from('orders').insert({
        email_id:         email.id,
        store_id:         email.store_id,
        ebay_order_id:    sale.ebayOrderId,
        buyer_username:   sale.buyerUsername,
        revenue_cents:    sale.revenueCents,
        sold_at:          sale.soldAt.toISOString(),
        parse_confidence: sale.confidence ?? 'low',
      }).select('id').single()

      if (order) {
        await supabase.from('order_items').insert({
          order_id:         order.id,
          title:            sale.itemTitle,
          quantity:         sale.quantity,
          unit_price_cents: sale.revenueCents,
        })
      }
      await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', email.id)
      await sendTelegram(
        `🛒 *New Sale — ${email.store_id}*\n${sale.itemTitle ?? 'Unknown item'}\n💰 $${(sale.revenueCents / 100).toFixed(2)}`
      )
      processed++
    } else if (parsed.type !== 'unrecognized') {
      // payout / refund / cancel — just mark parsed, don't re-insert
      await supabase.from('emails_raw').update({ parse_status: 'parsed' }).eq('id', email.id)
      processed++
    } else {
      skipped++
    }
  }

  return NextResponse.json({ processed, skipped })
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
  } catch {}
}
