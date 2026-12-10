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
  const yearStart = new Date(now.getFullYear(), 0, 1).toISOString()

  const { data: orders, error } = await supabase
    .from('orders')
    .select('revenue_cents, profit_cents, sold_at')
    .in('status', ['active', 'completed'])
    .gte('sold_at', yearStart)
    .order('sold_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const rows = orders ?? []

  // Group by calendar month (YYYY-MM key)
  const byMonth: Record<string, { revenue: number; profit: number; orders: number }> = {}
  for (const o of rows) {
    const key = o.sold_at.slice(0, 7) // "YYYY-MM"
    if (!byMonth[key]) byMonth[key] = { revenue: 0, profit: 0, orders: 0 }
    byMonth[key].revenue += o.revenue_cents ?? 0
    byMonth[key].profit  += o.profit_cents  ?? 0
    byMonth[key].orders  += 1
  }

  const months = Object.entries(byMonth)
    .sort(([a], [b]) => b.localeCompare(a)) // newest first
    .map(([key, v]) => {
      const [year, month] = key.split('-')
      const label = new Date(parseInt(year), parseInt(month) - 1, 1)
        .toLocaleString('en-US', { month: 'long', year: 'numeric' })
      return {
        key,
        label,
        revenue: (v.revenue / 100).toFixed(2),
        profit:  (v.profit  / 100).toFixed(2),
        order_count: v.orders,
      }
    })

  const ytdRevenue = rows.reduce((s, o) => s + (o.revenue_cents ?? 0), 0)
  const ytdProfit  = rows.reduce((s, o) => s + (o.profit_cents  ?? 0), 0)

  return NextResponse.json({
    as_of: now.toISOString(),
    ytd_revenue: (ytdRevenue / 100).toFixed(2),
    ytd_profit:  (ytdProfit  / 100).toFixed(2),
    ytd_orders:  rows.length,
    months,
  })
}
