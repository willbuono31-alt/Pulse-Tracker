import { createClient as createSupabaseClient } from '@supabase/supabase-js'

// Server-side client using the service-role key — bypasses RLS.
// Never expose SUPABASE_SERVICE_ROLE_KEY to the client.
export function createClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}
