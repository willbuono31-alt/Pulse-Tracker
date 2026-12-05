export const STORES = [
  { id: 'orvello', name: 'Orvello Market', color: '#E8B84A', emoji: '🟡', ownerName: 'Marla' },
  { id: 'brumes',  name: 'BrumesGoods',   color: '#4C8DF6', emoji: '🔵', ownerName: 'Mason' },
  { id: 'averra',  name: 'Averra',         color: '#D04A63', emoji: '🔴', ownerName: 'Mason' },
] as const

export type StoreId = typeof STORES[number]['id']

export const STORE_MAP = Object.fromEntries(STORES.map(s => [s.id, s])) as Record<StoreId, typeof STORES[number]>

export const DEFAULT_SETTINGS = {
  ebayFeePercent: 12.7,
  ebayFeeFixedCents: 40,
  adFeePercent: 5.0,
  blendedProfitPercent: 20.0,
  monthlyGoalCents: 200_000,
  amazonMatchDaysWindow: 3,
}

export const SESSION_COOKIE = 'pulse_session'
export const SESSION_DURATION_SECONDS = 365 * 24 * 60 * 60

export const TIMEZONE = 'America/New_York'

export const TABS = [
  { id: 'home',     label: 'Home',     href: '/home',     icon: 'Home' },
  { id: 'stores',   label: 'Stores',   href: '/stores',   icon: 'Store' },
  { id: 'insights', label: 'Insights', href: '/insights', icon: 'Lightbulb' },
  { id: 'payouts',  label: 'Payouts',  href: '/payouts',  icon: 'Landmark' },
] as const
