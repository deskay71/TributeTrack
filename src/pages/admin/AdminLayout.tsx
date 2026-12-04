import { useEffect, useState } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { Activity, LayoutDashboard, ScrollText, UsersRound } from 'lucide-react'
import { AccountMenu } from '../../components/AppHeader'
import { LogoMark, Wordmark } from '../../components/Logo'
import { cx } from '../../components/ui'
import { supabase } from '../../lib/supabase'

export default function AdminLayout() {
  const [pending, setPending] = useState(0)
  useEffect(() => {
    const load = () => supabase.from('memorials').select('id', { count: 'exact', head: true }).eq('status', 'pending').then(({ count }) => setPending(count || 0))
    load()
    const ch = supabase.channel('admin-pending').on('postgres_changes', { event: '*', schema: 'public', table: 'memorials' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  const nav = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/memorials', label: 'Memorials', icon: ScrollText, badge: pending },
    { to: '/admin/users', label: 'Family accounts', icon: UsersRound },
    { to: '/admin/activity', label: 'Platform activity', icon: Activity },
  ]

  return (
    <div className="min-h-screen bg-ivory lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="hidden bg-maroon-950 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <Link to="/admin" className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
          <LogoMark size={28} tone="light" />
          <Wordmark tone="light" className="text-[1.05rem]" />
        </Link>
        <p className="px-5 pt-5 pb-2 text-[11px] font-semibold tracking-wider text-gold-400/80 uppercase">Administration</p>
        <nav className="flex-1 space-y-0.5 px-3">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition', isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white')}>
              <n.icon className="h-4.5 w-4.5" />
              <span className="flex-1">{n.label}</span>
              {!!n.badge && <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[11px] font-bold text-maroon-950">{n.badge}</span>}
            </NavLink>
          ))}
        </nav>
        <p className="p-5 text-xs text-white/35">Every contribution. Accounted for.</p>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-2.5 lg:hidden"><LogoMark size={28} /><span className="font-display font-bold text-maroon-900">Admin</span></div>
            <p className="hidden text-sm font-medium text-stone-500 lg:block">Administrator console</p>
            <AccountMenu />
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold', isActive ? 'bg-maroon-800 text-white' : 'text-stone-600 hover:bg-stone-100')}>
                <n.icon className="h-4 w-4" />{n.label}{!!n.badge && <span className="rounded-full bg-gold-500 px-1.5 text-[10px] text-maroon-950">{n.badge}</span>}
              </NavLink>
            ))}
          </nav>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
