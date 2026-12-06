import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createSession, sessionCookieOptions } from '@/lib/auth/session'
import { SESSION_COOKIE } from '@/lib/constants'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const token = searchParams.get('token')

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? ''

  // Use req.url as base so redirects always have an absolute URL
  const base = appUrl || new URL(req.url).origin

  if (!token) {
    return NextResponse.redirect(`${base}/login?error=invalid`)
  }

  const supabase = createClient()

  const { data: loginToken, error: dbError } = await supabase
    .from('login_tokens')
    .select('*')
    .eq('token', token)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .single()

  if (dbError || !loginToken) {
    console.error('magic-link token lookup failed:', dbError?.message)
    return NextResponse.redirect(`${base}/login?error=expired`)
  }

  // Mark token as used
  await supabase
    .from('login_tokens')
    .update({ used_at: new Date().toISOString() })
    .eq('id', loginToken.id)

  // Create the session record in DB
  const sessionId = await createSession({
    userAgent: req.headers.get('user-agent') ?? undefined,
    ip: req.headers.get('x-forwarded-for')?.split(',')[0] ?? undefined,
  })

  // Set the cookie directly on the redirect response — required in Route Handlers
  const response = NextResponse.redirect(`${base}/home`)
  response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions())
  return response
}
