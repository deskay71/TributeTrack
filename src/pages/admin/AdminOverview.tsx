import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, CheckCircle2, Clock3, HandCoins, RefreshCw, ScrollText, UsersRound, Wallet } from 'lucide-react'
import { Alert, Badge, Button, Card, Empty, LiveDot, PageLoader, Stat, StatusBadge } from '../../components/ui'
import { FittedMoney } from '../../components/FittedMoney'
import { axisMoney, burialRange, fmtDate, fmtTime, money, relTime } from '../../lib/format'
import { errMsg, photoUrl, supabase } from '../../lib/supabase'
import { loadAdminMemorials, loadStats, type AdminMemorial, type PlatformStats } from './adminData'

export default function AdminOverview() {
  const [stats, setStats] = useState<PlatformStats | null>(null)
  const [mems, setMems] = useState<AdminMemorial[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [s, m] = await Promise.all([loadStats(), loadAdminMemorials()])
      setStats(s)
      setMems(m)
      setError(null)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 30000)
    const ch = supabase
      .channel('admin-overview')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'donations' }, () => load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'booth_sessions' }, () => load())
      .subscribe()
    return () => {
      clearInterval(t)
      supabase.removeChannel(ch)
    }
  }, [load])

  const daily = useMemo(() => {
    if (!stats) return []
    const map = new Map(stats.daily.map((d) => [d.day, d]))
    const out = []
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toLocaleDateString('en-CA', { timeZone: 'Africa/Accra' })
      out.push({ day: fmtDate(d, { day: 'numeric', month: 'short' }), total: Number(map.get(d)?.total || 0) })
    }
    return out
  }, [stats])

  const top = useMemo(() => {
    if (!stats) return []
    const byId = new Map(mems.map((m) => [m.id, m]))
    return stats.per_memorial
      .filter((p) => byId.has(p.memorial_id))
      .map((p) => ({ ...p, m: byId.get(p.memorial_id)! }))
      .sort((a, b) => Number(b.total || 0) - Number(a.total || 0))
      .slice(0, 6)
  }, [stats, mems])

  if (error) return <Alert tone="error" title="Unable to load analytics">{error}</Alert>
  if (!stats) return <PageLoader label="Loading platform analytics" />

  const t = stats.totals
  const st = stats.memorials_by_status
  const pending = mems.filter((m) => m.status === 'pending')
  const pie = [
    { name: 'Cash', value: Number(t.cash), color: '#75141c' },
    { name: 'Mobile Money', value: Number(t.momo), color: '#c9a24a' },
    { name: 'Bank', value: Number(t.bank), color: '#0284c7' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Platform overview</h1>
          <p className="mt-1 text-sm text-stone-500">Live analytics across all bereaved families on TributeTrack.</p>
        </div>
        <Button variant="secondary" loading={loading} onClick={load} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat accent label="Total processed" value={<FittedMoney value={t.total} maxPx={26} />} sub={`${t.count.toLocaleString()} donations recorded`} icon={<Wallet className="h-4.5 w-4.5" />} />
        <Stat label="Today" value={<FittedMoney value={t.today} maxPx={26} />} sub={`${t.today_count} donations today`} icon={<Activity className="h-4.5 w-4.5" />} />
        <Stat label="Active booths now" value={stats.active_sessions.length} sub={`${st.approved || 0} active memorials`} icon={<LiveDot className="h-2.5 w-2.5" />} />
        <Stat label="Pending approval" value={st.pending || 0} sub={`${stats.users} family accounts, ${stats.signups_30d} new in 30 days`} icon={<Clock3 className="h-4.5 w-4.5" />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Collections, last 30 days">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily} margin={{ left: 4, right: 8, top: 10 }}>
                <CartesianGrid stroke="#f0ece6" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#78716c' }} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis tick={{ fontSize: 11, fill: '#78716c' }} tickLine={false} axisLine={false} width={44} tickFormatter={(v) => axisMoney(v)} />
                <Tooltip formatter={(v) => [money(Number(v)), 'Collected']} contentStyle={{ borderRadius: 10, border: '1px solid #e7e5e4', fontSize: 12 }} cursor={{ fill: 'rgba(143,29,38,0.06)' }} />
                <Bar dataKey="total" fill="#75141c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Payment methods">
          {t.total === 0 ? <Empty title="No donations yet" /> : (
            <div className="flex flex-col items-center">
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pie} dataKey="value" innerRadius={52} outerRadius={80} paddingAngle={2} stroke="none">
                      {pie.map((p) => <Cell key={p.name} fill={p.color} />)}
                    </Pie>
                    <Tooltip formatter={(v) => money(Number(v))} contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 w-full space-y-2">
                {pie.map((p) => (
                  <li key={p.name} className="flex justify-between text-sm">
                    <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />{p.name}</span>
                    <span className="font-semibold tabular-nums">{money(p.value)} <span className="text-xs text-stone-400">{Math.round((p.value / t.total) * 100)}%</span></span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Actively taking donations" subtitle="Booth sessions with activity in the last 10 minutes" bodyClass="p-0">
          {stats.active_sessions.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-stone-500">No booths are active right now.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {stats.active_sessions.map((s) => {
                const p = stats.per_memorial.find((x) => x.memorial_id === s.memorial_id)
                return (
                  <li key={s.memorial_id}>
                    <Link to={`/admin/memorials/${s.memorial_id}`} className="flex items-center gap-3 px-4 py-3.5 sm:gap-4 sm:px-5 hover:bg-stone-50">
                      <LiveDot />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 font-semibold text-stone-900">{s.deceased_name}</p>
                        <p className="text-xs text-stone-500">{s.rep_name} &middot; since {fmtTime(s.started_at)} &middot; last seen {relTime(s.last_seen_at)}</p>
                      </div>
                      <span className="font-semibold"><FittedMoney value={Number(p?.total || 0)} maxPx={16} /></span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card title="Awaiting approval" action={<Link to="/admin/memorials?status=pending" className="text-sm font-semibold text-maroon-800 hover:underline">View all</Link>} bodyClass="p-0">
          {pending.length === 0 ? (
            <p className="flex items-center justify-center gap-2 px-5 py-10 text-sm text-stone-500"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> All caught up.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {pending.slice(0, 6).map((m) => (
                <li key={m.id}>
                  <Link to={`/admin/memorials/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:gap-4 sm:px-5">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-stone-100">{m.photo_path && <img src={photoUrl(m.photo_path)!} alt="" className="h-full w-full object-cover object-top" />}</div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-semibold text-stone-900">{m.deceased_name}</p>
                      <p className="text-xs text-stone-500">@{m.owner?.username} &middot; burial {burialRange(m)}</p>
                    </div>
                    <Badge tone="amber">Review</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Top memorials by collections" bodyClass="p-0">
          {top.length === 0 ? <p className="px-5 py-10 text-center text-sm text-stone-500">No collections yet.</p> : (
            <table className="tt-table w-full">
              <thead><tr><th>Memorial</th><th>Status</th><th>Donations</th><th className="text-right!">Total</th></tr></thead>
              <tbody>
                {top.map((r) => (
                  <tr key={r.memorial_id}>
                    <td><Link to={`/admin/memorials/${r.memorial_id}`} className="font-semibold text-stone-900 hover:text-maroon-800">{r.m.deceased_name}</Link><p className="text-xs text-stone-500">Last donation {relTime(r.last_at)}</p></td>
                    <td><StatusBadge status={r.m.status} /></td>
                    <td className="tabular-nums">{r.count}</td>
                    <td className="text-right font-semibold"><FittedMoney value={Number(r.total || 0)} maxPx={16} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title="Platform health">
          <ul className="space-y-3 text-sm">
            {[
              [ScrollText, 'Memorials (all)', mems.length],
              [CheckCircle2, 'Approved / active', st.approved || 0],
              [Clock3, 'Pending', st.pending || 0],
              [ScrollText, 'Closed after funeral', st.closed || 0],
              [ScrollText, 'Rejected or suspended', (st.rejected || 0) + (st.suspended || 0)],
              [UsersRound, 'Family accounts', stats.users],
              [HandCoins, 'Disbursements recorded', money(stats.disbursed)],
              [Activity, 'Voided entries', stats.voided],
            ].map(([Icon, k, v]) => {
              const I = Icon as typeof Activity
              return (
                <li key={k as string} className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5 text-stone-600"><I className="h-4 w-4 text-stone-400" />{k as string}</span>
                  <span className="font-semibold text-stone-900 tabular-nums">{v as string | number}</span>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>
    </div>
  )
}
