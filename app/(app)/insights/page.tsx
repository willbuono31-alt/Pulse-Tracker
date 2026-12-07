import { Header } from '@/components/layout/header'
import { getInsightsDashboard } from '@/lib/data/dashboard'
import { STORES } from '@/lib/constants'
import { DayOfWeekChart, MonthlyBarChart } from '@/components/charts/insights-charts'

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

function fmtDate(iso: string) {
  const [, m, d] = iso.split('-')
  const month = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(m) - 1]
  return `${month} ${parseInt(d)}`
}

export default async function InsightsPage() {
  const {
    totalRevenue, totalOrders, avgOrderValue,
    topItems, byDayOfWeek, monthlyTrend, storeStats,
    bestDayRevenue, bestDayDate,
  } = await getInsightsDashboard()

  const topDow = [...byDayOfWeek].sort((a, b) => b.revenue - a.revenue)[0]

  return (
    <div className="fade-up pb-28">
      <Header title="Insights" />
      <div className="px-5 mt-4 space-y-5">

        {/* All-time stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">All-time rev</p>
            <p className="text-lg font-bold mt-1 leading-tight">{fmt(totalRevenue)}</p>
          </div>
          <div className="rounded-2xl bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Orders</p>
            <p className="text-lg font-bold mt-1">{totalOrders}</p>
          </div>
          <div className="rounded-2xl bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Avg order</p>
            <p className="text-lg font-bold mt-1 leading-tight">{fmt(avgOrderValue)}</p>
          </div>
        </div>

        {/* Best day ever */}
        {bestDayDate && (
          <div className="rounded-2xl bg-lime p-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-lime-foreground/60">Best day ever</p>
              <p className="text-xl font-bold text-lime-foreground mt-0.5">{fmt(bestDayRevenue)}</p>
            </div>
            <p className="text-sm font-semibold text-lime-foreground/70">{fmtDate(bestDayDate)}</p>
          </div>
        )}

        {/* Monthly revenue trend */}
        <div className="rounded-2xl bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">Monthly revenue</p>
          <MonthlyBarChart data={monthlyTrend} />
        </div>

        {/* Best day of week */}
        <div className="rounded-2xl bg-card p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Revenue by day</p>
            {topDow && topDow.count > 0 && (
              <p className="text-xs text-muted-foreground">
                Best: <span className="font-semibold text-foreground">{topDow.name}</span>
              </p>
            )}
          </div>
          <DayOfWeekChart data={byDayOfWeek} />
        </div>

        {/* Store breakdown all-time */}
        <div className="rounded-2xl bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">All-time by store</p>
          <div className="space-y-3">
            {STORES.map(store => {
              const stats = storeStats[store.id] ?? { revenue: 0, count: 0 }
              const pct = totalRevenue > 0 ? Math.round((stats.revenue / totalRevenue) * 100) : 0
              return (
                <div key={store.id}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: store.color }} />
                      <span className="text-sm font-medium">{store.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold">{fmt(stats.revenue)}</span>
                      <span className="text-xs text-muted-foreground ml-2">{stats.count} orders</span>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, background: store.color }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Top selling items */}
        <div className="rounded-2xl bg-card overflow-hidden">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground px-4 pt-4 pb-2">Top items</p>
          <div className="divide-y divide-border">
            {topItems.length === 0 ? (
              <p className="text-sm text-muted-foreground px-4 py-3">No data yet.</p>
            ) : topItems.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-bold text-muted-foreground w-4 flex-shrink-0">#{i + 1}</span>
                  <p className="text-sm font-medium truncate">{item.title}</p>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="text-xs text-muted-foreground">{item.count}×</span>
                  <span className="text-sm font-bold">{fmt(item.revenue)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  )
}
