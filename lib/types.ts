export interface Store {
  id: string
  name: string
  color: string
  created_at: string
}

export interface Goal {
  id: string
  store_id: string
  period_type: 'monthly'
  period_start: string
  target_cents: number
  created_at: string
}

export interface Setting {
  id: string
  store_id: string | null
  key: string
  value: unknown
  updated_at: string
}

export interface Order {
  id: string
  store_id: string
  ebay_order_id: string
  buyer_username: string | null
  status: 'active' | 'at_risk' | 'cancelled' | 'refunded' | 'completed'
  revenue_cents: number
  ebay_fee_cents: number | null
  ad_fee_cents: number | null
  amazon_cost_cents: number | null
  profit_cents: number | null
  profit_type: 'estimated' | 'actual' | 'exact' | null
  sold_at: string
  email_id: string | null
  created_at: string
}

export interface Payout {
  id: string
  store_id: string
  amount_cents: number
  payout_type: string | null
  paid_at: string
  email_id: string | null
  created_at: string
}

export interface Refund {
  id: string
  store_id: string
  order_id: string | null
  request_id: string | null
  amount_cents: number
  refunded_at: string
  email_id: string | null
  created_at: string
}

export interface Session {
  id: string
  created_at: string
  last_seen_at: string
  expires_at: string
  user_agent: string | null
  ip_address: string | null
}

export interface LoginToken {
  id: string
  token: string
  expires_at: string
  used_at: string | null
  created_at: string
}

export interface Passkey {
  id: string
  credential_id: string
  public_key: string
  counter: number
  device_name: string | null
  created_at: string
  last_used_at: string | null
}

export interface ReviewQueueItem {
  id: string
  queue_type: 'unparsed_email' | 'low_confidence' | 'amazon_match' | 'unmatched_refund'
  email_id: string | null
  amazon_order_id: string | null
  order_id: string | null
  data: unknown
  status: 'pending' | 'confirmed' | 'fixed' | 'ignored'
  resolved_at: string | null
  created_at: string
}

export interface GlobalSettings {
  ebayFeePercent: number
  ebayFeeFixedCents: number
  adFeePercent: number
  blendedProfitPercent: number
}
