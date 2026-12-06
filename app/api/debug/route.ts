import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateToken } from '@/lib/utils'

export async function GET() {
  const supabase = createClient()
  const results: Record<string, unknown> = {}

  // Test login_tokens read
  const { error: ltErr } = await supabase.from('login_tokens').select('id').limit(1)
  results.login_tokens_read = ltErr ? `ERROR: ${ltErr.message}` : 'OK'

  // Test sessions insert + read + delete
  const testId = generateToken(16)
  const { error: insErr } = await supabase.from('sessions').insert({
    id: testId,
    expires_at: new Date(Date.now() + 60000).toISOString(),
    last_seen_at: new Date().toISOString(),
  })
  results.sessions_insert = insErr ? `ERROR: ${insErr.message}` : 'OK'

  if (!insErr) {
    const { data, error: selErr } = await supabase.from('sessions').select('id').eq('id', testId).single()
    results.sessions_read = selErr ? `ERROR: ${selErr.message}` : (data ? 'OK' : 'NOT FOUND')
    await supabase.from('sessions').delete().eq('id', testId)
  }

  return NextResponse.json(results)
}
