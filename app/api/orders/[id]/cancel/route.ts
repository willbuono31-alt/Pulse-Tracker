import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const { reason } = await req.json().catch(() => ({ reason: null }))
  const supabase = createClient()

  // Verify the order exists
  const { data: order, error: orderErr } = await supabase
    .from('orders')
    .select('id, status, ebay_order_id')
    .eq('id', id)
    .single()

  if (orderErr || !order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  if (order.status === 'cancelled') {
    return NextResponse.json({ error: 'Already cancelled' }, { status: 400 })
  }

  // Mark as cancelled and log the event
  await supabase.from('orders').update({ status: 'cancelled' }).eq('id', id)
  await supabase.from('order_events').insert({
    order_id:    id,
    event_type:  'cancelled',
    occurred_at: new Date().toISOString(),
    request_id:  reason ?? null,
  })

  return NextResponse.json({ status: 'cancelled', orderId: id })
}
