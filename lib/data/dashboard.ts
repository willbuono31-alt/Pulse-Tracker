import { createClient } from '@/lib/supabase/server'
import { DEFAULT_SETTINGS, TIMEZONE } from '@/lib/constants'
import { toZonedTime, format } from 'date-fns-tz'
import { startOfDay, endOfDay, startOfMonth, endOfMonth, subDays } from 'date-fns'

function nowEt() {
  return toZonedTime(new Date(), TIMEZONE)
}

function estimateProfit(revenueCents: number): number {
  const ebayFee = Math.round(revenueCents * (DEFAULT_SETTINGS.ebayFeePercent / 100)) + DEFAULT_SETTINGS.ebayFeeFixedCents
  const adFee   = Math.round(revenueCents * (DEFAULT_SETTINGS.adFeePercent / 100))
  const profit  = Math.round(revenueCents * (DEFAULT_SETTINGS.blendedProfitPercent / 100))
  return revenueCents - ebayFee - adFee
}

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export async function getHomeDashboard() {
  const supabase = createClient()
  const now = nowEt()

  const todayStart = startOfDay(now).toISOString()
  const todayEnd   = endOfDay(now).toISOString()
  const monthStart = startOfMonth(now).toISOString()
  const monthEnd   = endOfMonth(now).toISOString()

  const [{ data: todayOrders }, { data: monthOrders }, { data: recentOrders }] = await Promise.all([
    supabase.from('orders').select('revenue_cents, store_id').gte('sold_at', todayStart).lte('sold_at', todayEnd).neq('status', 'cancelled'),
    supabase.from('orders').select('revenue_cents, store_id, sold_at').gte('sold_at', monthStart).lte('sold_at', monthEnd).neq('status', 'cancelled'),
    supabase.from('orders').select('id, revenue_cents, store_id, item_title, sold_at, status').order('sold_at', { ascending: false }).limit(10),
  ])

  const todayRevenue = (todayOrders ?? []).reduce((s, o) => s + o.revenue_cents, 0)
  const todayProfit  = (todayOrders ?? []).reduce((s, o) => s + estimateProfit(o.revenue_cents), 0)
  const monthRevenue = (monthOrders ?? []).reduce((s, o) => s + o.revenue_cents, 0)
  const monthOrders_ = monthOrders?.length ?? 0

  // Streak: count consecutive days with at least 1 sale going back from today
  const { data: streakRows } = await supabase
    .from('orders')
    .select('sold_at')
    .neq('status', 'cancelled')
    .gte('sold_at', subDays(now, 90).toISOString())
    .order('sold_at', { ascending: false })

  const saleDays = new Set((streakRows ?? []).map(r => format(toZonedTime(new Date(r.sold_at), TIMEZONE), 'yyyy-MM-dd', { timeZone: TIMEZONE })))
  let streak = 0
  for (let i = 0; i < 90; i++) {
    const d = format(toZonedTime(subDays(now, i), TIMEZONE), 'yyyy-MM-dd', { timeZone: TIMEZONE })
    if (saleDays.has(d)) streak++
    else if (i > 0) break
  }

  // Best day ever
  const { data: bestDayRows } = await supabase
    .from('orders')
    .select('revenue_cents, sold_at')
    .neq('status', 'cancelled')

  const byDay: Record<string, number> = {}
  for (const r of bestDayRows ?? []) {
    const d = format(toZonedTime(new Date(r.sold_at), TIMEZONE), 'yyyy-MM-dd', { timeZone: TIMEZONE })
    byDay[d] = (byDay[d] ?? 0) + r.revenue_cents
  }
  const bestDay = Math.max(0, ...Object.values(byDay))

  return {
    todayRevenue,
    todayProfit,
    todayCount: todayOrders?.length ?? 0,
    monthRevenue,
    monthOrders: monthOrders_,
    streak,
    bestDay,
    recentOrders: recentOrders ?? [],
  }
}

export async function getStoreDashboard() {
  const supabase = createClient()
  const now = nowEt()
  const monthStart = startOfMonth(now).toISOString()
  const monthEnd   = endOfMonth(now).toISOString()

  const { data: orders } = await supabase
    .from('orders')
    .select('revenue_cents, store_id, sold_at, status')
    .gte('sold_at', monthStart)
    .lte('sold_at', monthEnd)

  const byStore: Record<string, { revenue: number; count: number; profit: number }> = {}
  for (const o of orders ?? []) {
    if (!byStore[o.store_id]) byStore[o.store_id] = { revenue: 0, count: 0, profit: 0 }
    if (o.status !== 'cancelled') {
      byStore[o.store_id].revenue += o.revenue_cents
      byStore[o.store_id].count++
      byStore[o.store_id].profit += estimateProfit(o.revenue_cents)
    }
  }

  return byStore
}

export async function getPayoutsDashboard() {
  const supabase = createClient()
  const now = nowEt()
  const monthStart = startOfMonth(now).toISOString()
  const monthEnd   = endOfMonth(now).toISOString()

  const [{ data: monthPayouts }, { data: allPayouts }] = await Promise.all([
    supabase.from('payouts').select('amount_cents').gte('paid_at', monthStart.split('T')[0]).lte('paid_at', monthEnd.split('T')[0]),
    supabase.from('payouts').select('id, amount_cents, paid_at, store_id, payout_type').order('paid_at', { ascending: false }).limit(50),
  ])

  const monthTotal = (monthPayouts ?? []).reduce((s, p) => s + p.amount_cents, 0)

  return { monthTotal, payouts: allPayouts ?? [] }
}
