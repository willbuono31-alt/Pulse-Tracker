/** Strip HTML tags and decode common entities, normalise whitespace. */
export function htmlToText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#[0-9]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Parse eBay date strings like "Dec 05, 2026" or "December 5, 2026". */
export function parseEbayDate(raw: string): Date | null {
  const cleaned = raw.trim()
  const d = new Date(cleaned)
  return isNaN(d.getTime()) ? null : d
}

/** Convert a dollar string like "$43.28" or "43.28" to integer cents. */
export function dollarsToCents(raw: string): number {
  const num = parseFloat(raw.replace(/[$,]/g, ''))
  return isNaN(num) ? 0 : Math.round(num * 100)
}
