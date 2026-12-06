import { Header } from '@/components/layout/header'
import { createClient } from '@/lib/supabase/server'
import { STORE_MAP } from '@/lib/constants'

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

function saleLabel(iso: string): string {
  const [, month, day] = iso.slice(0, 10).split('-')
  const monthName = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(month) - 1]
  return `${monthName} ${parseInt(day)}`
}

export default async function OrdersPage() {
  const supabase = createClient()
  const { data: orders } = await supabase
    .from('orders')
    .select('id, revenue_cents, store_id, sold_at, status, ebay_order_id, order_items(title)')
    .order('sold_at', { ascending: false })
    .limit(200)

  const all = orders ?? []
  const active = all.filter(o => o.status !== 'cancelled')
  const cancelled = all.filter(o => o.status === 'cancelled')

  return (
    <div className="fade-up">
      <Header title="Orders" />
      <div className="px-5 mt-4 space-y-4">

        {/* Summary */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Total orders</p>
            <p className="text-2xl font-bold mt-1">{active.length}</p>
          </div>
          <div className="rounded-2xl bg-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Cancelled</p>
            <p className="text-2xl font-bold mt-1 text-destructive">{cancelled.length}</p>
          </div>
        </div>

        {/* Order list */}
        <div className="rounded-2xl bg-card divide-y divide-border overflow-hidden">
          {all.length === 0 ? (
            <p className="text-sm text-muted-foreground p-5">No orders yet.</p>
          ) : (
            all.map((o: any) => {
              const store = STORE_MAP[o.store_id as keyof typeof STORE_MAP]
              const title = o.order_items?.[0]?.title ?? 'Unknown item'
              const isCancelled = o.status === 'cancelled'
              return (
                <div key={o.id} className="flex items-start justify-between gap-3 px-5 py-3">
                  <div className="flex items-start gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                      style={{ background: isCancelled ? '#888' : (store?.color ?? '#888') }}
                    />
                    <div className="min-w-0">
                      <p className={`text-sm font-medium leading-snug truncate ${isCancelled ? 'line-through text-muted-foreground' : ''}`}>
                        {title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {store?.name} · {saleLabel(o.sold_at)}
                        {isCancelled && <span className="ml-1 text-destructive font-medium">· Cancelled</span>}
                      </p>
                    </div>
                  </div>
                  <p className={`text-sm font-bold tabular flex-shrink-0 ${isCancelled ? 'text-muted-foreground line-through' : ''}`}>
                    {fmt(o.revenue_cents)}
                  </p>
                </div>
              )
            })
          )}
        </div>

        <p className="text-center text-xs text-muted-foreground pb-2">Showing last 200 orders</p>
      </div>
    </div>
  )
}
