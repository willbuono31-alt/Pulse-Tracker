'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function updateStore(storeId: string, name: string, color: string) {
  const supabase = createClient()
  await supabase.from('stores').update({ name, color }).eq('id', storeId)
  revalidatePath('/settings')
  revalidatePath('/stores')
}

export async function updateGoal(storeId: string, periodStart: string, targetDollars: number) {
  const supabase = createClient()
  const targetCents = Math.round(targetDollars * 100)
  await supabase.from('goals').upsert(
    { store_id: storeId, period_type: 'monthly', period_start: periodStart, target_cents: targetCents },
    { onConflict: 'store_id,period_type,period_start' }
  )
  revalidatePath('/settings')
}

export async function updateGlobalSettings(settings: {
  ebayFeePercent: number
  ebayFeeFixedCents: number
  adFeePercent: number
  blendedProfitPercent: number
}) {
  const supabase = createClient()
  const rows = [
    { store_id: null, key: 'ebay_fee_percent',       value: settings.ebayFeePercent },
    { store_id: null, key: 'ebay_fee_fixed_cents',   value: settings.ebayFeeFixedCents },
    { store_id: null, key: 'ad_fee_percent',         value: settings.adFeePercent },
    { store_id: null, key: 'blended_profit_percent', value: settings.blendedProfitPercent },
  ]
  for (const row of rows) {
    await supabase
      .from('settings')
      .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'store_id,key' })
  }
  revalidatePath('/settings')
}

export async function sendTelegramTest() {
  const chatId = process.env.TELEGRAM_CHAT_ID
  if (!chatId) return { error: 'TELEGRAM_CHAT_ID not configured' }

  const { sendMessage } = await import('@/lib/telegram/bot')
  await sendMessage(chatId, '✅ <b>Pulse</b> — test message. Your bot is working!')
  return { success: true }
}
