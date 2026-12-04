import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Check, Expand, Shrink, WifiOff } from 'lucide-react'
import { LogoMark, Wordmark } from '../components/Logo'
import { FittedMoney } from '../components/FittedMoney'
import { burialRange, fmtTime, METHOD_SHORT } from '../lib/format'
import { errMsg, photoUrl, supabase } from '../lib/supabase'

interface Board {
  memorial: { id: string; deceased_name: string; title_line: string; age: number | null; burial_start: string; burial_end: string; location: string | null; photo_path: string | null; currency: string; status: string }
  totals: { total: number; count: number; cash: number; momo: number; bank: number; today: number; announced: number; pending: number }
  ranked: {
    id: string
    receipt_no: number
    donor_name: string
    donor_category: string
    affiliation: string | null
    amount: number
    method: string
    note: string | null
    created_at: string
    recipient: string
    announced_at: string | null
  }[]
  server_time: string
}

export default function AnnouncerDisplay() {
  const { token } = useParams()
  const [board, setBoard] = useState<Board | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'offline'>('loading')
  const [clock, setClock] = useState(new Date())
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const [fs, setFs] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const seen = useRef<Set<string> | null>(null)
  const flashTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    let stop = false
    const load = async () => {
      const { data, error } = await supabase.rpc('get_announcer_board', { p_token: token })
      if (stop) return
      if (error) return setState((s) => (s === 'loading' ? 'offline' : s === 'ok' ? 'ok' : 'offline'))
      if (!data) return setState('missing')
      const b = data as Board
      const ids = new Set(b.ranked.map((r) => r.id))
      if (seen.current) {
        const n = new Set([...ids].filter((x) => !seen.current!.has(x)))
        if (n.size) {
          setFresh(n)
          window.clearTimeout(flashTimer.current)
          flashTimer.current = window.setTimeout(() => setFresh(new Set()), 5000)
        }
      }
      seen.current = ids
      setBoard(b)
      setState('ok')
    }
    load()
    const t = setInterval(load, 5000)
    const c = setInterval(() => setClock(new Date()), 1000)
    return () => {
      stop = true
      clearInterval(t)
      clearInterval(c)
      window.clearTimeout(flashTimer.current)
    }
  }, [token])

  useEffect(() => {
    const h = () => setFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])

  async function toggle(d: Board['ranked'][number], announce: boolean) {
    const { error } = await supabase.rpc('announce_donation', { p_token: token, p_donation: d.id, p_announce: announce })
    if (error) {
      setToast(errMsg(error))
      window.setTimeout(() => setToast(null), 2500)
      return
    }
    setBoard((b) =>
      b
        ? { ...b, ranked: b.ranked.map((r) => (r.id === d.id ? { ...r, announced_at: announce ? new Date().toISOString() : null } : r)) }
        : b,
    )
    setToast(announce ? 'Marked as announced.' : 'Moved back to pending.')
    window.setTimeout(() => setToast(null), 1800)
  }

  const announced = useMemo(() => board?.ranked.filter((r) => r.announced_at) ?? [], [board])
  const pending = useMemo(() => board?.ranked.filter((r) => !r.announced_at) ?? [], [board])

  if (state === 'missing')
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-maroon-950 px-6 text-center text-white">
        <LogoMark size={56} tone="light" />
        <h1 className="mt-6 font-display text-2xl font-bold">Display link not available</h1>
        <p className="mt-2 max-w-md text-white/60">This link may have been replaced, or the memorial is not active. Ask the family head for the current announcer display link.</p>
      </div>
    )
  if (!board)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-maroon-950 text-white/70">
        <LogoMark size={56} tone="light" animated />
        {state === 'offline' ? 'Unable to connect. Retrying...' : 'Connecting to the announcer board...'}
      </div>
    )

  const m = board.memorial
  const c = m.currency
  const t = board.totals
  const img = photoUrl(m.photo_path)
  const next = pending[0]

  return (
    <div className="relative min-h-screen overflow-hidden bg-maroon-950 text-white">
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 20% 0%, rgba(143,29,38,0.55), rgba(35,5,7,0) 70%), radial-gradient(50% 50% at 100% 100%, rgba(201,162,74,0.12), rgba(35,5,7,0) 70%)' }} />
      <div className="relative mx-auto flex min-h-screen max-w-[1800px] flex-col px-5 py-5 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
        {/* header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <LogoMark size={34} tone="light" />
            <div className="min-w-0">
              <Wordmark tone="light" className="hidden text-lg sm:block" />
              <p className="truncate text-sm font-semibold text-gold-300/90 sm:hidden">Announcer board</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-sm sm:gap-4">
            {state === 'offline' && <span className="flex items-center gap-1.5 text-amber-300"><WifiOff className="h-4 w-4" />Reconnecting</span>}
            <span className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-semibold">
              <span className="tt-live-dot inline-block h-2 w-2 rounded-full bg-green-400" /> LIVE
            </span>
            <span className="font-display text-base font-semibold tabular-nums sm:text-xl">{clock.toLocaleTimeString('en-GB', { timeZone: 'Africa/Accra', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())} className="cursor-pointer rounded-lg p-2 text-white/70 hover:bg-white/10" aria-label="Toggle full screen">
              {fs ? <Shrink className="h-5 w-5" /> : <Expand className="h-5 w-5" />}
            </button>
          </div>
        </header>

        <div className="mt-6 grid flex-1 gap-6 sm:mt-8 sm:gap-8 xl:grid-cols-[1.1fr_1.4fr]">
          {/* left column */}
          <div className="flex min-w-0 flex-col gap-6 sm:gap-8">
            {/* hero */}
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:gap-6 sm:text-left">
              {img && (
                <div className="shrink-0 rounded-2xl bg-gradient-to-br from-gold-300 via-gold-600 to-gold-300 p-1 shadow-2xl">
                  <img src={img} alt="" className="h-28 w-24 rounded-xl object-cover object-top sm:h-32 sm:w-26 lg:h-40 lg:w-32" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium tracking-wide text-gold-300/90 lg:text-base">{m.title_line}</p>
                <h1 className="mt-1 font-serif text-3xl leading-tight break-words sm:text-4xl lg:text-5xl">{m.deceased_name}</h1>
                <p className="mt-2 text-sm text-white/60 sm:text-base lg:text-lg">{m.age != null ? `Aged ${m.age} · ` : ''}{burialRange(m)}{m.location ? ` · ${m.location}` : ''}</p>
              </div>
            </div>

            {/* totals */}
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur sm:p-6">
              <p className="text-xs font-semibold tracking-[0.18em] text-gold-300 uppercase sm:text-sm">Total contributions received</p>
              <p className="mt-2 font-display leading-none font-extrabold tracking-tight sm:mt-3"><FittedMoney value={t.total} currency={c} maxPx={52} className="text-[clamp(1.9rem,8vw,3.25rem)]" /></p>
              <div className="mt-5 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-2 sm:gap-4">
                <div className="flex items-baseline justify-between gap-4 sm:block">
                  <p className="text-xs tracking-wider text-white/50 uppercase">Today</p>
                  <p className="font-display text-lg font-bold whitespace-nowrap tabular-nums sm:mt-1 sm:text-xl"><FittedMoney value={t.today} currency={c} maxPx={22} /></p>
                </div>
                <div className="flex items-baseline justify-between gap-4 sm:block">
                  <p className="text-xs tracking-wider text-white/50 uppercase">Donations</p>
                  <p className="font-display text-lg font-bold whitespace-nowrap tabular-nums sm:mt-1 sm:text-xl">{t.count}</p>
                </div>
                <div className="flex items-baseline justify-between gap-4 sm:block">
                  <p className="text-xs tracking-wider text-white/50 uppercase">Announced</p>
                  <p className="font-display text-lg font-bold whitespace-nowrap tabular-nums sm:mt-1 sm:text-xl">{t.announced}</p>
                </div>
                <div className="flex items-baseline justify-between gap-4 sm:block">
                  <p className="text-xs tracking-wider text-white/50 uppercase">To announce</p>
                  <p className="font-display text-lg font-bold whitespace-nowrap tabular-nums sm:mt-1 sm:text-xl">{t.pending}</p>
                </div>
              </div>
            </div>

            {/* next up */}
            {next && (
              <div className="rounded-3xl border border-gold-400/30 bg-gold-400/[0.07] p-5 backdrop-blur sm:p-6">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-gold-300 uppercase">
                  <span className="tt-live-dot inline-block h-2 w-2 rounded-full bg-gold-400" /> Next to announce
                </div>
                <p className="mt-2 truncate font-serif text-xl font-bold sm:text-2xl">{next.donor_name}</p>
                <p className="mt-1 font-display text-3xl font-extrabold text-gold-300 sm:text-4xl"><FittedMoney value={next.amount} currency={c} maxPx={40} /></p>
                <p className="mt-1 text-sm text-white/50">{[next.affiliation, `To ${next.recipient}`, METHOD_SHORT[next.method]].filter(Boolean).join(' · ')}</p>
              </div>
            )}
          </div>

          {/* ranked feed */}
          <div className="flex min-w-0 flex-col rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-white/10 px-5 py-4 sm:px-6">
              <h2 className="font-display text-lg font-bold">Donations by amount</h2>
              <span className="text-sm text-white/50">Check each donation once announced</span>
            </div>

            {board.ranked.length === 0 ? (
              <p className="px-6 py-16 text-center text-white/50">Contributions will appear here, largest first, as they are received.</p>
            ) : (
              <ul className="flex-1 divide-y divide-white/5 overflow-y-auto">
                {pending.map((r, i) => (
                  <li key={r.id} className={`flex flex-wrap items-start gap-3 px-5 py-4 transition-colors sm:gap-4 sm:px-6 duration-1000 ${fresh.has(r.id) ? 'tt-fade-up bg-gold-500/15' : ''} ${i === 0 ? 'bg-gold-400/[0.06]' : ''}`}>
                    <div className="flex w-11 shrink-0 items-center justify-center rounded-full bg-gold-500/15 font-display text-sm font-bold text-gold-300 tabular-nums">{i + 1}</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-semibold sm:text-lg">{r.donor_name}</p>
                      <p className="truncate text-sm text-white/50">{[r.affiliation, `To ${r.recipient}`, METHOD_SHORT[r.method]].filter(Boolean).join(' · ')}</p>
                      {r.note && <p className="mt-1.5 rounded-lg bg-white/[0.06] px-3 py-1.5 text-sm italic text-white/80">“{r.note}”</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display text-base font-bold whitespace-nowrap text-gold-300 tabular-nums sm:text-xl"><FittedMoney value={r.amount} currency={c} maxPx={22} /></p>
                      <p className="text-xs text-white/40">{fmtTime(r.created_at)}</p>
                    </div>
                    <button
                      onClick={() => toggle(r, true)}
                      className="flex shrink-0 items-center gap-1.5 self-center rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5 text-xs font-bold text-white/80 transition hover:border-green-400/50 hover:bg-green-500/15 hover:text-green-300"
                      aria-label={`Mark donation from ${r.donor_name} as announced`}
                    >
                      <Check className="h-3.5 w-3.5" /> Announce
                    </button>
                  </li>
                ))}
                {announced.length > 0 && (
                  <>
                    <li className="px-5 py-2 text-xs font-semibold tracking-wider text-white/40 uppercase sm:px-6">Announced · {announced.length}</li>
                    {announced.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3 opacity-55 transition-opacity duration-1000 sm:gap-4 sm:px-6">
                        <div className="flex w-11 shrink-0 items-center justify-center">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-500/20 text-green-300">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{r.donor_name}</p>
                          <p className="truncate text-xs text-white/40">{[r.affiliation, `To ${r.recipient}`].filter(Boolean).join(' · ')}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-display text-sm font-bold text-white/60 tabular-nums"><FittedMoney value={r.amount} currency={c} maxPx={18} /></p>
                        </div>
                        <button
                          onClick={() => toggle(r, false)}
                          className="flex shrink-0 items-center gap-1.5 self-center rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-white/45 transition hover:border-white/40 hover:text-white/70"
                          aria-label={`Move donation from ${r.donor_name} back to pending`}
                        >
                          Undo
                        </button>
                      </li>
                    ))}
                  </>
                )}
              </ul>
            )}
          </div>
        </div>

        <footer className="mt-8 text-center text-xs text-white/35">Every contribution. Accounted for. · Updates every few seconds</footer>
      </div>

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-white/15 px-5 py-2.5 text-sm font-semibold text-white shadow-xl backdrop-blur">
          {toast}
        </div>
      )}
    </div>
  )
}
