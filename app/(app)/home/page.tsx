import { Header } from '@/components/layout/header'

export default function HomePage() {
  return (
    <div className="fade-up">
      <Header greeting />
      <div className="px-5 mt-6 space-y-4">
        <div className="rounded-2xl bg-hero text-hero-foreground p-5 space-y-1">
          <p className="text-sm text-hero-foreground/60 font-medium">Today</p>
          <p className="text-4xl font-extrabold tabular tracking-tight">$0.00</p>
          <p className="text-sm text-hero-foreground/50">No sales yet today</p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Profit today', value: '$0.00' },
            { label: 'Streak',       value: '0 days' },
            { label: 'Best day',     value: '—' },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-2xl bg-card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="text-lg font-bold mt-1 tabular">{value}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-card p-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            How the stores compare
          </p>
          <p className="text-sm text-muted-foreground">
            Charts arrive in Phase 4 — once your emails are connected.
          </p>
        </div>

        <div className="rounded-2xl bg-lime p-5">
          <p className="text-xs font-bold uppercase tracking-widest text-lime-foreground/60 mb-1">Next move</p>
          <p className="text-sm font-semibold text-lime-foreground">
            Connect your Gmail stores to start syncing sales.
          </p>
        </div>

        <div className="rounded-2xl bg-card p-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Latest</p>
          <p className="text-sm text-muted-foreground">Your recent activity will show here.</p>
        </div>
      </div>
    </div>
  )
}
