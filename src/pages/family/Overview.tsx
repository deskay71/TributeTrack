import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Banknote, CalendarClock, HandCoins, Landmark, Power, ReceiptText, Smartphone, UsersRound, Wallet } from 'lucide-react'
import { useMemorialCtx } from './MemorialLayout'
import { Badge, Button, Card, Empty, LiveDot, MethodBadge, Stat, cx, useToast } from '../../components/ui'
import { summarize } from '../../lib/useMemorial'
import { axisMoney, burialDays, dayKey, fmtDate, fmtTime, money, recipientLabel, relTime, todayKey, CATEGORY_LABEL } from '../../lib/format'
import { errMsg, supabase } from '../../lib/supabase'

export default function Overview() {
  const { memorial, donations, disbursements, activeSession, freshIds, reload } = useMemorialCtx()
  const m = memorial!
  const toast = useToast()
  const s = useMemo(() => summarize(donations, disbursements), [donations, disbursements])
  const [ending, setEnding] = useState(false)

  const today = todayKey()
  const todayTotal = s.valid.filter((d) => dayKey(d.created_at) === today).reduce((a, b) => a + b.amount, 0)
  const days = burialDays(m)

  const series = useMemo(() => {
    const sorted = [...s.valid].sort((a, b) => a.created_at.localeCompare(b.created_at))
    const buckets = new Map<string, number>()
    for (const d of sorted) {
      const dt = new Date(d.created_at)
      const label = `${dayKey(d.created_at)} ${dt.toLocaleTimeString('en-GB', { timeZone: 'Africa/Accra', hour: '2-digit' })}:00`
      buckets.set(label, (buckets.get(label) || 0) + d.amount)
    }
    let run = 0
    return Array.from(buckets.entries()).map(([k, v]) => {
      run += v
      const [day, hour] = k.split(' ')
      return { label: days.length > 1 || day !== today ? `${fmtDate(day, { day: 'numeric', month: 'short' })} ${hour}` : hour, amount: v, cumulative: run }
    })
  }, [s.valid, days.length, today])

  const byRecipient = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>()
    for (const d of s.valid) {
      const k = recipientLabel(d)
      const cur = map.get(k) || { total: 0, count: 0 }
      map.set(k, { total: cur.total + d.amount, count: cur.count + 1 })
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total)
  }, [s.valid])

  const byCategory = useMemo(() => {
    const map = new Map<string, number>()
    for (const d of s.valid) map.set(d.donor_category, (map.get(d.donor_category) || 0) + d.amount)
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [s.valid])

  const perDay = days.map((d) => ({ day: d, total: s.valid.filter((x) => dayKey(x.created_at) === d).reduce((a, b) => a + b.amount, 0) }))

  async function forceEnd() {
    if (!confirm(`End the booth session for ${activeSession?.rep_name}? They will need to sign in again with their PIN.`)) return
    setEnding(true)
    const { error } = await supabase.rpc('force_end_sessions', { p_memorial: m.id })
    setEnding(false)
    if (error) return toast(errMsg(error), 'error')
    toast('Booth session ended.')
    reload()
  }

  const methodRows = [
    { key: 'cash', label: 'Cash', icon: Banknote, color: 'bg-maroon-700', value: s.byMethod.cash },
    { key: 'momo', label: 'Mobile Money', icon: Smartphone, color: 'bg-gold-500', value: s.byMethod.momo },
    { key: 'bank', label: 'Bank', icon: Landmark, color: 'bg-sky-600', value: s.byMethod.bank },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Live overview</h1>
          <p className="mt-1 text-sm text-stone-500">Updates automatically as donations are recorded at the booth.</p>
        </div>
        <Badge tone="green" className="py-1"><LiveDot className="h-2 w-2" /> Live</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat accent label="Total collected" value={money(s.total, m.currency)} sub={`${s.count} donations from ${s.donors} donors`} icon={<Wallet className="h-4.5 w-4.5" />} />
        <Stat label="Collected today" value={money(todayTotal, m.currency)} sub={fmtDate(new Date(), { weekday: 'long', day: 'numeric', month: 'short' })} icon={<CalendarClock className="h-4.5 w-4.5" />} />
        <Stat label="Disbursed" value={money(s.disbursed, m.currency)} sub={`${disbursements.length} payments recorded`} icon={<HandCoins className="h-4.5 w-4.5" />} />
        <Stat label="Balance" value={money(s.balance, m.currency)} sub={`Cash on hand ${money(s.cashOnHand, m.currency)}`} icon={<ReceiptText className="h-4.5 w-4.5" />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Collections over time" subtitle="Cumulative total by hour">
          {series.length === 0 ? (
            <Empty title="No donations yet" body="The chart will come alive as soon as the first donation is recorded." />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ left: 4, right: 8, top: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gCum" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8f1d26" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#8f1d26" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#f0ece6" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#78716c' }} tickLine={false} axisLine={false} minTickGap={20} />
                  <YAxis tick={{ fontSize: 11, fill: '#78716c' }} tickLine={false} axisLine={false} width={44} tickFormatter={(v) => axisMoney(v)} />
                  <Tooltip formatter={(v, n) => [money(Number(v), m.currency), n === 'cumulative' ? 'Running total' : 'This hour']} contentStyle={{ borderRadius: 10, border: '1px solid #e7e5e4', fontSize: 12 }} />
                  <Area type="monotone" dataKey="cumulative" stroke="#75141c" strokeWidth={2.2} fill="url(#gCum)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="Booth status">
            {activeSession ? (
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-green-800"><LiveDot className="h-2 w-2" /> Recording in progress</p>
                  <p className="mt-2 text-[15px] font-semibold text-stone-900">{activeSession.rep_name}</p>
                  <p className="text-[13px] text-stone-500">{activeSession.rep_role === 'supervisor' ? 'Supervisor' : 'Recorder'} &middot; since {fmtTime(activeSession.started_at)}{activeSession.device_label ? ` on ${activeSession.device_label}` : ''}</p>
                  <p className="mt-1 text-xs text-stone-400">Last activity {relTime(activeSession.last_seen_at)}</p>
                </div>
                <Button size="sm" variant="secondary" loading={ending} onClick={forceEnd} icon={<Power className="h-3.5 w-3.5" />}>End</Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-stone-500">No one is recording right now.</p>
                {m.status === 'approved' && (
                  <Link to={`/booth/${m.id}`}><Button size="sm">Open booth</Button></Link>
                )}
              </div>
            )}
          </Card>

          <Card title="By payment method">
            <div className="flex h-2.5 overflow-hidden rounded-full bg-stone-100">
              {methodRows.map((r) => (
                <div key={r.key} className={r.color} style={{ width: `${s.total ? (r.value / s.total) * 100 : 0}%` }} />
              ))}
            </div>
            <ul className="mt-4 space-y-3">
              {methodRows.map((r) => (
                <li key={r.key} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2.5 text-stone-700">
                    <span className={cx('h-2.5 w-2.5 rounded-full', r.color)} /> <r.icon className="h-4 w-4 text-stone-400" /> {r.label}
                  </span>
                  <span className="font-semibold text-stone-900 tabular-nums">
                    {money(r.value, m.currency)} <span className="ml-1 text-xs font-medium text-stone-400">{s.total ? Math.round((r.value / s.total) * 100) : 0}%</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card
          title="Latest donations"
          action={<Link to="donations" className="text-sm font-semibold text-maroon-800 hover:underline">View all</Link>}
          bodyClass="p-0"
        >
          {donations.length === 0 ? (
            <Empty icon={<ReceiptText className="h-6 w-6" />} title="Waiting for the first donation" body="Open the donation booth on the device at the receipt table to begin." />
          ) : (
            <div className="overflow-x-auto">
              <table className="tt-table w-full">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Donor</th>
                    <th>To</th>
                    <th>Method</th>
                    <th className="text-right!">Amount</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {donations.slice(0, 10).map((d) => (
                    <tr key={d.id} className={cx(freshIds.has(d.id) && 'tt-new-row', d.status === 'void' && 'opacity-50')}>
                      <td className="font-mono text-xs text-stone-500">{String(d.receipt_no).padStart(4, '0')}</td>
                      <td className="tt-primary">
                        <p className={cx('font-semibold text-stone-900', d.status === 'void' && 'line-through')}>{d.donor_name}</p>
                        {d.affiliation && <p className="text-xs text-stone-500">{d.affiliation}</p>}
                      </td>
                      <td className="text-stone-600">{recipientLabel(d)}</td>
                      <td><MethodBadge method={d.method} /></td>
                      <td className="text-right font-semibold tabular-nums">{money(d.amount, m.currency)}</td>
                      <td className="whitespace-nowrap text-stone-500">{fmtTime(d.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          {days.length > 1 && (
            <Card title="By funeral day">
              <ul className="space-y-3">
                {perDay.map((p, i) => (
                  <li key={p.day} className="flex items-center justify-between text-sm">
                    <span className="text-stone-700">Day {i + 1} &middot; {fmtDate(p.day, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                    <span className="font-semibold tabular-nums">{money(p.total, m.currency)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="By recipient">
            {byRecipient.length === 0 ? <p className="text-sm text-stone-500">No data yet.</p> : (
              <ul className="space-y-3">
                {byRecipient.slice(0, 8).map(([k, v]) => (
                  <li key={k}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="truncate pr-3 text-stone-700">{k}</span>
                      <span className="font-semibold tabular-nums">{money(v.total, m.currency)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
                      <div className="h-full rounded-full bg-maroon-700" style={{ width: `${(v.total / (byRecipient[0][1].total || 1)) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="By donor type">
            {byCategory.length === 0 ? <p className="text-sm text-stone-500">No data yet.</p> : (
              <ul className="space-y-2.5">
                {byCategory.map(([k, v]) => (
                  <li key={k} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-stone-700"><UsersRound className="h-4 w-4 text-stone-400" />{CATEGORY_LABEL[k] || k}</span>
                    <span className="font-semibold tabular-nums">{money(v, m.currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
