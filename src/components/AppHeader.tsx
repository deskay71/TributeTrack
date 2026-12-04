import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, KeyRound, LogOut } from 'lucide-react'
import { Logo } from './Logo'
import { useAuth } from '../lib/auth'

export function AccountMenu({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { profile, signOut } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  if (!profile) return null
  const initials = (profile.display_name || profile.username).split(/\s+/).map((s) => s[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className={`flex cursor-pointer items-center gap-2 rounded-full py-1 pr-2.5 pl-1 transition ${tone === 'dark' ? 'hover:bg-white/10' : 'hover:bg-stone-100'}`}>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-maroon-800 text-xs font-bold text-gold-300">{initials}</span>
        <span className={`hidden text-sm font-semibold sm:block ${tone === 'dark' ? 'text-white' : 'text-stone-800'}`}>{profile.display_name || profile.username}</span>
        <ChevronDown className={`h-4 w-4 ${tone === 'dark' ? 'text-white/60' : 'text-stone-400'}`} />
      </button>
      {open && (
        <div className="tt-fade-up absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl">
          <div className="border-b border-stone-100 px-4 py-3">
            <p className="text-sm font-semibold text-stone-900">{profile.display_name || profile.username}</p>
            <p className="text-xs text-stone-500">@{profile.username} &middot; {profile.role === 'admin' ? 'Administrator' : 'Family account'}</p>
          </div>
          <Link to="/account" onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-stone-700 hover:bg-stone-50">
            <KeyRound className="h-4 w-4 text-stone-400" /> Account and password
          </Link>
          <button
            onClick={async () => {
              await signOut()
              nav('/login')
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-sm text-red-700 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export function AppHeader({ children }: { children?: ReactNode }) {
  const { profile } = useAuth()
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to={profile?.role === 'admin' ? '/admin' : '/app'}>
          <Logo size={30} />
        </Link>
        <div className="flex items-center gap-3">
          {children}
          <AccountMenu />
        </div>
      </div>
    </header>
  )
}
