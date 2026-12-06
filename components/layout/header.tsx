import Link from 'next/link'
import { Settings } from 'lucide-react'
import { ThemeToggle } from './theme-toggle'

interface HeaderProps {
  greeting?: boolean
  title?: string
}

export function Header({ greeting = false, title }: HeaderProps) {
  return (
    <header className="flex items-center justify-between px-5 pt-header pb-2">
      <div>
        {greeting ? (
          <p className="text-xl font-extrabold tracking-tight text-foreground">
            Hey Will 👋
          </p>
        ) : (
          <p className="text-xl font-extrabold tracking-tight text-foreground">
            {title}
          </p>
        )}
      </div>
      <div className="flex items-center gap-1">
        <ThemeToggle />
        <Link
          href="/settings"
          className="flex items-center justify-center w-11 h-11 rounded-full text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Settings"
        >
          <Settings size={20} />
        </Link>
      </div>
    </header>
  )
}
