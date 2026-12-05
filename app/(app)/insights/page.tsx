import { Header } from '@/components/layout/header'

export default function InsightsPage() {
  return (
    <div className="fade-up">
      <Header title="Insights" />
      <div className="px-5 mt-4 space-y-4">
        <div className="rounded-2xl bg-lime p-5">
          <p className="text-xs font-bold uppercase tracking-widest text-lime-foreground/60 mb-1">
            Best route this week
          </p>
          <p className="text-sm font-semibold text-lime-foreground">
            AI insights will appear here after your first week of data.
          </p>
        </div>

        <div className="rounded-2xl bg-card p-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            Weekly reports
          </p>
          <p className="text-sm text-muted-foreground mb-4">
            Upload your eBay transaction report, traffic report, and listings CSV to unlock full insights.
          </p>
          <div className="text-xs text-muted-foreground">
            Last upload: Never
          </div>
        </div>
      </div>
    </div>
  )
}
