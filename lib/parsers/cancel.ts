import type { ParsedCancel } from './types'
import { htmlToText, parseEbayDate } from './utils'

export function parseCancel(subject: string, body: string): ParsedCancel | null {
  const text = htmlToText(body)

  // Order ID — old format XX-XXXXX-XXXXX or newer long numeric
  const orderMatch =
    body.match(/orderid=([0-9]{2}-[0-9]{5}-[0-9]{5})/i) ??
    text.match(/[Oo]rder(?:\s+number)?[:\s#]*([0-9]{2}-[0-9]{5}-[0-9]{5})/) ??
    text.match(/[Oo]rder(?:\s+number)?[:\s#]*([0-9]{12,20})/)
  const ebayOrderId = orderMatch?.[1] ?? null

  // Who initiated it
  // eBay buyer-request email: "wants to cancel" / "cancellation request"
  // eBay seller-confirmed:    "you've cancelled" / "you cancelled"
  const sub = subject.toLowerCase()
  const bodyLower = text.toLowerCase()
  let initiatedBy: 'buyer' | 'seller' | 'unknown' = 'unknown'
  if (
    sub.includes('cancellation request') ||
    sub.includes('wants to cancel') ||
    bodyLower.includes('buyer has requested') ||
    bodyLower.includes('wants to cancel')
  ) {
    initiatedBy = 'buyer'
  } else if (
    sub.includes("you've cancelled") ||
    sub.includes('you cancelled') ||
    bodyLower.includes("you've cancelled") ||
    bodyLower.includes('you cancelled this order')
  ) {
    initiatedBy = 'seller'
  }

  // Reason (eBay sometimes includes it)
  const reasonMatch = text.match(/[Rr]eason[:\s]+([^.]{5,80})/)
  const reason = reasonMatch?.[1]?.trim() ?? null

  // Date
  const dateMatch = text.match(/([A-Z][a-z]{2,8}\s+\d{1,2},\s+\d{4})/)
  const occurredAt = dateMatch ? (parseEbayDate(dateMatch[1]) ?? new Date()) : new Date()

  const confidence = ebayOrderId ? 'high' : 'low'

  return { ebayOrderId, initiatedBy, reason, occurredAt, confidence }
}
