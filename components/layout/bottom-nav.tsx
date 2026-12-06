'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Store, ClipboardList, Lightbulb } from 'lucide-react'
import { cn } from '@/lib/utils'

const tabs = [
  { id: 'home',     label: 'Home',     href: '/home',     Icon: Home },
  { id: 'stores',   label: 'Stores',   href: '/stores',   Icon: Store },
  { id: 'orders',   label: 'Orders',   href: '/orders',   Icon: ClipboardList },
  { id: 'insights', label: 'Insights', href: '/insights', Icon: Lightbulb },
]

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t border-border pb-safe">
      <div className="flex items-stretch h-16 max-w-lg mx-auto">
        {tabs.map(({ id, label, href, Icon }) => {
          const active = pathname.startsWith(href)
          return (
            <Link
              key={id}
              href={href}
              className={cn(
                'flex-1 flex flex-col items-center justify-center gap-0.5 relative transition-colors',
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-lime" />
              )}
              <Icon size={22} strokeWidth={active ? 2.5 : 2} />
              <span className={cn('text-[10px] tracking-wide', active ? 'font-bold' : 'font-medium')}>
                {label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
