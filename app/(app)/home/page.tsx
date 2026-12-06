import { Header } from '@/components/layout/header'
import { createClient } from '@/lib/supabase/server'

export default async function HomePage() {
  let orderCount = 0
  let totalRevenue = 0
  let error = ''

  try {
    const supabase = createClient()
    const { data, error: err } = await supabase
      .from('orders')
      .select('id, revenue_cents, store_id, item_title, sold_at')
      .order('sold_at', { ascending: false })
      .limit(10)

    if (err) {
      error = err.message
    } else {
      orderCount = data?.length ?? 0
      totalRevenue = (data ?? []).reduce((s, o) => s + (o.revenue_cents ?? 0), 0)
    }
  } catch (e: any) {
    error = e?.message ?? 'Unknown error'
  }

  return (
    <div className="fade-up">
      <Header greeting />
      <div className="px-5 mt-6 space-y-4">
        <div className="rounded-2xl bg-hero text-hero-foreground p-5 space-y-2">
          <p className="text-sm opacity-60">Debug</p>
          <p className="text-lg font-bold">Orders fetched: {orderCount}</p>
          <p className="text-lg font-bold">Revenue: ${(totalRevenue / 100).toFixed(2)}</p>
          {error && <p className="text-sm text-red-400">Error: {error}</p>}
        </div>
      </div>
    </div>
  )
}
