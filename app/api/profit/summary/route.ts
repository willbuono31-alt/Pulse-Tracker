import { NextRequest, NextResponse } from 'next/server'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// JARVIS calls this endpoint to get eBay profit data for paycheck allocation.
// Secured with a shared secret: set JARVIS_API_KEY in both apps' Vercel env vars.
export async function GET(req: NextRequest) {
  await connection()
  const key = req.headers.get('x-jarvis-key')
  if (!key || key !== process.env.JARVIS_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createClient()
  const now = new Date()
  const biweeklyAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString()
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString()
  const yearStart = new Date(now.getFullYear(), 0, 1).toISOString()

  // Fetch all relevant orders in one query (last 365 days covers YTD + bi-weekly + monthly)
  const { data: orders, error } = await supabase
    .from('orders')
    .select('profit_cents, profit_type, status, sold_at')
    .in('status', ['active', 'completed'])
    .gte('sold_at', yearStart)
    .order('sold_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = orders ?? []

  const sum = (filtered: typeof rows) =>
    filtered.reduce((s, o) => s + (o.profit_cents ?? 0), 0)

  const biweekly = sum(rows.filter(o => o.sold_at >= biweeklyAgo))
  const monthly  = sum(rows.filter(o => o.sold_at >= monthAgo))
  const ytd      = sum(rows)
  const pending  = sum(rows.filter(o => o.status === 'active'))
  const orderCount14d = rows.filter(o => o.sold_at >= biweeklyAgo).length

  return NextResponse.json({
    as_of: now.toISOString(),
    bi_weekly_profit_cents: biweekly,
    monthly_profit_cents: monthly,
    ytd_profit_cents: ytd,
    pending_profit_cents: pending,
    order_count_last_14d: orderCount14d,
    // Convenience: dollars rounded to 2dp
    bi_weekly_profit: (biweekly / 100).toFixed(2),
    monthly_profit:   (monthly  / 100).toFixed(2),
    ytd_profit:       (ytd      / 100).toFixed(2),
    pending_profit:   (pending  / 100).toFixed(2),
  })
}
