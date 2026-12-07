import type { ParsedSale } from './types'
import { htmlToText, parseEbayDate, dollarsToCents } from './utils'

/**
 * Parse an eBay "You made a sale" email.
 *
 * Tested against the Dec 2026 eBay email format where order details appear as:
 *   Sold: $43.28
 *   Order: 06-15531-05258
 *   Date sold: Dec 05, 2026
 *   Buyer: ketteringyankee
 *   Quantity sold: 1
 */
export function parseSaleConfirmed(subject: string, body: string): ParsedSale | null {
  const text = htmlToText(body)

  // --- Order ID (eBay format: XX-XXXXX-XXXXX) ---
  // Try URL first (more reliable): orderid=06-15531-05258
  const urlOrderMatch = body.match(/orderid=([0-9]{2}-[0-9]{5}-[0-9]{5})/i)
  const textOrderMatch = text.match(/Order[:\s]+([0-9]{2}-[0-9]{5}-[0-9]{5})/i)
  const ebayOrderId = (urlOrderMatch?.[1] ?? textOrderMatch?.[1] ?? '').trim()
  if (!ebayOrderId) return null

  // --- Sale price (regular sale OR accepted offer) ---
  const priceMatch = text.match(
    /(?:Sold|Sale price|Offer price|Best offer|Accepted offer|Amount)[:\s]+\$([\d,]+\.[\d]{2})/i
  ) ?? text.match(/\$([\d,]+\.[\d]{2})\s*(?:sold|paid|accepted)/i)
  if (!priceMatch) return null
  const revenueCents = dollarsToCents(priceMatch[1])
  if (revenueCents <= 0) return null

  // --- Date sold ---
  const dateMatch = text.match(/Date\s+sold[:\s]+([A-Z][a-z]{2,8}\s+\d{1,2},\s+\d{4})/i)
  const soldAt = dateMatch ? parseEbayDate(dateMatch[1]) : null
  if (!soldAt) return null

  // --- Buyer username ---
  const buyerMatch = text.match(/Buyer[:\s]+([a-zA-Z0-9._-]+)/i)
  const buyerUsername = buyerMatch?.[1]?.trim() ?? null

  // --- Quantity ---
  const qtyMatch = text.match(/Quantity\s+sold[:\s]+(\d+)/i)
  const quantity = qtyMatch ? parseInt(qtyMatch[1], 10) : 1

  // --- Item title: prefer subject line, strip "You made the sale for " prefix ---
  const subjectMatch = subject.match(/You made (?:the )?sale for (.+)/i)
  const itemTitle = subjectMatch
    ? subjectMatch[1].replace(/\.{3}$/, '').trim()
    : extractItemTitleFromBody(text)

  // --- Ship by date ---
  const shipByMatch = text.match(/Ship\s+by[:\s]+([A-Z][a-z]{2,8}\s+\d{1,2},\s+\d{4})/i)
  const shipByDate = shipByMatch ? parseEbayDate(shipByMatch[1]) : null

  // Confidence: high if we have order ID + price + date, low if we're guessing any
  const confidence = ebayOrderId && revenueCents > 0 && soldAt ? 'high' : 'low'

  return { ebayOrderId, buyerUsername, revenueCents, itemTitle, quantity, soldAt, shipByDate, confidence }
}

function extractItemTitleFromBody(text: string): string {
  // Fall back to the first long-ish non-boilerplate sentence after "sold"
  const match = text.match(/(?:item|listing|product)[:\s]+([A-Z][^.]{10,80})/i)
  return match?.[1]?.trim() ?? 'Unknown item'
}
