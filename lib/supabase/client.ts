'use client'

import { createBrowserClient } from '@supabase/ssr'

// Client-side Supabase client using the anon key.
// All sensitive operations go through server components / API routes.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
