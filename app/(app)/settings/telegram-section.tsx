'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { sendTelegramTest } from './actions'

export function TelegramSection() {
  const [status, setStatus] = useState<'idle' | 'sent' | 'error'>('idle')
  const [pending, startTransition] = useTransition()

  function handleTest() {
    startTransition(async () => {
      const result = await sendTelegramTest()
      setStatus(result.error ? 'error' : 'sent')
      setTimeout(() => setStatus('idle'), 3000)
    })
  }

  return (
    <div className="rounded-2xl bg-card p-5 space-y-4">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">Bot status</p>
        <p className="text-sm text-muted-foreground">
          Log in with <code className="bg-muted px-1 rounded text-xs">/login</code> in your Telegram bot to get a magic link.
        </p>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Setup reminder</p>
        <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
          <li>Create a bot with @BotFather → copy the token</li>
          <li>Message @userinfobot → copy your chat ID</li>
          <li>Add both to your Vercel env vars</li>
          <li>Set the webhook (see SETUP.md)</li>
        </ul>
      </div>

      <Button
        onClick={handleTest}
        disabled={pending}
        variant={status === 'sent' ? 'lime' : status === 'error' ? 'destructive' : 'outline'}
        className="w-full"
        size="sm"
      >
        {status === 'sent'
          ? '✓ Message sent!'
          : status === 'error'
          ? '✗ Check TELEGRAM_CHAT_ID'
          : pending
          ? 'Sending…'
          : 'Send test message'}
      </Button>
    </div>
  )
}
