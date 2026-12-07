import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { Separator } from '@/components/ui/separator'
import { StoreSettingsCard } from './store-settings-card'
import { FeeSettingsForm } from './fee-settings-form'
import { TelegramSection } from './telegram-section'
import { PasskeySection } from './passkey-section'
import { ReprocessButton } from './reprocess-button'
import { STORES, DEFAULT_SETTINGS } from '@/lib/constants'

async function getSettingsData() {
  const supabase = createClient()
  const thisMonth = new Date().toISOString().slice(0, 7) + '-01'

  const [storesRes, goalsRes, settingsRes, passkeysRes] = await Promise.all([
    supabase.from('stores').select('*'),
    supabase.from('goals').select('*').eq('period_type', 'monthly').eq('period_start', thisMonth),
    supabase.from('settings').select('*').is('store_id', null),
    supabase.from('passkeys').select('id, device_name, created_at, last_used_at'),
  ])

  const stores = storesRes.data ?? []
  const goals = goalsRes.data ?? []
  const rawSettings = settingsRes.data ?? []
  const passkeys = passkeysRes.data ?? []

  const settingsMap = Object.fromEntries(rawSettings.map(s => [s.key, s.value]))

  const globalSettings = {
    ebayFeePercent:       Number(settingsMap['ebay_fee_percent']       ?? DEFAULT_SETTINGS.ebayFeePercent),
    ebayFeeFixedCents:    Number(settingsMap['ebay_fee_fixed_cents']   ?? DEFAULT_SETTINGS.ebayFeeFixedCents),
    adFeePercent:         Number(settingsMap['ad_fee_percent']         ?? DEFAULT_SETTINGS.adFeePercent),
    blendedProfitPercent: Number(settingsMap['blended_profit_percent'] ?? DEFAULT_SETTINGS.blendedProfitPercent),
  }

  const goalsMap = Object.fromEntries(goals.map(g => [g.store_id, g.target_cents]))

  return { stores, goalsMap, globalSettings, passkeys, thisMonth }
}

export default async function SettingsPage() {
  const { stores, goalsMap, globalSettings, passkeys, thisMonth } = await getSettingsData()

  return (
    <div className="fade-up pb-8">
      <Header title="Settings" />
      <div className="px-5 mt-4 space-y-6">

        {/* Stores */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Stores & Goals
          </h2>
          <div className="space-y-3">
            {STORES.map(def => {
              const store = stores.find(s => s.id === def.id) ?? { id: def.id, name: def.name, color: def.color }
              const goalCents = goalsMap[def.id] ?? DEFAULT_SETTINGS.monthlyGoalCents
              return (
                <StoreSettingsCard
                  key={def.id}
                  store={store}
                  goalCents={goalCents}
                  periodStart={thisMonth}
                />
              )
            })}
          </div>
        </section>

        <Separator />

        {/* Fee settings */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Fee Defaults
          </h2>
          <FeeSettingsForm initialValues={globalSettings} />
        </section>

        <Separator />

        {/* Telegram */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Telegram
          </h2>
          <TelegramSection />
        </section>

        <Separator />

        {/* Passkeys */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Passkeys (Face ID)
          </h2>
          <PasskeySection passkeys={passkeys} />
        </section>

        <Separator />

        {/* Reprocess */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Tools
          </h2>
          <ReprocessButton />
        </section>

        <Separator />

        {/* Danger zone */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Account
          </h2>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="w-full h-12 rounded-2xl border border-border text-muted-foreground font-semibold text-sm hover:text-refund-red hover:border-refund-red transition-colors"
            >
              Sign out
            </button>
          </form>
        </section>

      </div>
    </div>
  )
}
