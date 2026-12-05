const TG_BASE = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`

export interface TelegramSendOptions {
  parse_mode?: 'HTML' | 'Markdown' | 'MarkdownV2'
  reply_markup?: object
  disable_web_page_preview?: boolean
}

export async function sendMessage(
  chatId: string | number,
  text: string,
  opts: TelegramSendOptions = {}
): Promise<void> {
  await fetch(`${TG_BASE}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...opts,
    }),
  })
}

export async function setWebhook(url: string, secretToken: string): Promise<unknown> {
  const res = await fetch(`${TG_BASE}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, secret_token: secretToken }),
  })
  return res.json()
}

export async function deleteWebhook(): Promise<unknown> {
  const res = await fetch(`${TG_BASE}/deleteWebhook`, { method: 'POST' })
  return res.json()
}

export function storeEmoji(storeId: string): string {
  const map: Record<string, string> = {
    orvello: '🟡',
    brumes: '🔵',
    averra: '🔴',
  }
  return map[storeId] ?? '⚪'
}
