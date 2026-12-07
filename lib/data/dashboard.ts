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
  // Build daily data points for the whole month up to today
  const [cy, cm] = monthStart.split('-').map(Number)
  const daysInMonth = new Date(cy, cm, 0).getDate()
  const chartData: { date: string; orvello: number; brumes: number; averra: number }[] = []
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${cy}-${String(cm).padStart(2,'0')}-${String(d).padStart(2,'0')}`
    if (dateStr > todayStr) break
    const day = dailyByStore[dateStr] ?? {}
    chartData.push({
      date:    String(d),
      orvello: Math.round((day.orvello ?? 0) / 100),
      brumes:  Math.round((day.brumes  ?? 0) / 100),
      averra:  Math.round((day.averra  ?? 0) / 100),
    })
  }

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

export async function getInsightsDashboard() {
  const supabase = createClient()

  const { data: allOrders } = await supabase
    .from('orders')
    .select('id, revenue_cents, store_id, sold_at, status, order_items(title)')
    .order('sold_at', { ascending: false })
    .limit(1000)

  const orders = (allOrders ?? []).filter(o => o.status !== 'cancelled')

  const saleDate = (iso: string) => iso.slice(0, 10)

  // All-time totals
  const totalRevenue = orders.reduce((s, o) => s + o.revenue_cents, 0)
  const totalOrders = orders.length
  const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0

  // Top items by count then revenue
  const itemMap: Record<string, { count: number; revenue: number }> = {}
  for (const o of orders) {
    const title = (o.order_items?.[0]?.title ?? 'Unknown item').trim()
    if (!itemMap[title]) itemMap[title] = { count: 0, revenue: 0 }
    itemMap[title].count++
    itemMap[title].revenue += o.revenue_cents
  }
  const topItems = Object.entries(itemMap)
    .sort((a, b) => b[1].count - a[1].count || b[1].revenue - a[1].revenue)
    .slice(0, 8)
    .map(([title, stats]) => ({ title, ...stats }))

  // Revenue by day of week (0=Sun … 6=Sat)
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const dowRevenue: number[] = new Array(7).fill(0)
  const dowCount: number[] = new Array(7).fill(0)
  for (const o of orders) {
    const d = new Date(saleDate(o.sold_at) + 'T00:00:00Z').getUTCDay()
    dowRevenue[d] += o.revenue_cents
    dowCount[d]++
  }
  const byDayOfWeek = DOW.map((name, i) => ({
    name,
    revenue: Math.round(dowRevenue[i] / 100),
    count: dowCount[i],
  }))

  // Monthly revenue last 6 months
  const monthlyMap: Record<string, { revenue: number; count: number }> = {}
  for (const o of orders) {
    const ym = saleDate(o.sold_at).slice(0, 7)
    if (!monthlyMap[ym]) monthlyMap[ym] = { revenue: 0, count: 0 }
    monthlyMap[ym].revenue += o.revenue_cents
    monthlyMap[ym].count++
  }
  const now = new Date()
  const monthlyTrend = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const mn = d.toLocaleString('en-US', { month: 'short' })
    const stats = monthlyMap[ym] ?? { revenue: 0, count: 0 }
    monthlyTrend.push({ month: mn, revenue: Math.round(stats.revenue / 100), count: stats.count })
  }

  // All-time store breakdown
  const storeStats: Record<string, { revenue: number; count: number }> = {}
  for (const o of orders) {
    if (!storeStats[o.store_id]) storeStats[o.store_id] = { revenue: 0, count: 0 }
    storeStats[o.store_id].revenue += o.revenue_cents
    storeStats[o.store_id].count++
  }

  // Best single day ever
  const byDay: Record<string, number> = {}
  for (const o of orders) {
    const d = saleDate(o.sold_at)
    byDay[d] = (byDay[d] ?? 0) + o.revenue_cents
  }
  const bestDayEntry = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0]
  const bestDayRevenue = bestDayEntry ? bestDayEntry[1] : 0
  const bestDayDate = bestDayEntry ? bestDayEntry[0] : null

  return {
    totalRevenue, totalOrders, avgOrderValue,
    topItems, byDayOfWeek, monthlyTrend, storeStats,
    bestDayRevenue, bestDayDate,
  }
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
