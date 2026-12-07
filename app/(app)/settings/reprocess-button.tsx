'use client'

import { useState } from 'react'

export function ReprocessButton() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [result, setResult] = useState<string | null>(null)

  async function run() {
    setStatus('loading')
    setResult(null)
    try {
      const res = await fetch('/api/reprocess-ui', { method: 'POST' })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Failed')
      setResult(`✓ Processed ${json.processed} email${json.processed !== 1 ? 's' : ''}${json.skipped ? `, ${json.skipped} still unreadable` : ''}`)
      setStatus('done')
    } catch (e: any) {
      setResult(e.message)
      setStatus('error')
    }
  }

  return (
    <div className="rounded-2xl bg-card p-4 space-y-3">
      <div>
        <p className="text-sm font-semibold">Recover missed sales</p>
        <p className="text-xs text-muted-foreground mt-0.5">Re-processes any emails that were received but not tracked.</p>
      </div>
      <button
        onClick={run}
        disabled={status === 'loading'}
        className="w-full rounded-xl bg-primary text-primary-foreground text-sm font-semibold py-2.5 disabled:opacity-50 active:scale-95 transition-transform"
      >
        {status === 'loading' ? 'Processing…' : 'Run now'}
      </button>
      {result && (
        <p className={`text-xs font-medium ${status === 'error' ? 'text-destructive' : 'text-lime-500'}`}>
          {result}
        </p>
      )}
    </div>
  )
}
