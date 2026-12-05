import { Header } from '@/components/layout/header'
import { STORES } from '@/lib/constants'

export default function StoresPage() {
  return (
    <div className="fade-up">
      <Header title="Stores" />
      <div className="px-5 mt-4 space-y-4">
        {STORES.map(store => (
          <div
            key={store.id}
            className="rounded-2xl bg-hero text-hero-foreground p-5 space-y-3"
          >
            <div className="flex items-center gap-3">
              <span
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ background: store.color }}
              />
              <p className="font-extrabold text-lg">{store.name}</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Revenue', value: '$0' },
                { label: 'Orders',  value: '0' },
                { label: 'Profit',  value: '$0' },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-xl bg-hero-foreground/10 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide opacity-60">{label}</p>
                  <p className="text-base font-bold mt-0.5 tabular">{value}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
