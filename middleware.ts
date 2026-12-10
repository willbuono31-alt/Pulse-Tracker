import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE } from '@/lib/constants'

const PUBLIC_PREFIXES = [
  '/login',
  '/api/auth/',
  '/api/telegram',
  '/api/ingest',
  '/api/v1/',
  '/api/debug',
  '/api/profit/',   // JARVIS integration — secured by x-jarvis-key header, not session
  '/_next/',
  '/favicon.ico',
  '/manifest.json',
  '/sw.js',
  '/icons/',
]

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (PUBLIC_PREFIXES.some(p => pathname.startsWith(p))) {
    return NextResponse.next()
  }

  const sessionId = req.cookies.get(SESSION_COOKIE)?.value
  if (!sessionId) {
    const loginUrl = new URL('/login', req.url)
    loginUrl.searchParams.set('from', pathname)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
