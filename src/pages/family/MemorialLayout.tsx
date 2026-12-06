import { NavLink, Outlet, useOutletContext, useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  ClipboardList,
  FileBarChart2,
  HandCoins,
  LayoutDashboard,
  Megaphone,
  MonitorPlay,
  Radio,
  ReceiptText,
  Settings as SettingsIcon,
  Store,
  UsersRound,
} from 'lucide-react'
import { AccountMenu } from '../../components/AppHeader'
import { LogoMark } from '../../components/Logo'
import { TourProvider } from '../../components/Tour'
import { Alert, Button, LiveDot, PageLoader, StatusBadge, cx } from '../../components/ui'
import { useMemorialData, type MemorialData } from '../../lib/useMemorial'
import { burialRange } from '../../lib/format'
import { photoUrl } from '../../lib/supabase'

const nav = [
  { to: '', label: 'Live overview', icon: LayoutDashboard, end: true, tour: 'nav-overview' },
  { to: 'boothboard', label: 'Booth board', icon: Radio, tour: 'nav-boothboard' },
  { to: 'donations', label: 'Donations', icon: ReceiptText, tour: 'nav-donations' },
  { to: 'disbursements', label: 'Disbursements', icon: HandCoins, tour: 'nav-disbursements' },
  { to: 'team', label: 'Team and recipients', icon: UsersRound, tour: 'nav-team' },
  { to: 'reports', label: 'Reports and exports', icon: FileBarChart2, tour: 'nav-reports' },
  { to: 'activity', label: 'Activity log', icon: ClipboardList, tour: 'nav-activity' },
  { to: 'settings', label: 'Memorial settings', icon: SettingsIcon, tour: 'nav-settings' },
]

// eslint-disable-next-line react-refresh/only-export-components
export function useMemorialCtx() {
  return useOutletContext<MemorialData>()
}

export default function MemorialLayout() {
  const { id } = useParams()
  const data = useMemorialData(id)
  const { memorial, loading, error, live, activeSession } = data

  if (loading) return <PageLoader label="Loading memorial" />
  if (error || !memorial)
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <Alert tone="error" title="Unable to open memorial">{error || 'Not found'}</Alert>
        <Link to="/app" className="mt-4 inline-block text-sm font-semibold text-maroon-800">Back to memorials</Link>
      </div>
    )

  const approved = memorial.status === 'approved'
  const img = photoUrl(memorial.photo_path)

  return (
    <TourProvider>
    <div className="min-h-screen bg-ivory lg:grid lg:grid-cols-[272px_1fr]">
      {/* sidebar */}
      <aside className="tt-no-print hidden border-r border-stone-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="flex h-16 items-center gap-2.5 border-b border-stone-100 px-5">
          <Link to="/app" className="flex items-center gap-2.5">
            <LogoMark size={28} />
            <span className="font-display text-[1.05rem] font-bold text-maroon-900">Tribute<span className="text-gold-600">Track</span></span>
          </Link>
        </div>
        <div className="border-b border-stone-100 p-5">
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-stone-100 ring-2 ring-gold-400/60">
              {img && <img src={img} alt="" className="h-full w-full object-cover object-top" />}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-stone-500">The Late</p>
              <p className="truncate font-serif text-[17px] leading-tight text-maroon-900">{memorial.deceased_name}</p>
              <div className="mt-1"><StatusBadge status={memorial.status} /></div>
            </div>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              data-tour={n.tour}
              className={({ isActive }) =>
                cx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition', isActive ? 'bg-maroon-50 text-maroon-800' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900')
              }
            >
              <n.icon className="h-4.5 w-4.5" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-2 border-t border-stone-100 p-4">
            <Link to={approved ? `/booth/${memorial.id}` : '#'} onClick={(e) => !approved && e.preventDefault()} data-tour="open-booth">
            <Button className="w-full" size="lg" disabled={!approved} icon={<Store className="h-4.5 w-4.5" />}>Open donation booth</Button>
          </Link>
          <Link to="/app" className="flex items-center justify-center gap-1.5 pt-1 text-xs font-medium text-stone-500 hover:text-maroon-800">
            <ArrowLeft className="h-3.5 w-3.5" /> All memorials
          </Link>
        </div>
      </aside>

      <div className="min-w-0">
        {/* top bar */}
        <header className="tt-no-print sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Link to="/app" className="lg:hidden"><LogoMark size={28} /></Link>
              <div className="min-w-0">
                <p className="truncate font-serif text-[17px] text-maroon-900 lg:hidden">{memorial.deceased_name}</p>
                <p className="hidden text-sm text-stone-500 lg:block">{burialRange(memorial)}{memorial.location ? ` \u00B7 ${memorial.location}` : ''}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              {approved && (
                <span className={cx('hidden items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold sm:inline-flex', activeSession ? 'bg-green-50 text-green-800' : 'bg-stone-100 text-stone-600')}>
                  {activeSession ? <><LiveDot className="h-2 w-2" /> Booth active: {activeSession.rep_name}</> : 'Booth idle'}
                </span>
              )}
              <span title={live ? 'Live updates connected' : 'Reconnecting'} className={cx('hidden h-2 w-2 rounded-full md:inline-block', live ? 'bg-green-500' : 'bg-amber-400')} />
              {approved && (
                <a href={`/announce/${memorial.display_token}`} target="_blank" rel="noreferrer" className="hidden sm:block">
                  <Button variant="secondary" size="sm" icon={<Megaphone className="h-4 w-4" />}>Announcer</Button>
                </a>
              )}
              {approved && (
                <a href={`/live/${memorial.display_token}`} target="_blank" rel="noreferrer" className="hidden sm:block">
                  <Button variant="secondary" size="sm" icon={<MonitorPlay className="h-4 w-4" />}>Live display</Button>
                </a>
              )}
              <AccountMenu />
            </div>
          </div>
          {/* mobile nav */}
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} data-tour={n.tour} className={({ isActive }) => cx('flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold', isActive ? 'bg-maroon-800 text-white' : 'text-stone-600 hover:bg-stone-100')}>
                <n.icon className="h-4 w-4" />
                {n.label.replace(' and recipients', '').replace(' and exports', '').replace('Memorial ', '')}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:py-8">
          {memorial.status === 'pending' && (
            <Alert tone="warn" className="mb-6" title="Awaiting administrator approval">
              Your memorial has been submitted. While you wait, add your booth representatives and recipients under Team and recipients. The donation booth unlocks once the memorial is approved.
            </Alert>
          )}
          {(memorial.status === 'rejected' || memorial.status === 'suspended') && (
            <Alert tone="error" className="mb-6" title={memorial.status === 'rejected' ? 'Memorial not approved' : 'Memorial suspended'}>
              {memorial.review_note || 'Please contact the TributeTrack administrator for assistance.'}
            </Alert>
          )}
          {memorial.status === 'closed' && (
            <Alert tone="info" className="mb-6" title="Collections closed">
              This memorial is closed for new donations. Records, reports and exports remain available.
            </Alert>
          )}
          <Outlet context={data} />
        </main>

        {approved && (
          <div className="tt-no-print fixed right-4 bottom-4 z-30 lg:hidden">
            <Link to={`/booth/${memorial.id}`}>
              <Button size="lg" className="rounded-full shadow-xl" icon={<Store className="h-5 w-5" />}>Booth</Button>
            </Link>
          </div>
        )}
      </div>
    </div>
    </TourProvider>
  )
}
