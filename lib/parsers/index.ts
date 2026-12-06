import type { ParseResult } from './types'
import { detectEmailType } from './detect'
import { parseSaleConfirmed } from './sale-confirmed'
import { parsePayout } from './payout'
import { parseRefund } from './refund'
import { parseCancel } from './cancel'

export { detectEmailType }
export type { ParseResult }

export function parseEmail(
  subject: string,
  fromAddress: string,
  body: string,
): ParseResult {
  const type = detectEmailType(subject, fromAddress)

  if (type === 'sale') {
    const data = parseSaleConfirmed(subject, body)
    if (data) return { type: 'sale', data }
  }

  if (type === 'payout') {
    const data = parsePayout(subject, body)
    if (data) return { type: 'payout', data }
  }

  if (type === 'return_request' || type === 'refund') {
    const data = parseRefund(subject, body)
    if (data) return { type, data }
  }

  if (type === 'cancel_request' || type === 'cancelled') {
    const data = parseCancel(subject, body)
    if (data) return { type, data }
  }

  return { type: 'unrecognized' }
}
