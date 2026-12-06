import { Header } from '@/components/layout/header'
import { getPayoutsDashboard } from '@/lib/data/dashboard'
import { STORE_MAP } from '@/lib/constants'

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export default async function PayoutsPage() {
  const { monthTotal, payouts } = await getPayoutsDashboard()
  const monthName = new Date().toLocaleString('en-US', { month: 'long' })

  return (
    <div className="fade-up">
      <Header title="Payouts" />
      <div className="px-5 mt-4 space-y-4">

        {/* Hero */}
        <div className="rounded-2xl bg-hero text-hero-foreground p-5 space-y-1">
          <p className="text-sm text-hero-foreground/60 font-medium">Paid to your bank · {monthName}</p>
          <p className="text-4xl font-extrabold tabular tracking-tight">{fmt(monthTotal)}</p>
          <p className="text-sm text-hero-foreground/50">
            {monthTotal === 0 ? 'No payouts this month' : 'Across all stores'}
          </p>
        </div>

        {/* Payout list */}
        <div className="rounded-2xl bg-card p-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">All payouts</p>
          {payouts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Payouts will appear here as eBay emails are synced.</p>
          ) : (
            <div className="space-y-3">
              {payouts.map((p: any) => {
                const store = p.store_id ? STORE_MAP[p.store_id as keyof typeof STORE_MAP] : null
                return (
                  <div key={p.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {store && (
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: store.color }} />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{store?.name ?? 'Unknown store'}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.paid_at ? new Date(p.paid_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                          {p.payout_type ? ` · ${p.payout_type}` : ''}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm font-bold tabular flex-shrink-0">{fmt(p.amount_cents)}</p>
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
