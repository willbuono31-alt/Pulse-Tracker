import { createClient } from '@/lib/supabase/server'
import { DEFAULT_SETTINGS } from '@/lib/constants'
// No date-fns needed — using Intl.DateTimeFormat throughout

function estimateProfit(revenueCents: number): number {
  const ebayFee = Math.round(revenueCents * (DEFAULT_SETTINGS.ebayFeePercent / 100)) + DEFAULT_SETTINGS.ebayFeeFixedCents
  const adFee   = Math.round(revenueCents * (DEFAULT_SETTINGS.adFeePercent / 100))
  return revenueCents - ebayFee - adFee
}

// Get today's date string in ET (America/New_York) as "YYYY-MM-DD"
function getEtDateStrings() {
  const now = new Date()
  const etFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit',
  })
  const todayStr = etFormatter.format(now) // "2026-12-06"
  const [year, month] = todayStr.split('-')
  const monthStart = `${year}-${month}-01`
  // Last day of month: day 0 of next month
  const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate()
  const monthEnd = `${year}-${month}-${String(lastDay).padStart(2, '0')}`
  return { todayStr, monthStart, monthEnd, year: parseInt(year), month: parseInt(month) }
}

export async function getHomeDashboard() {
  const supabase = createClient()
  const { todayStr, monthStart, monthEnd } = getEtDateStrings()

  // Fetch all orders once and filter in JS — simple and fast for this scale
  const { data: allOrders } = await supabase
    .from('orders')
    .select('id, revenue_cents, store_id, sold_at, status, order_items(title)')
    .order('sold_at', { ascending: false })
    .limit(500)

  const orders = allOrders ?? []
  const active = orders.filter(o => o.status !== 'cancelled')

  // Helper: get ET date string from ISO timestamp
  const etDate = (iso: string) => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(iso))

  const todayOrders = active.filter(o => etDate(o.sold_at) === todayStr)
  const monthOrders = active.filter(o => {
    const d = etDate(o.sold_at)
    return d >= monthStart && d <= monthEnd
  })

  const todayRevenue = todayOrders.reduce((s, o) => s + o.revenue_cents, 0)
  const todayProfit  = todayOrders.reduce((s, o) => s + estimateProfit(o.revenue_cents), 0)
  const monthRevenue = monthOrders.reduce((s, o) => s + o.revenue_cents, 0)

  // Streak: consecutive days with sales going back from today
  const saleDays = new Set(active.map(o => etDate(o.sold_at)))
  let streak = 0
  for (let i = 0; i < 90; i++) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const ds = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/New_York',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(d)
    if (saleDays.has(ds)) streak++
    else if (i > 0) break
  }

  // Best day
  const byDay: Record<string, number> = {}
  for (const o of active) {
    const d = etDate(o.sold_at)
    byDay[d] = (byDay[d] ?? 0) + o.revenue_cents
  }
  const bestDay = Math.max(0, ...Object.values(byDay))

  return {
    todayRevenue,
    todayProfit,
    todayCount:   todayOrders.length,
    monthRevenue,
    monthOrders:  monthOrders.length,
    streak,
    bestDay,
    recentOrders: monthOrders.slice(0, 10),
  }
}

export async function getStoreDashboard() {
  const supabase = createClient()
  const { monthStart, monthEnd } = getEtDateStrings()

  const { data: allOrders } = await supabase
    .from('orders')
    .select('revenue_cents, store_id, sold_at, status')

  const etDate = (iso: string) => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(iso))

  const byStore: Record<string, { revenue: number; count: number; profit: number }> = {}
  for (const o of allOrders ?? []) {
    if (o.status === 'cancelled') continue
    const d = etDate(o.sold_at)
    if (d < monthStart || d > monthEnd) continue
    if (!byStore[o.store_id]) byStore[o.store_id] = { revenue: 0, count: 0, profit: 0 }
    byStore[o.store_id].revenue += o.revenue_cents
    byStore[o.store_id].count++
    byStore[o.store_id].profit += estimateProfit(o.revenue_cents)
  }

  return byStore
}

export async function getPayoutsDashboard() {
  const supabase = createClient()
  const { monthStart, monthEnd } = getEtDateStrings()

  const { data: allPayouts } = await supabase
    .from('payouts')
    .select('id, amount_cents, paid_at, store_id, payout_type')
    .order('paid_at', { ascending: false })
    .limit(50)

  const payouts = allPayouts ?? []
  const monthTotal = payouts
    .filter(p => p.paid_at >= monthStart && p.paid_at <= monthEnd)
    .reduce((s, p) => s + p.amount_cents, 0)

  return { monthTotal, payouts }
}
