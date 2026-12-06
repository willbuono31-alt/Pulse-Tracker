'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense, useState } from 'react'
import { startAuthentication } from '@simplewebauthn/browser'

function LoginContent() {
  const params = useSearchParams()
  const error = params.get('error')
  const [passkeyStatus, setPasskeyStatus] = useState<'idle' | 'working' | 'error'>('idle')
  const [passkeyError, setPasskeyError] = useState('')

  async function handlePasskeyLogin() {
    setPasskeyStatus('working')
    setPasskeyError('')
    try {
      const challengeRes = await fetch('/api/auth/passkey/authenticate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: 'challenge' }),
      })
      if (!challengeRes.ok) throw new Error('No passkeys registered')
      const { options, challengeId } = await challengeRes.json()

      const credential = await startAuthentication(options)

      const verifyRes = await fetch('/api/auth/passkey/authenticate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: 'verify', challengeId, credential }),
      })
      if (!verifyRes.ok) throw new Error('Authentication failed')

      window.location.href = '/home'
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      if (msg.includes('NotAllowedError') || msg.includes('cancelled')) {
        setPasskeyStatus('idle')
      } else {
        setPasskeyError(msg)
        setPasskeyStatus('error')
      }
    }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-background pt-safe pb-safe">
      <div className="w-full max-w-sm space-y-8">

        {/* Logo */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-lime mb-2">
            <span className="text-2xl font-extrabold text-lime-foreground">P</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Pulse</h1>
          <p className="text-sm text-muted-foreground">Your eBay sales dashboard</p>
        </div>

        {/* Error messages */}
        {error === 'expired' && (
          <div className="rounded-xl bg-refund-red/10 border border-refund-red/20 p-4 text-sm text-refund-red text-center">
            That link has expired or was already used. Request a new one with /login in Telegram.
          </div>
        )}
        {error === 'invalid' && (
          <div className="rounded-xl bg-refund-red/10 border border-refund-red/20 p-4 text-sm text-refund-red text-center">
            Invalid login link. Request a new one with /login in Telegram.
          </div>
        )}

        {/* Passkey login */}
        <div className="space-y-3">
          <button
            onClick={handlePasskeyLogin}
            disabled={passkeyStatus === 'working'}
            className="w-full h-14 rounded-2xl bg-foreground text-background font-bold text-base flex items-center justify-center gap-3 disabled:opacity-60 active:scale-[0.98] transition-all"
          >
            {passkeyStatus === 'working' ? (
              <span>Authenticating…</span>
            ) : (
              <>
                <span className="text-xl">🔑</span>
                <span>Sign in with Face ID</span>
              </>
            )}
          </button>
          {passkeyError && (
            <p className="text-xs text-refund-red text-center">{passkeyError}</p>
          )}
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-border" />
          <span className="text-xs text-muted-foreground">or</span>
          <div className="flex-1 h-px bg-border" />
        </div>

        {/* Telegram magic link */}
        <div className="rounded-2xl bg-card p-5 space-y-3 text-center">
          <p className="text-sm font-semibold text-foreground">Magic link via Telegram</p>
          <p className="text-sm text-muted-foreground">
            Send <code className="bg-muted px-1.5 py-0.5 rounded-lg text-xs font-mono">/login</code> to your Pulse bot and tap the link it sends.
          </p>
          <p className="text-xs text-muted-foreground">
            First time? See <span className="underline underline-offset-2">SETUP.md</span> to configure your bot.
          </p>
        </div>

      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  )
}
