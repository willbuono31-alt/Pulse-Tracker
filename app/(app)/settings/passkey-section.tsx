'use client'

import { useState } from 'react'
import { startRegistration } from '@simplewebauthn/browser'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/utils'

interface Passkey {
  id: string
  device_name: string | null
  created_at: string
  last_used_at: string | null
}

interface Props {
  passkeys: Passkey[]
}

export function PasskeySection({ passkeys: initial }: Props) {
  const [passkeys, setPasskeys] = useState(initial)
  const [status, setStatus] = useState<'idle' | 'working' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  async function handleRegister() {
    setStatus('working')
    setErrorMsg('')
    try {
      // Get challenge from server
      const challengeRes = await fetch('/api/auth/passkey/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: 'challenge' }),
      })
      if (!challengeRes.ok) throw new Error('Failed to get challenge')
      const { options, challengeId } = await challengeRes.json()

      // Prompt Face ID / platform authenticator
      const credential = await startRegistration(options)

      // Verify with server
      const verifyRes = await fetch('/api/auth/passkey/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: 'verify', challengeId, credential }),
      })
      if (!verifyRes.ok) throw new Error('Verification failed')
      const newPasskey = await verifyRes.json()

      setPasskeys(p => [...p, newPasskey])
      setStatus('success')
      setTimeout(() => setStatus('idle'), 3000)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error'
      if (msg.includes('NotAllowedError') || msg.includes('cancelled')) {
        setStatus('idle')
      } else {
        setErrorMsg(msg)
        setStatus('error')
      }
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/auth/passkey/${id}`, { method: 'DELETE' })
    setPasskeys(p => p.filter(pk => pk.id !== id))
  }

  return (
    <div className="rounded-2xl bg-card p-5 space-y-4">
      <p className="text-sm text-muted-foreground">
        Register Face ID or Touch ID on this device for instant one-tap login.
      </p>

      {passkeys.length > 0 && (
        <div className="space-y-2">
          {passkeys.map(pk => (
            <div key={pk.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
              <div>
                <p className="text-sm font-medium text-foreground">
                  {pk.device_name ?? 'Passkey'}
                </p>
                <p className="text-xs text-muted-foreground">
                  Added {formatDate(pk.created_at)}
                  {pk.last_used_at ? ` · Last used ${formatDate(pk.last_used_at)}` : ''}
                </p>
              </div>
              <button
                onClick={() => handleDelete(pk.id)}
                className="text-xs text-muted-foreground hover:text-refund-red transition-colors px-2 py-1"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-refund-red">{errorMsg}</p>
      )}

      <Button
        onClick={handleRegister}
        disabled={status === 'working'}
        variant={status === 'success' ? 'lime' : 'outline'}
        className="w-full"
        size="sm"
      >
        {status === 'success'
          ? '✓ Passkey added'
          : status === 'working'
          ? 'Setting up…'
          : passkeys.length > 0
          ? 'Add another passkey'
          : 'Set up Face ID / Touch ID'}
      </Button>
    </div>
  )
}
