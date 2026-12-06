import { Header } from '@/components/layout/header'
import { STORES } from '@/lib/constants'
import { getStoreDashboard } from '@/lib/data/dashboard'

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
}

export default async function StoresPage() {
  const byStore = await getStoreDashboard()

  return (
    <div className="fade-up">
      <Header title="Stores" />
      <div className="px-5 mt-4 space-y-4">
        {STORES.map(store => {
          const s = byStore[store.id] ?? { revenue: 0, count: 0, profit: 0 }
          return (
            <div key={store.id} className="rounded-2xl bg-hero text-hero-foreground p-5 space-y-3">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: store.color }} />
                <div>
                  <p className="font-extrabold text-lg leading-tight">{store.name}</p>
                  <p className="text-xs text-hero-foreground/50">{store.ownerName}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Revenue', value: fmt(s.revenue) },
                  { label: 'Orders',  value: s.count.toString() },
                  { label: 'Est. profit', value: fmt(s.profit) },
                ].map(({ label, value }) => (
                  <div key={label} className="rounded-xl bg-hero-foreground/10 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide opacity-60">{label}</p>
                    <p className="text-base font-bold mt-0.5 tabular">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
        <p className="text-center text-xs text-muted-foreground pb-2">Showing current month · est. profit uses default fee settings</p>
      </div>
    </div>
  )
}
