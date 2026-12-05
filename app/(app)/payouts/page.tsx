import { Header } from '@/components/layout/header'

export default function PayoutsPage() {
  return (
    <div className="fade-up">
      <Header title="Payouts" />
      <div className="px-5 mt-4 space-y-4">
        <div className="rounded-2xl bg-hero text-hero-foreground p-5 space-y-1">
          <p className="text-sm text-hero-foreground/60 font-medium">Paid to your bank · December</p>
          <p className="text-4xl font-extrabold tabular tracking-tight">$0.00</p>
          <p className="text-sm text-hero-foreground/50">No payouts this month</p>
        </div>

        <div className="rounded-2xl bg-card p-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            All payouts
          </p>
          <p className="text-sm text-muted-foreground">
            Payouts will appear here as eBay emails are synced.
          </p>
        </div>
      </div>
    </div>
  )
}
