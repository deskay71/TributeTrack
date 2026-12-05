import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Radio, WifiOff } from 'lucide-react'
import { LogoMark, Wordmark } from '../../components/Logo'
import { AmountToggle } from '../../components/AmountToggle'
import { FittedMoney } from '../../components/FittedMoney'
import { MethodBadge } from '../../components/ui'
import { burialRange, fmtTime, receiptNo, recipientLabel, todayKey } from '../../lib/format'
import { photoUrl } from '../../lib/supabase'
import { useMemorialCtx } from './MemorialLayout'
import { useAmountHidden } from '../../lib/useAmountHidden'
import type { Donation } from '../../lib/types'

/** Live oversight board for the donation booth: every donation recorded
 *  today across all recorders, with method totals, per-recorder stats and
 *  voided entries. Updates live as recorders record. */
export default function BoothBoard() {
  // Consume the layout's shared memorial data (single realtime subscription).
  // Calling useMemorialData(id) here would open a second subscription to the
  // same channel and throw "cannot add postgres_changes callbacks ... after subscribe()".
  const { memorial, donations, sessions, live, loading, error } = useMemorialCtx()
  const { hidden } = useAmountHidden()
  const [clock, setClock] = useState(new Date())

  useEffect(() => {
    const c = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(c)
  }, [])

  const today = todayKey()
  const board = useMemo(() => donations.filter((d) => (d.created_at || '').slice(0, 10) === today), [donations, today])
  const heroPhoto = useMemo(() => photoUrl(memorial?.photo_path ?? null), [memorial?.photo_path])
  const valid = board.filter((d) => d.status === 'valid')
  const sum = (arr: { amount: number }[]) => arr.reduce((a, b) => a + Number(b.amount), 0)
  const total = sum(valid)
  const byMethod = [
    { key: 'cash', label: 'Cash', value: sum(valid.filter((d) => d.method === 'cash')) },
    { key: 'momo', label: 'MoMo', value: sum(valid.filter((d) => d.method === 'momo')) },
    { key: 'bank', label: 'Bank', value: sum(valid.filter((d) => d.method === 'bank')) },
  ]
  const recorderStats = useMemo(() => {
    const map = new Map<string, { count: number; total: number; voids: number }>()
    for (const d of board) {
      const key = d.rep_name || 'Booth'
      const e = map.get(key) ?? { count: 0, total: 0, voids: 0 }
      e.count += 1
      if (d.status === 'valid') e.total += Number(d.amount)
      else e.voids += 1
      map.set(key, e)
    }
    return [...map.entries()].map(([name, s]) => ({ name, ...s }))
  }, [board])
  const activeRecorders = sessions.filter((s) => !s.ended_at && Date.now() - new Date(s.last_seen_at).getTime() < 10 * 60 * 1000)

  if (loading) return <div className="flex min-h-screen items-center justify-center bg-maroon-950 text-white/70"><LogoMark size={56} tone="light" animated /></div>
  if (error || !memorial)
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-maroon-800">{error || 'Memorial not found'}</p>
        <Link to="/app" className="mt-4 inline-block text-sm font-semibold text-maroon-800 underline">Back to memorials</Link>
      </div>
    )

  const m = memorial
  const c = m.currency

  return (
    <div className="relative min-h-screen overflow-hidden bg-maroon-950 text-white">
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 20% 0%, rgba(143,29,38,0.55), rgba(35,5,7,0) 70%), radial-gradient(50% 50% at 100% 100%, rgba(201,162,74,0.12), rgba(35,5,7,0) 70%)' }} />
      <div className="relative mx-auto flex min-h-screen max-w-[1800px] flex-col px-5 py-5 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <LogoMark size={34} tone="light" />
            <Wordmark tone="light" className="hidden text-lg sm:block" />
          </div>
          <div className="flex shrink-0 items-center gap-2 text-sm sm:gap-4">
            {!live && <span className="flex items-center gap-1.5 text-amber-300"><WifiOff className="h-4 w-4" />Reconnecting</span>}
            <span className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-semibold">
              <Radio className="h-3.5 w-3.5 text-gold-300" /> BOOTH BOARD
            </span>
            <AmountToggle />
            <span className="font-display text-base font-semibold tabular-nums sm:text-xl">{clock.toLocaleTimeString('en-GB', { timeZone: 'Africa/Accra', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            <Link to={`/app/m/${m.id}`} className="cursor-pointer rounded-lg p-2 text-white/70 hover:bg-white/10" aria-label="Back to memorial">
              ← Dashboard
            </Link>
          </div>
        </header>

        {/* hero */}
        <div className="mt-6 flex items-center gap-4 sm:mt-8">
          {(heroPhoto ?? null) && (
            <div className="shrink-0 rounded-2xl bg-gradient-to-br from-gold-300 via-gold-600 to-gold-300 p-1 shadow-2xl">
              <img src={heroPhoto ?? undefined} alt="" className="h-20 w-16 rounded-xl object-cover object-top sm:h-24 sm:w-20" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium tracking-wide text-gold-300/90">{m.title_line}</p>
            <h1 className="mt-1 font-serif text-3xl leading-tight break-words sm:text-4xl">{m.deceased_name}</h1>
            <p className="mt-1 text-sm text-white/60 sm:text-base">{m.age != null ? `Aged ${m.age} · ` : ''}{burialRange(m)}{m.location ? ` · ${m.location}` : ''}</p>
          </div>
        </div>

        <div className="mt-6 grid flex-1 gap-6 sm:mt-8 xl:grid-cols-[1fr_2fr]">
          {/* left column */}
          <div className="flex min-w-0 flex-col gap-6 sm:gap-8">
            {/* totals */}
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur sm:p-6">
              <p className="text-xs font-semibold tracking-[0.18em] text-gold-300 uppercase sm:text-sm">Collected today</p>
              <p className="mt-2 min-w-0 font-display leading-none font-extrabold tracking-tight text-gold-300 sm:mt-3"><FittedMoney value={total} currency={c} maxPx={52} hidden={hidden} /></p>
              <div className="mt-5 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-2 sm:gap-4">
                <div>
                  <p className="text-xs tracking-wider text-white/50 uppercase">Entries</p>
                  <p className="mt-1 font-display text-lg font-bold tabular-nums">{valid.length}</p>
                </div>
                <div>
                  <p className="text-xs tracking-wider text-white/50 uppercase">Voided</p>
                  <p className="mt-1 font-display text-lg font-bold tabular-nums">{board.length - valid.length}</p>
                </div>
                <div>
                  <p className="text-xs tracking-wider text-white/50 uppercase">Recorders on duty</p>
                  <p className="mt-1 font-display text-lg font-bold tabular-nums">{activeRecorders.length}</p>
                </div>
                <div>
                  <p className="text-xs tracking-wider text-white/50 uppercase">Receipts printed</p>
                  <p className="mt-1 font-display text-lg font-bold tabular-nums">{board.reduce((a, b) => a + Number(b.print_count || 0), 0)}</p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 border-t border-white/10 pt-5">
                {byMethod.map((hm) => (
                  <div key={hm.key} className="flex items-center justify-between gap-4">
                    <span className="shrink-0 text-sm font-medium text-white/70">{hm.label}</span>
                    <span className="min-w-0 max-w-[60%] font-display text-lg font-bold text-gold-300"><FittedMoney value={hm.value} currency={c} maxPx={22} hidden={hidden} /></span>
                  </div>
                ))}
              </div>
            </div>

            {/* recorders */}
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur sm:p-6">
              <h2 className="font-display text-base font-bold">Recorders today</h2>
              {recorderStats.length === 0 ? (
                <p className="mt-3 text-sm text-white/50">No donations recorded at the booth today yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-white/10">
                  {recorderStats.map((s) => (
                    <li key={s.name} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="truncate text-sm font-semibold">{s.name}</span>
                      <span className="flex min-w-0 max-w-[55%] items-center gap-1.5 text-xs text-white/50">
                        <span className="shrink-0">{s.count} entries</span>
                        <FittedMoney value={s.total} currency={c} maxPx={16} minPx={8} className="min-w-0" hidden={hidden} />
                        {s.voids > 0 && <span className="shrink-0">· {s.voids} voided</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* live feed */}
          <div className="flex min-w-0 flex-col rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-white/10 px-5 py-4 sm:px-6">
              <h2 className="font-display text-lg font-bold">Today's booth feed</h2>
              <span className="text-sm text-white/50">Live · {today}</span>
            </div>
            {board.length === 0 ? (
              <p className="px-6 py-16 text-center text-white/50">Donations recorded at the booth will appear here, live, as the recorders enter them.</p>
            ) : (
              <ul className="flex-1 divide-y divide-white/5 overflow-y-auto">
                {board.map((d: Donation) => (
                  <li key={d.id} className={`flex flex-wrap items-start gap-3 px-5 py-4 sm:gap-4 sm:px-6 ${d.status === 'void' ? 'opacity-55' : ''}`}>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-base font-semibold sm:text-lg ${d.status === 'void' ? 'line-through' : ''}`}>{d.donor_name}</p>
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-white/50">
                        <span>No. {receiptNo(d.receipt_no)}</span> · <MethodBadge method={d.method} />
                        <span className="truncate">To {recipientLabel(d)}</span>
                      </p>
                      <p className="truncate text-xs text-white/40">Recorded by {d.rep_name || 'booth'} · {fmtTime(d.created_at)}{d.status === 'void' ? ` · voided (${d.void_reason || 'reason'})` : ''}</p>
                    </div>
                    <div className="min-w-0 max-w-[45%] text-right">
                      <p className={`font-display text-base font-bold whitespace-nowrap tabular-nums sm:text-xl ${d.status === 'void' ? 'text-white/50' : 'text-gold-300'}`}><FittedMoney value={d.amount} currency={c} maxPx={22} hidden={hidden} /></p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <footer className="mt-8 text-center text-xs text-white/35">Booth board · updates live · TributeTrack</footer>
      </div>
    </div>
  )
}
