import { createClient } from '@/lib/supabase/server'
import { DEFAULT_SETTINGS } from '@/lib/constants'
// No date-fns needed — using Intl.DateTimeFormat throughout

function estimateProfit(revenueCents: number): number {
  return Math.round(revenueCents * 0.20)
}

// Get date strings in ET timezone as "YYYY-MM-DD"
function getEtDateStrings() {
  const now = new Date()
  const fmt = (d: Date) => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d)

  const todayStr = fmt(now)
  const [year, month] = todayStr.split('-').map(Number)
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDay = new Date(year, month, 0).getDate()
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  return { todayStr, monthStart, monthEnd, fmt }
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

  // sold_at is stored as UTC midnight from the parsed email date string (e.g. "Dec 05, 2026"
  // → 2026-12-05T00:00:00Z). Slicing the first 10 chars gives the correct calendar date without
  // any timezone shift.
  const saleDate = (iso: string) => iso.slice(0, 10)

  const todayOrders = active.filter(o => saleDate(o.sold_at) === todayStr)
  const monthOrders = active.filter(o => {
    const d = saleDate(o.sold_at)
    return d >= monthStart && d <= monthEnd
  })

  const todayRevenue = todayOrders.reduce((s, o) => s + o.revenue_cents, 0)
  const todayProfit  = todayOrders.reduce((s, o) => s + estimateProfit(o.revenue_cents), 0)
  const monthRevenue = monthOrders.reduce((s, o) => s + o.revenue_cents, 0)

  // Streak: consecutive days with sales going back from today (using ET for "today" anchor)
  const saleDays = new Set(active.map(o => saleDate(o.sold_at)))
  let streak = 0
  for (let i = 0; i < 90; i++) {
    const d = new Date()
    d.setUTCDate(d.getUTCDate() - i)
    const ds = d.toISOString().slice(0, 10)
    if (saleDays.has(ds)) streak++
    else if (i > 0) break
  }

  // Best day
  const byDay: Record<string, number> = {}
  for (const o of active) {
    const d = saleDate(o.sold_at)
    byDay[d] = (byDay[d] ?? 0) + o.revenue_cents
  }
  const bestDay = Math.max(0, ...Object.values(byDay))

  // Cancelled orders this month
  const cancelledThisMonth = orders.filter(o => {
    return o.status === 'cancelled' && saleDate(o.sold_at) >= monthStart && saleDate(o.sold_at) <= monthEnd
  })
  const cancelledCount = cancelledThisMonth.length
  const cancelledRevenue = cancelledThisMonth.reduce((s, o) => s + o.revenue_cents, 0)

  // Daily revenue by store for the chart (current month)
  const storeColors: Record<string, string> = { orvello: '#E8B84A', brumes: '#4C8DF6', averra: '#D04A63' }
  const dailyByStore: Record<string, Record<string, number>> = {}
  for (const o of active) {
    const d = saleDate(o.sold_at)
    if (d < monthStart || d > monthEnd) continue
    if (!dailyByStore[d]) dailyByStore[d] = {}
    dailyByStore[d][o.store_id] = (dailyByStore[d][o.store_id] ?? 0) + o.revenue_cents
  }
  // Aggregate by week of month (Week 1 = days 1-7, Week 2 = 8-14, etc.)
  const [cy, cm] = monthStart.split('-').map(Number)
  const daysInMonth = new Date(cy, cm, 0).getDate()
  const weeklyByStore: Record<string, Record<string, number>> = { 'Wk 1': {}, 'Wk 2': {}, 'Wk 3': {}, 'Wk 4': {} }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${cy}-${String(cm).padStart(2,'0')}-${String(d).padStart(2,'0')}`
    if (dateStr > todayStr) break
    const wk = d <= 7 ? 'Wk 1' : d <= 14 ? 'Wk 2' : d <= 21 ? 'Wk 3' : 'Wk 4'
    const day = dailyByStore[dateStr] ?? {}
    for (const store of ['orvello', 'brumes', 'averra']) {
      weeklyByStore[wk][store] = (weeklyByStore[wk][store] ?? 0) + (day[store] ?? 0)
    }
  }
  const chartData = Object.entries(weeklyByStore)
    .filter(([, v]) => Object.values(v).some(x => x > 0))
    .map(([wk, v]) => ({
      date: wk,
      orvello: Math.round((v.orvello ?? 0) / 100),
      brumes:  Math.round((v.brumes  ?? 0) / 100),
      averra:  Math.round((v.averra  ?? 0) / 100),
    }))

  return {
    todayRevenue,
    todayProfit,
    todayCount:      todayOrders.length,
    monthRevenue,
    monthOrders:     monthOrders.length,
    streak,
    bestDay,
    cancelledCount,
    cancelledRevenue,
    chartData,
    recentOrders:    monthOrders.slice(0, 10),
  }
}

export async function getStoreDashboard() {
  const supabase = createClient()
  const { monthStart, monthEnd } = getEtDateStrings()

  const { data: allOrders } = await supabase
    .from('orders')
    .select('revenue_cents, store_id, sold_at, status')

  const byStore: Record<string, { revenue: number; count: number; profit: number }> = {}
  for (const o of allOrders ?? []) {
    if (o.status === 'cancelled') continue
    const d = (o.sold_at as string).slice(0, 10)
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
