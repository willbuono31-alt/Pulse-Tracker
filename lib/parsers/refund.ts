import type { ParsedRefund } from './types'
import { htmlToText, parseEbayDate, dollarsToCents } from './utils'

export function parseRefund(subject: string, body: string): ParsedRefund | null {
  const text = htmlToText(body)

  // Amount
  const amountMatch = text.match(/(?:refund(?:ed)?|return(?:ed)?)[^$]*\$([\d,]+\.[\d]{2})/i)
    ?? text.match(/\$([\d,]+\.[\d]{2})(?:[^$]*(?:refund|return))/i)
  const amountCents = amountMatch ? dollarsToCents(amountMatch[1]) : 0

  // Order ID
  const orderMatch = text.match(/(?:order|item)[:\s#]*([0-9]{2}-[0-9]{5}-[0-9]{5})/i)
  const ebayOrderId = orderMatch?.[1] ?? null

  // Case/request ID
  const caseMatch = text.match(/(?:case|request|return)[:\s#]*([A-Z0-9]{6,20})/i)
  const requestId = caseMatch?.[1] ?? null

  // Date
  const dateMatch = text.match(/(?:on|date[:\s]+)([A-Z][a-z]{2,8}\s+\d{1,2},\s+\d{4})/i)
  const occurredAt = dateMatch ? (parseEbayDate(dateMatch[1]) ?? new Date()) : new Date()

  const confidence = amountCents > 0 || ebayOrderId ? 'high' : 'low'

  return { amountCents, ebayOrderId, requestId, occurredAt, confidence }
}
