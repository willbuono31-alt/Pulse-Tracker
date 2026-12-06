import type { ParsedPayout } from './types'
import { htmlToText, parseEbayDate, dollarsToCents } from './utils'

export function parsePayout(subject: string, body: string): ParsedPayout | null {
  const text = htmlToText(body)

  // Amount: look for "$43.28" near "payout", "transferred", "deposited", "sent"
  const amountMatch = text.match(/(?:payout|transfer(?:red)?|deposit(?:ed)?|sent)[^$]*\$([\d,]+\.[\d]{2})/i)
    ?? text.match(/\$([\d,]+\.[\d]{2})(?:[^$]*(?:payout|transfer|deposit|bank))/i)
  if (!amountMatch) return null
  const amountCents = dollarsToCents(amountMatch[1])
  if (amountCents <= 0) return null

  // Date: "on Dec 05, 2026" or "Date: Dec 05, 2026"
  const dateMatch = text.match(/(?:on|date[:\s]+)([A-Z][a-z]{2,8}\s+\d{1,2},\s+\d{4})/i)
  const paidAt = dateMatch ? parseEbayDate(dateMatch[1]) : new Date()

  // Payout type: "standard payout", "on-demand payout", etc.
  const typeMatch = subject.match(/(on-demand|standard|instant|manual)\s+payout/i)
  const payoutType = typeMatch?.[1]?.toLowerCase() ?? null

  return { amountCents, paidAt: paidAt ?? new Date(), payoutType, confidence: amountMatch ? 'high' : 'low' }
}
