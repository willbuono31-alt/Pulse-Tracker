import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createSession, sessionCookieOptions } from '@/lib/auth/session'
import { SESSION_COOKIE } from '@/lib/constants'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const token = searchParams.get('token')

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? ''

  if (!token) {
    return NextResponse.redirect(`${appUrl}/login?error=invalid`)
  }

  const supabase = createClient()

  const { data: loginToken } = await supabase
    .from('login_tokens')
    .select('*')
    .eq('token', token)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .single()

  if (!loginToken) {
    return NextResponse.redirect(`${appUrl}/login?error=expired`)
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
  const response = NextResponse.redirect(`${appUrl}/home`)
  response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions())
  return response
}
