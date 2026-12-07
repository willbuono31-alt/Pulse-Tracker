import type { EmailType } from './types'

export function detectEmailType(subject: string, fromAddress: string): EmailType {
  const sub = subject.toLowerCase()
  const from = fromAddress.toLowerCase()

  if (!from.includes('ebay.com') && !from.includes('ebay.co')) {
    return 'unrecognized'
  }

  if (
    sub.includes('you made the sale') ||
    sub.includes('your item has sold') ||
    sub.includes('great news') ||
    sub.includes('offer accepted') ||
    sub.includes('accepted your offer') ||
    sub.includes('your offer has been accepted') ||
    sub.includes('congratulations') ||
    sub.includes('you sold')
  ) {
    return 'sale'
  }
  if (sub.includes('payout') || sub.includes('funds available') || sub.includes('payment sent to your bank')) {
    return 'payout'
  }
  if (sub.includes('return request') || sub.includes('return case') || sub.includes('buyer opened a return')) {
    return 'return_request'
  }
  if (sub.includes('cancellation request') || sub.includes('cancel request') || sub.includes('wants to cancel')) {
    return 'cancel_request'
  }
  if (sub.includes('order cancelled') || sub.includes('order has been cancelled') || sub.includes("you've cancelled") || sub.includes('cancellation confirmed')) {
    return 'cancelled'
  }
  if (sub.includes('refund')) {
    return 'refund'
  }
  if (sub.includes('offer')) {
    return 'offer'
  }

  return 'unrecognized'
}
