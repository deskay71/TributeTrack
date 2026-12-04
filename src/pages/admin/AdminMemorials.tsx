import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ChevronRight, Search, X } from 'lucide-react'
import { Alert, Button, Card, Empty, Input, LiveDot, PageLoader, Segmented, StatusBadge, useToast } from '../../components/ui'
import { FittedMoney } from '../../components/FittedMoney'
import {burialRange, fmtDate} from '../../lib/format'
import { errMsg, photoUrl, supabase } from '../../lib/supabase'
import { loadAdminMemorials, loadStats, type AdminMemorial, type PlatformStats } from './adminData'

type F = 'all' | 'pending' | 'approved' | 'closed' | 'rejected' | 'suspended'

export default function AdminMemorials() {
  const [params, setParams] = useSearchParams()
  const filter = (params.get('status') as F) || 'all'
  const [rows, setRows] = useState<AdminMemorial[] | null>(null)
  const [stats, setStats] = useState<PlatformStats | null>(null)
  const [q, setQ] = useState('')
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()

  const load = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([loadAdminMemorials(), loadStats()])
      setRows(m)
      setStats(s)
    } catch (e) {
      setError(errMsg(e))
    }
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (rows || []).filter((r) => (filter === 'all' || r.status === filter) && (!s || [r.deceased_name, r.owner?.username, r.owner?.display_name, r.location, r.family_contact_phone].some((v) => v && v.toLowerCase().includes(s))))
  }, [rows, filter, q])

  async function setStatus(id: string, status: string) {
    let note: string | null = null
    if (status === 'rejected') {
      note = prompt('Reason for rejection (shown to the family):')
      if (note === null) return
    }
    const { error } = await supabase.rpc('admin_set_memorial_status', { p_memorial: id, p_status: status, p_note: note })
    if (error) return toast(errMsg(error), 'error')
    toast(status === 'approved' ? 'Memorial approved.' : 'Memorial updated.')
    load()
  }

  if (error) return <Alert tone="error">{error}</Alert>
  if (!rows) return <PageLoader />

  const counts = rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), {})
  const per = new Map((stats?.per_memorial || []).map((p) => [p.memorial_id, p]))
  const live = new Set((stats?.active_sessions || []).map((s) => s.memorial_id))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Memorials</h1>
        <p className="mt-1 text-sm text-stone-500">Review new memorials, approve them for use, and monitor active ones.</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={filter}
          onChange={(v) => setParams(v === 'all' ? {} : { status: v })}
          className="max-w-full overflow-x-auto"
          options={[
            { value: 'all', label: `All (${rows.length})` },
            { value: 'pending', label: `Pending (${counts.pending || 0})` },
            { value: 'approved', label: `Active (${counts.approved || 0})` },
            { value: 'closed', label: `Closed (${counts.closed || 0})` },
            { value: 'rejected', label: `Rejected (${counts.rejected || 0})` },
            { value: 'suspended', label: `Suspended (${counts.suspended || 0})` },
          ]}
        />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, username, phone" className="pl-9" />
        </div>
      </div>
      <Card bodyClass="p-0">
        {filtered.length === 0 ? <Empty title="No memorials found" /> : (
          <div className="overflow-x-auto">
            <table className="tt-table w-full">
              <thead><tr><th>Memorial</th><th>Family account</th><th>Burial</th><th>Status</th><th className="text-right!">Collected</th><th>Submitted</th><th className="text-right!">Actions</th></tr></thead>
              <tbody>
                {filtered.map((r) => {
                  const p = per.get(r.id)
                  return (
                    <tr key={r.id}>
                      <td>
                        <Link to={`/admin/memorials/${r.id}`} className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-stone-100">{r.photo_path && <img src={photoUrl(r.photo_path)!} alt="" className="h-full w-full object-cover object-top" />}</div>
                          <div>
                            <p className="flex items-center gap-2 font-semibold text-stone-900 hover:text-maroon-800">{r.deceased_name}{live.has(r.id) && <LiveDot className="h-2 w-2" />}</p>
                            <p className="text-xs text-stone-500">{r.age != null ? `Aged ${r.age}` : ''}{r.location ? ` \u00B7 ${r.location}` : ''}</p>
                          </div>
                        </Link>
                      </td>
                      <td><p className="font-medium">@{r.owner?.username}</p><p className="text-xs text-stone-500">{[r.family_contact_name || r.owner?.display_name, r.family_contact_phone || r.owner?.phone].filter(Boolean).join(' \u00B7 ')}</p></td>
                      <td className="whitespace-nowrap text-stone-600">{burialRange(r)}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td className="text-right whitespace-nowrap"><p className="font-semibold"><FittedMoney value={Number(p?.total || 0)} maxPx={16} /></p><p className="text-xs text-stone-500">{p?.count || 0} donations</p></td>
                      <td className="whitespace-nowrap text-stone-500">{fmtDate(r.created_at)}</td>
                      <td>
                        <div className="flex justify-end gap-1.5">
                          {r.status === 'pending' && (
                            <>
                              <Button size="sm" onClick={() => setStatus(r.id, 'approved')} icon={<Check className="h-3.5 w-3.5" />}>Approve</Button>
                              <Button size="sm" variant="secondary" onClick={() => setStatus(r.id, 'rejected')} icon={<X className="h-3.5 w-3.5" />}>Reject</Button>
                            </>
                          )}
                          <Link to={`/admin/memorials/${r.id}`}><Button size="sm" variant="ghost" icon={<ChevronRight className="h-4 w-4" />}>Open</Button></Link>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
