import { NextResponse } from 'next/server'

export async function GET() {
  const token  = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID

  if (!token || !chatId) {
    return NextResponse.json({ error: 'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID' }, { status: 500 })
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: '🛒 *New Sale — orvello*\nTest Item - 40oz Tumbler\n💰 $24.99',
      parse_mode: 'Markdown',
    }),
  })

  const data = await res.json()
  return NextResponse.json(data)
}
