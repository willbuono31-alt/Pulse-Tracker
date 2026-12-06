export type EmailType =
  | 'sale'
  | 'cancel_request'
  | 'return_request'
  | 'refund'
  | 'payout'
  | 'offer'
  | 'amazon_order'
  | 'amazon_shipped'
  | 'unrecognized'

export interface ParsedSale {
  ebayOrderId: string
  buyerUsername: string | null
  revenueCents: number
  itemTitle: string
  quantity: number
  soldAt: Date
  shipByDate: Date | null
  confidence: 'high' | 'low'
}

export interface ParsedPayout {
  amountCents: number
  paidAt: Date
  payoutType: string | null
  confidence: 'high' | 'low'
}

export interface ParsedRefund {
  amountCents: number
  ebayOrderId: string | null
  requestId: string | null
  occurredAt: Date
  confidence: 'high' | 'low'
}

export type ParseResult =
  | { type: 'sale';           data: ParsedSale }
  | { type: 'payout';         data: ParsedPayout }
  | { type: 'return_request'; data: ParsedRefund }
  | { type: 'refund';         data: ParsedRefund }
  | { type: 'unrecognized' }
