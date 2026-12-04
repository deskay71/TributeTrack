import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Expand, Shrink, WifiOff } from 'lucide-react'
import { LogoMark, Wordmark } from '../components/Logo'
import { FittedMoney } from '../components/FittedMoney'
import { burialRange, fmtTime, METHOD_SHORT, money } from '../lib/format'
import { useFitText } from '../lib/useFit'
import { photoUrl, supabase } from '../lib/supabase'

interface Board {
  memorial: { id: string; deceased_name: string; title_line: string; age: number | null; burial_start: string; burial_end: string; location: string | null; photo_path: string | null; currency: string; status: string }
  totals: { total: number; count: number; cash: number; momo: number; bank: number; today: number }
  disbursed: number
  by_recipient: { label: string; total: number; count: number }[]
  recent: { receipt_no: number; donor_name: string; affiliation: string | null; amount: number; method: string; created_at: string; recipient: string }[]
  active_session: { rep_name: string; started_at: string } | null
  server_time: string
}

function useAnimatedNumber(target: number) {
  const [v, setV] = useState(target)
  const from = useRef(target)
  useEffect(() => {
    const start = performance.now()
    const a = from.current
    const dur = 1200
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / dur)
      const e = 1 - Math.pow(1 - p, 3)
      setV(a + (target - a) * e)
      if (p < 1) raf = requestAnimationFrame(step)
      else from.current = target
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return v
}

export default function LiveDisplay() {
  const { token } = useParams()
  const [board, setBoard] = useState<Board | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'offline'>('loading')
  const [clock, setClock] = useState(new Date())
  const [fresh, setFresh] = useState<Set<number>>(new Set())
  const [fs, setFs] = useState(false)
  const seen = useRef<Set<number> | null>(null)

  useEffect(() => {
    let stop = false
    const load = async () => {
      const { data, error } = await supabase.rpc('get_live_board', { p_token: token })
      if (stop) return
      if (error) return setState((s) => (s === 'loading' ? 'offline' : s === 'ok' ? 'ok' : 'offline'))
      if (!data) return setState('missing')
      const b = data as Board
      const ids = new Set(b.recent.map((r) => r.receipt_no))
      if (seen.current) {
        const n = new Set([...ids].filter((x) => !seen.current!.has(x)))
        if (n.size) {
          setFresh(n)
          setTimeout(() => setFresh(new Set()), 5000)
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
    }
  }, [token])

  useEffect(() => {
    const h = () => setFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])

  const total = useAnimatedNumber(board?.totals.total || 0)
  const totalText = money(total, board?.memorial?.currency || 'GHS')
  const { ref: totalRef, fontSize: totalSize } = useFitText<HTMLParagraphElement>(totalText, 64, 22)

  if (state === 'missing')
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-maroon-950 px-6 text-center text-white">
        <LogoMark size={56} tone="light" />
        <h1 className="mt-6 font-display text-2xl font-bold">Display link not available</h1>
        <p className="mt-2 max-w-md text-white/60">This link may have been replaced, or the memorial is not active. Ask the family head for the current live display link.</p>
      </div>
    )
  if (!board)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-maroon-950 text-white/70">
        <LogoMark size={56} tone="light" animated />
        {state === 'offline' ? 'Unable to connect. Retrying...' : 'Connecting to live collections...'}
      </div>
    )

  const m = board.memorial
  const c = m.currency
  const t = board.totals
  const img = photoUrl(m.photo_path)
  const methods = [
    { k: 'cash', label: 'Cash', v: t.cash, color: 'bg-white' },
    { k: 'momo', label: 'Mobile Money', v: t.momo, color: 'bg-gold-400' },
    { k: 'bank', label: 'Bank', v: t.bank, color: 'bg-sky-400' },
  ]

  return (
    <div className="relative min-h-screen overflow-hidden bg-maroon-950 text-white">
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 20% 0%, rgba(143,29,38,0.55), rgba(35,5,7,0) 70%), radial-gradient(50% 50% at 100% 100%, rgba(201,162,74,0.12), rgba(35,5,7,0) 70%)' }} />
      <div className="relative mx-auto flex min-h-screen max-w-[1800px] flex-col px-5 py-5 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
        {/* header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <LogoMark size={34} tone="light" />
            <Wordmark tone="light" className="hidden text-lg sm:block" />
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

        <div className="mt-6 grid flex-1 gap-6 sm:mt-8 sm:gap-8 xl:grid-cols-[1.35fr_1fr]">
          <div className="flex min-w-0 flex-col gap-6 sm:gap-8">
            {/* hero */}
            <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:gap-6 sm:text-left">
              {img && (
                <div className="shrink-0 rounded-2xl bg-gradient-to-br from-gold-300 via-gold-600 to-gold-300 p-1 shadow-2xl">
                  <img src={img} alt="" className="h-32 w-26 rounded-xl object-cover object-top sm:h-36 sm:w-28 lg:h-44 lg:w-36" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium tracking-wide text-gold-300/90 lg:text-base">{m.title_line}</p>
                <h1 className="mt-1 font-serif text-3xl leading-tight break-words sm:text-4xl lg:text-6xl">{m.deceased_name}</h1>
                <p className="mt-2 text-sm text-white/60 sm:text-base lg:text-lg">{m.age != null ? `Aged ${m.age} \u00B7 ` : ''}{burialRange(m)}{m.location ? ` \u00B7 ${m.location}` : ''}</p>
              </div>
            </div>

            {/* total */}
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur sm:p-8 lg:p-10">
              <p className="text-xs font-semibold tracking-[0.18em] text-gold-300 uppercase sm:text-sm">Total contributions received</p>
              <p ref={totalRef} className="mt-3 font-display leading-none font-extrabold tracking-tight tabular-nums whitespace-nowrap" style={{ fontSize: totalSize }}>{totalText}</p>
              <div className="mt-6 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-3 sm:gap-6 sm:pt-6">
                <div className="flex items-baseline justify-between gap-4 sm:block"><p className="text-xs tracking-wider text-white/50 uppercase">Today</p><p className="font-display font-bold sm:mt-1 sm:text-2xl lg:text-3xl"><FittedMoney value={t.today} currency={c} maxPx={28} className="text-xl" /></p></div>
                <div className="flex items-baseline justify-between gap-4 sm:block"><p className="text-xs tracking-wider text-white/50 uppercase">Donations</p><p className="font-display text-xl font-bold whitespace-nowrap tabular-nums sm:mt-1 sm:text-2xl lg:text-3xl">{t.count}</p></div>
                <div className="flex items-baseline justify-between gap-4 sm:block"><p className="text-xs tracking-wider text-white/50 uppercase">Disbursed</p><p className="font-display font-bold sm:mt-1 sm:text-2xl lg:text-3xl"><FittedMoney value={board.disbursed} currency={c} maxPx={28} className="text-xl" /></p></div>
              </div>
              <div className="mt-8">
                <div className="flex h-3 overflow-hidden rounded-full bg-white/10">
                  {methods.map((x) => <div key={x.k} className={`${x.color} transition-all duration-1000`} style={{ width: `${t.total ? (x.v / t.total) * 100 : 0}%` }} />)}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
                  {methods.map((x) => (
                    <span key={x.k} className="flex items-center gap-2 text-sm text-white/75"><span className={`h-2.5 w-2.5 rounded-full ${x.color}`} />{x.label} <b className="text-white"><FittedMoney value={x.v} currency={c} maxPx={16} /></b></span>
                  ))}
                </div>
              </div>
            </div>

            {board.by_recipient.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {board.by_recipient.slice(0, 6).map((r) => (
                  <div key={r.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="truncate text-sm text-white/60">{r.label}</p>
                    <p className="mt-1 font-display font-bold"><FittedMoney value={r.total} currency={c} maxPx={28} className="text-xl" /></p>
                    <p className="text-xs text-white/40">{r.count} donations</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* feed */}
          <div className="flex flex-col rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-white/10 px-5 py-4 sm:px-6">
              <h2 className="font-display text-lg font-bold">Latest contributions</h2>
              <span className="text-sm text-white/50">{board.active_session ? `Recording: ${board.active_session.rep_name}` : 'Booth idle'}</span>
            </div>
            {board.recent.length === 0 ? (
              <p className="px-6 py-16 text-center text-white/50">Contributions will appear here as they are received.</p>
            ) : (
              <ul className="flex-1 divide-y divide-white/5 overflow-hidden">
                {board.recent.map((r) => (
                  <li key={r.receipt_no} className={`flex items-center gap-3 px-5 py-4 transition-colors sm:gap-4 sm:px-6 duration-1000 ${fresh.has(r.receipt_no) ? 'tt-fade-up bg-gold-500/15' : ''}`}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-semibold sm:text-lg">{r.donor_name}</p>
                      <p className="truncate text-sm text-white/50">{[r.affiliation, `To ${r.recipient}`, METHOD_SHORT[r.method]].filter(Boolean).join(' \u00B7 ')}</p>
                    </div>
                    <div className="min-w-0 shrink-0 text-right">
                      <p className="font-display text-base font-bold text-gold-300 sm:text-xl"><FittedMoney value={r.amount} currency={c} maxPx={20} className="text-base" /></p>
                      <p className="text-xs text-white/40">{fmtTime(r.created_at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <footer className="mt-8 text-center text-xs text-white/35">Every contribution. Accounted for. &middot; Updates every few seconds</footer>
      </div>
    </div>
  )
}
