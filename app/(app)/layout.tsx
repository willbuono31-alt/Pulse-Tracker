import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { BottomNav } from '@/components/layout/bottom-nav'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session) redirect('/login')

  return (
    <div className="flex flex-col min-h-screen">
      <main className="flex-1 pb-nav overflow-y-auto">
        <div className="max-w-lg mx-auto">
          {children}
        </div>
      </main>
      <BottomNav />
    </div>
  )
}
