import { NextRequest, NextResponse } from 'next/server'
import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server'
import { createClient } from '@/lib/supabase/server'
import { createSession, sessionCookieOptions } from '@/lib/auth/session'
import { SESSION_COOKIE } from '@/lib/constants'
import { generateToken } from '@/lib/utils'

export const runtime = 'nodejs'

function getRpConfig() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const url = new URL(appUrl)
  return { rpID: url.hostname, origin: appUrl }
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const supabase = createClient()
  const { rpID, origin } = getRpConfig()

  if (body.step === 'challenge') {
    const { data: passkeys } = await supabase.from('passkeys').select('credential_id')
    if (!passkeys?.length) {
      return NextResponse.json({ error: 'No passkeys registered' }, { status: 404 })
    }

    const allowCredentials = passkeys.map(pk => ({
      id: pk.credential_id,
      type: 'public-key' as const,
    }))

    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials,
      userVerification: 'preferred',
    })

    const challengeId = generateToken(16)
    await supabase.from('auth_challenges').insert({
      id: challengeId,
      challenge: options.challenge,
      type: 'authentication',
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    })

    return NextResponse.json({ options, challengeId })
  }

  if (body.step === 'verify') {
    const { challengeId, credential } = body

    const { data: challengeRow } = await supabase
      .from('auth_challenges')
      .select('*')
      .eq('id', challengeId)
      .eq('type', 'authentication')
      .gt('expires_at', new Date().toISOString())
      .single()

    if (!challengeRow) {
      return NextResponse.json({ error: 'Challenge expired' }, { status: 400 })
    }

    await supabase.from('auth_challenges').delete().eq('id', challengeId)

    const credentialId = credential.id
    const { data: passkey } = await supabase
      .from('passkeys')
      .select('*')
      .eq('credential_id', credentialId)
      .single()

    if (!passkey) {
      return NextResponse.json({ error: 'Passkey not found' }, { status: 404 })
    }

    let verification
    try {
      verification = await verifyAuthenticationResponse({
        response: credential,
        expectedChallenge: challengeRow.challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        authenticator: {
          credentialID: passkey.credential_id,
          credentialPublicKey: Buffer.from(passkey.public_key, 'base64url'),
          counter: passkey.counter,
        },
      })
    } catch {
      return NextResponse.json({ error: 'Verification failed' }, { status: 400 })
    }

    if (!verification.verified) {
      return NextResponse.json({ error: 'Not verified' }, { status: 400 })
    }

    // Update counter
    await supabase
      .from('passkeys')
      .update({ counter: verification.authenticationInfo.newCounter, last_used_at: new Date().toISOString() })
      .eq('id', passkey.id)

    // Create session and set cookie on the response
    const sessionId = await createSession({
      userAgent: req.headers.get('user-agent') ?? undefined,
      ip: req.headers.get('x-forwarded-for')?.split(',')[0] ?? undefined,
    })

    const response = NextResponse.json({ success: true })
    response.cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions())
    return response
  }

  return NextResponse.json({ error: 'Invalid step' }, { status: 400 })
}
