import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { sendMessage } from '@/lib/telegram/bot'
import { generateToken } from '@/lib/utils'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  // Validate Telegram's secret-token header
  const secret = req.headers.get('x-telegram-bot-api-secret-token')
  if (secret !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return new NextResponse('Unauthorized', { status: 401 })
  }

  let body: TelegramUpdate
  try {
    body = await req.json()
  } catch {
    return new NextResponse('OK')
  }

  const message = body.message
  if (!message?.text) return new NextResponse('OK')

  const chatId = String(message.chat.id)
  const allowedChatId = process.env.TELEGRAM_CHAT_ID

  // If not configured yet, /start reveals the chat ID
  if (!allowedChatId) {
    if (message.text.startsWith('/start')) {
      await sendMessage(
        chatId,
        `👋 <b>Pulse bot detected!</b>\n\nYour Telegram chat ID is:\n<code>${chatId}</code>\n\nSet <code>TELEGRAM_CHAT_ID=${chatId}</code> in your Vercel environment variables, then redeploy.`
      )
    }
    return new NextResponse('OK')
  }

  // Lock to the configured chat ID
  if (chatId !== allowedChatId) return new NextResponse('OK')

  const text = message.text.trim()

  if (text.startsWith('/login')) {
    await handleLogin(chatId)
  } else if (text.startsWith('/help')) {
    await handleHelp(chatId)
  } else {
    // Phase 3 adds: /today /yesterday /week /month /store /goals /pending /payouts /insight
    await sendMessage(chatId, '⚡ <b>Pulse</b> — Phase 3 commands coming soon.\n\nFor now: /login /help')
  }

  return new NextResponse('OK')
}

async function handleLogin(chatId: string) {
  const token = generateToken(32)
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

  const supabase = createClient()
  await supabase.from('login_tokens').insert({
    token,
    expires_at: expiresAt.toISOString(),
  })

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? ''
  const url = `${appUrl}/api/auth/magic-link?token=${token}`

  await sendMessage(
    chatId,
    `🔐 <b>Your Pulse login link</b>\n\nTap to sign in (expires in 10 minutes):\n${url}\n\n<i>Single use. Don't share it.</i>`
  )
}

async function handleHelp(chatId: string) {
  await sendMessage(
    chatId,
    `⚡ <b>Pulse Commands</b>\n\n` +
    `/login — get a magic login link\n` +
    `/today — today's summary\n` +
    `/yesterday — yesterday's summary\n` +
    `/week — this week\n` +
    `/month — this month\n` +
    `/store orvello|brumes|averra — store detail\n` +
    `/goals — progress toward monthly goals\n` +
    `/pending — at-risk orders\n` +
    `/payouts — recent payouts\n` +
    `/insight — latest AI insight\n\n` +
    `<i>Commands beyond /login arrive in Phase 3.</i>`
  )
}

// Minimal Telegram update type
interface TelegramUpdate {
  message?: {
    message_id: number
    chat: { id: number; type: string }
    text?: string
    from?: { id: number; username?: string }
  }
}
