import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  const urlOk = !!url && url.startsWith('https://') && !url.endsWith('/')
  const keyOk = !!key && key.startsWith('eyJ') && key.length > 100

  let dbOk = false
  let dbError = ''
  try {
    const supabase = createClient()
    const { error } = await supabase.from('login_tokens').select('id').limit(1)
    dbOk = !error
    dbError = error?.message ?? ''
  } catch (e) {
    dbError = String(e)
  }

  return NextResponse.json({
    urlSet: urlOk,
    urlValue: url ? url.slice(0, 30) + '...' : 'NOT SET',
    keySet: keyOk,
    keyPrefix: key ? key.slice(0, 10) + '...' : 'NOT SET',
    dbQueryOk: dbOk,
    dbError,
  })
}
