import type { EmailType } from './types'

const STORE_GMAILS = ['willbuono31@gmail.com', 'w21532033@gmail.com', 'm71618026@gmail.com', 'adsbybone@gmail.com']

export function detectEmailType(subject: string, fromAddress: string): EmailType {
  // Strip "Fwd: " / "Fw: " prefix so manual forwards still match
  const rawSub = subject.replace(/^(fwd?:\s*)+/i, '')
  const sub = rawSub.toLowerCase()
  const from = fromAddress.toLowerCase()

  // Allow ebay.com senders OR the known store Gmail addresses (manual forwards)
  const isKnownSender =
    from.includes('ebay.com') ||
    from.includes('ebay.co') ||
    STORE_GMAILS.some(g => from.includes(g))

  if (!isKnownSender) {
    return 'unrecognized'
  }

  // Exclude listing/listing-management emails before sale check
  const isListingEmail =
    sub.includes('listing is live') ||
    sub.includes('listing is now live') ||
    sub.includes('is now live') ||
    sub.includes('is live') ||
    sub.includes('view listing') ||
    sub.includes('your listing') ||
    sub.includes('item is listed') ||
    sub.includes('scheduled to end') ||
    sub.includes('listing ended') ||
    sub.includes('listing has ended')

  if (!isListingEmail && (
    sub.includes('you made the sale') ||
    sub.includes('your item has sold') ||
    sub.includes('great news') ||
    sub.includes('offer accepted') ||
    sub.includes('accepted your offer') ||
    sub.includes('your offer has been accepted') ||
    sub.includes('congratulations') ||
    sub.includes('you sold')
  )) {
    return 'sale'
  }
  if (sub.includes('payout') || sub.includes('funds available') || sub.includes('payment sent to your bank')) {
    return 'payout'
  }
  if (sub.includes('return request') || sub.includes('return case') || sub.includes('buyer opened a return')) {
    return 'return_request'
  }
  if (
    sub.includes('cancellation request') ||
    sub.includes('cancel request') ||
    sub.includes('wants to cancel') ||
    sub.includes('buyer requested') ||
    sub.includes('cancel your order')
  ) {
    return 'cancel_request'
  }
  if (
    sub.includes('order cancelled') ||
    sub.includes('order has been cancelled') ||
    sub.includes("you've cancelled") ||
    sub.includes('cancellation confirmed') ||
    sub.includes('your order was cancelled') ||
    sub.includes('order cancellation') ||
    sub.includes('has been cancelled')
  ) {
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
