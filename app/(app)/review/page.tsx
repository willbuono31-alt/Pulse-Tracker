import { Header } from '@/components/layout/header'
import { createClient } from '@/lib/supabase/server'

export default async function ReviewPage() {
  const supabase = createClient()
  const { data: items } = await supabase
    .from('review_queue')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })

  return (
    <div className="fade-up">
      <Header title="Review Queue" />
      <div className="px-5 mt-4 space-y-4">
        {!items?.length ? (
          <div className="rounded-2xl bg-card p-6 text-center">
            <p className="text-2xl mb-2">✅</p>
            <p className="font-semibold text-foreground">All clear</p>
            <p className="text-sm text-muted-foreground mt-1">No items need review</p>
          </div>
        ) : (
          items.map(item => (
            <div key={item.id} className="rounded-2xl bg-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {item.queue_type.replace('_', ' ')}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(item.created_at).toLocaleDateString()}
                </span>
              </div>
              <pre className="text-xs mt-2 text-muted-foreground overflow-auto">
                {JSON.stringify(item.data, null, 2)}
              </pre>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
