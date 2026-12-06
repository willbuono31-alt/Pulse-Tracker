import { Header } from '@/components/layout/header'
import { getHomeDashboard } from '@/lib/data/dashboard'
import { STORE_MAP } from '@/lib/constants'
import { StoreRevenueChart } from '@/components/charts/store-revenue-chart'

function saleLabel(iso: string): string {
  const saleDate = iso.slice(0, 10)
  const now = new Date()
  const todayUTC = now.toISOString().slice(0, 10)
  const yesterdayUTC = new Date(now.getTime() - 86400000).toISOString().slice(0, 10)
  if (saleDate === todayUTC) return 'Today'
  if (saleDate === yesterdayUTC) return 'Yesterday'
  const [, month, day] = saleDate.split('-')
  const monthName = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(month) - 1]
  return `${monthName} ${parseInt(day)}`
}

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

export default async function HomePage() {
  const d = await getHomeDashboard()

  return (
    <div className="fade-up">
      <Header greeting />
      <div className="px-5 mt-6 space-y-4">

        {/* Hero — today's revenue */}
        <div className="rounded-2xl bg-hero text-hero-foreground p-5 space-y-1">
          <p className="text-sm text-hero-foreground/60 font-medium">Today</p>
          <p className="text-4xl font-extrabold tabular tracking-tight">
            {fmt(d.todayRevenue)}
          </p>
          <p className="text-sm text-hero-foreground/50">
            {d.todayCount === 0
              ? 'No sales yet today'
              : `${d.todayCount} sale${d.todayCount !== 1 ? 's' : ''} · ${fmt(d.todayProfit)} est. profit`}
          </p>
        </div>

        {/* 3-up stat tiles */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'This month',  value: fmt(d.monthRevenue) },
            { label: 'Streak',      value: d.streak > 0 ? `${d.streak}d` : '—' },
            { label: 'Best day',    value: d.bestDay > 0 ? fmt(d.bestDay) : '—' },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-2xl bg-card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="text-lg font-bold mt-1 tabular">{value}</p>
            </div>
          ))}
        </div>

        {/* This month summary */}
        <div className="rounded-2xl bg-lime p-5">
          <p className="text-xs font-bold uppercase tracking-widest text-lime-foreground/60 mb-1">This month</p>
          <p className="text-2xl font-extrabold text-lime-foreground tabular">{fmt(d.monthRevenue)}</p>
          <p className="text-sm text-lime-foreground/70 mt-0.5">{d.monthOrders} order{d.monthOrders !== 1 ? 's' : ''} across all stores</p>
        </div>

        {/* Store revenue chart */}
        <div className="rounded-2xl bg-card p-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Revenue by store</p>
          <StoreRevenueChart data={d.chartData} />
        </div>

        {/* Cancellations */}
        {d.cancelledCount > 0 && (
          <div className="rounded-2xl bg-card border border-destructive/20 p-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-destructive">Cancelled this month</p>
              <p className="text-xs text-muted-foreground mt-0.5">{d.cancelledCount} order{d.cancelledCount !== 1 ? 's' : ''} cancelled</p>
            </div>
            <p className="text-lg font-bold tabular text-destructive">-{fmt(d.cancelledRevenue)}</p>
          </div>
        )}

        {/* Recent orders */}
        <div className="rounded-2xl bg-card p-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Latest sales</p>
          {d.recentOrders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sales yet this month.</p>
          ) : (
            <div className="space-y-3">
              {d.recentOrders.map((o: any) => {
                const store = STORE_MAP[o.store_id as keyof typeof STORE_MAP]
                const title = o.order_items?.[0]?.title ?? 'Unknown item'
                return (
                  <div key={o.id} className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" style={{ background: store?.color ?? '#888' }} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium leading-snug truncate">{title}</p>
                        <p className="text-xs text-muted-foreground">
                          {store?.name} · {saleLabel(o.sold_at)}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-bold tabular flex-shrink-0">
                      {fmt(o.revenue_cents)}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
