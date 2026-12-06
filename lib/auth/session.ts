import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { SESSION_COOKIE, SESSION_DURATION_SECONDS } from '@/lib/constants'
import { generateToken } from '@/lib/utils'
import type { Session } from '@/lib/types'

export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value
  if (!sessionId) return null

  const supabase = createClient()
  const { data } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', sessionId)
    .gt('expires_at', new Date().toISOString())
    .single()

  if (!data) return null

  // Rolling expiry: update last_seen_at
  await supabase
    .from('sessions')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', sessionId)

  return data as Session
}

export async function requireSession(): Promise<Session> {
  const session = await getSession()
  if (!session) throw new Error('Unauthenticated')
  return session
}

export async function createSession(opts?: { userAgent?: string; ip?: string }): Promise<string> {
  const sessionId = generateToken(32)
  const expiresAt = new Date(Date.now() + SESSION_DURATION_SECONDS * 1000)

  const supabase = createClient()
  await supabase.from('sessions').insert({
    id: sessionId,
    expires_at: expiresAt.toISOString(),
    last_seen_at: new Date().toISOString(),
    user_agent: opts?.userAgent ?? null,
    ip_address: opts?.ip ?? null,
  })

  // Try to set via cookies() — works in Server Actions and Server Components.
  // Route Handlers must also call applySessionCookie() on their Response.
  try {
    const cookieStore = await cookies()
    cookieStore.set(SESSION_COOKIE, sessionId, sessionCookieOptions())
  } catch {
    // In Route Handlers cookies() may throw; caller sets cookie on the Response directly.
  }

  return sessionId
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: SESSION_DURATION_SECONDS,
    path: '/',
  }
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value
  if (!sessionId) return

  const supabase = createClient()
  await supabase.from('sessions').delete().eq('id', sessionId)
  cookieStore.delete(SESSION_COOKIE)
}
