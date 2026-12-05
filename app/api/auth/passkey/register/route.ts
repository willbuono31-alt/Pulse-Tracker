import { NextRequest, NextResponse } from 'next/server'
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
} from '@simplewebauthn/server'
import { createClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/auth/session'
import { generateToken } from '@/lib/utils'

// Mark as Node.js runtime (simplewebauthn/server requires Node, not Edge)
export const runtime = 'nodejs'

function getRpConfig() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const url = new URL(appUrl)
  return {
    rpName: 'Pulse',
    rpID: url.hostname,
    origin: appUrl,
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const body = await req.json()
  const supabase = createClient()
  const { rpName, rpID, origin } = getRpConfig()

  if (body.step === 'challenge') {
    // Fetch existing credentials to exclude
    const { data: existingKeys } = await supabase.from('passkeys').select('credential_id')
    const excludeCredentials = (existingKeys ?? []).map(k => ({
      id: k.credential_id,
      type: 'public-key' as const,
    }))

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: 'will',
      userDisplayName: 'Will',
      attestationType: 'none',
      excludeCredentials,
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
        authenticatorAttachment: 'platform',
      },
    })

    const challengeId = generateToken(16)
    await supabase.from('auth_challenges').insert({
      id: challengeId,
      challenge: options.challenge,
      type: 'registration',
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
      .eq('type', 'registration')
      .gt('expires_at', new Date().toISOString())
      .single()

    if (!challengeRow) {
      return NextResponse.json({ error: 'Challenge expired' }, { status: 400 })
    }

    await supabase.from('auth_challenges').delete().eq('id', challengeId)

    let verification
    try {
      verification = await verifyRegistrationResponse({
        response: credential,
        expectedChallenge: challengeRow.challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
      })
    } catch {
      return NextResponse.json({ error: 'Verification failed' }, { status: 400 })
    }

    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json({ error: 'Not verified' }, { status: 400 })
    }

    const { credentialID, credentialPublicKey, counter } = verification.registrationInfo
    const credentialId = Buffer.from(credentialID).toString('base64url')
    const publicKey = Buffer.from(credentialPublicKey).toString('base64url')

    const deviceName = credential.response?.clientDataJSON
      ? (() => {
          try {
            const ua = req.headers.get('user-agent') ?? ''
            if (ua.includes('iPhone') || ua.includes('iPad')) return 'iPhone'
            if (ua.includes('Mac')) return 'Mac'
            if (ua.includes('Android')) return 'Android'
            return 'Device'
          } catch { return 'Device' }
        })()
      : 'Device'

    const { data: newPasskey } = await supabase
      .from('passkeys')
      .insert({ credential_id: credentialId, public_key: publicKey, counter, device_name: deviceName })
      .select()
      .single()

    return NextResponse.json(newPasskey)
  }

  return NextResponse.json({ error: 'Invalid step' }, { status: 400 })
}
