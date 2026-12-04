import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, Check, FileSpreadsheet, LockKeyhole, Megaphone, MonitorPlay, Power, RotateCcw, X } from 'lucide-react'
import { Alert, Button, Card, Field, LiveDot, MethodBadge, Modal, PageLoader, Stat, StatusBadge, Textarea, cx, useToast } from '../../components/ui'
import { ReceiptPreview } from '../../components/Receipt'
import { FittedMoney } from '../../components/FittedMoney'
import { ActivityList } from '../../components/ActivityList'
import { useMemorialData, summarize } from '../../lib/useMemorial'
import { burialRange, fmtDate, fmtDateTime, fmtTime, receiptNo, recipientLabel } from '../../lib/format'
import { errMsg, photoUrl, supabase } from '../../lib/supabase'
import { exportFullReport } from '../../lib/excel'
import type { Profile } from '../../lib/types'

export default function AdminMemorialDetail() {
  const { id } = useParams()
  const data = useMemorialData(id)
  const { memorial: m, donations, disbursements, representatives, beneficiaries, sessions, activeSession, loading, error, reload, freshIds } = data
  const toast = useToast()
  const [owner, setOwner] = useState<Profile | null>(null)
  const [action, setAction] = useState<{ status: string; label: string } | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const s = useMemo(() => summarize(donations, disbursements), [donations, disbursements])

  useEffect(() => {
    if (m?.owner_id) supabase.from('profiles').select('*').eq('id', m.owner_id).maybeSingle().then(({ data }) => setOwner(data as Profile))
  }, [m?.owner_id])

  if (loading) return <PageLoader />
  if (error || !m) return <Alert tone="error">{error || 'Not found'}</Alert>

  async function apply() {
    if (!action) return
    setBusy(true)
    const { error } = await supabase.rpc('admin_set_memorial_status', { p_memorial: m!.id, p_status: action.status, p_note: note || null })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    toast(`Memorial ${action.label.toLowerCase()}.`)
    setAction(null)
    setNote('')
    reload()
  }
  async function forceEnd() {
    const { error } = await supabase.rpc('force_end_sessions', { p_memorial: m!.id })
    if (error) return toast(errMsg(error), 'error')
    toast('Booth session ended.')
    reload()
  }

  const actions: { status: string; label: string; icon: typeof Check; variant: 'primary' | 'secondary' | 'danger'; show: boolean }[] = [
    { status: 'approved', label: 'Approved', icon: Check, variant: 'primary', show: m.status === 'pending' || m.status === 'rejected' },
    { status: 'rejected', label: 'Rejected', icon: X, variant: 'secondary', show: m.status === 'pending' },
    { status: 'suspended', label: 'Suspended', icon: Ban, variant: 'danger', show: m.status === 'approved' },
    { status: 'closed', label: 'Closed', icon: LockKeyhole, variant: 'secondary', show: m.status === 'approved' },
    { status: 'approved', label: 'Reactivated', icon: RotateCcw, variant: 'primary', show: m.status === 'suspended' || m.status === 'closed' },
  ]
  const verbs: Record<string, string> = { Approved: 'Approve', Rejected: 'Reject', Suspended: 'Suspend', Closed: 'Close', Reactivated: 'Reactivate' }

  return (
    <div className="space-y-6">
      <Link to="/admin/memorials" className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-maroon-800"><ArrowLeft className="h-4 w-4" /> All memorials</Link>

      <div className="tt-card flex flex-wrap items-center gap-5 p-5">
        <div className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-stone-100 ring-2 ring-gold-400/60">{m.photo_path && <img src={photoUrl(m.photo_path)!} alt="" className="h-full w-full object-cover object-top" />}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><StatusBadge status={m.status} />{activeSession && <span className="flex items-center gap-1.5 text-xs font-semibold text-green-700"><LiveDot className="h-2 w-2" />Booth active: {activeSession.rep_name}</span>}</div>
          <h1 className="mt-1.5 font-serif text-3xl text-maroon-900">{m.deceased_name}</h1>
          <p className="mt-1 text-sm text-stone-500">{m.age != null ? `Aged ${m.age} \u00B7 ` : ''}Burial {burialRange(m)}{m.location ? ` \u00B7 ${m.location}` : ''}</p>
          {m.review_note && <p className="mt-1 text-xs text-stone-500">Review note: {m.review_note}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.filter((a) => a.show).map((a) => (
            <Button key={a.label} variant={a.variant} icon={<a.icon className="h-4 w-4" />} onClick={() => setAction(a)}>{verbs[a.label]}</Button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat accent label="Collected" value={<FittedMoney value={s.total} currency={m.currency} maxPx={26} />} sub={`${s.count} donations`} />
        <Stat label="Disbursed" value={<FittedMoney value={s.disbursed} currency={m.currency} maxPx={26} />} />
        <Stat label="Balance" value={<FittedMoney value={s.balance} currency={m.currency} maxPx={26} />} />
        <Stat label="Voided entries" value={s.voidCount} sub={`${representatives.length} representatives`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_minmax(0,500px)]">
        <Card title="Submission details">
          <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            {[
              ['Family account', owner ? `@${owner.username}${owner.display_name ? ` (${owner.display_name})` : ''}` : ''],
              ['Account phone', owner?.phone],
              ['Contact person', m.family_contact_name],
              ['Contact phone', m.family_contact_phone],
              ['Burial day(s)', burialRange(m)],
              ['Venue', m.location],
              ['Receipt opening line', m.title_line],
              ['Blessing message', m.receipt_message],
              ['Submitted', fmtDateTime(m.created_at)],
              ['Last reviewed', fmtDateTime(m.reviewed_at)],
              ['Recipients', beneficiaries.map((b) => b.name).join(', ')],
              ['Representatives', representatives.map((r) => `${r.full_name}${r.active ? '' : ' (disabled)'}`).join(', ')],
            ].map(([k, v]) => (
              <div key={k as string}>
                <dt className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{k}</dt>
                <dd className="mt-0.5 text-stone-900">{v || <span className="text-stone-300">Not provided</span>}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Receipt preview">
          <ReceiptPreview width={440} memorial={m} donation={donations[0] || null} />
          <div className="mt-4 flex flex-wrap gap-2">
            {(m.status === 'approved' || m.status === 'closed') && <a href={`/announce/${m.display_token}`} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary" icon={<Megaphone className="h-4 w-4" />}>Announcer</Button></a>}
            {(m.status === 'approved' || m.status === 'closed') && <a href={`/live/${m.display_token}`} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary" icon={<MonitorPlay className="h-4 w-4" />}>Live display</Button></a>}
            <Button size="sm" variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" />} onClick={() => exportFullReport(m, donations, disbursements)}>Financial workbook</Button>
          </div>
        </Card>
      </div>

      <Card title="Booth sessions" action={activeSession && <Button size="sm" variant="secondary" icon={<Power className="h-3.5 w-3.5" />} onClick={forceEnd}>End active session</Button>} bodyClass="p-0">
        {sessions.length === 0 ? <p className="px-5 py-8 text-center text-sm text-stone-500">No sessions yet.</p> : (
          <div className="overflow-x-auto">
            <table className="tt-table w-full">
              <thead><tr><th>Representative</th><th>Device</th><th>Started</th><th>Last seen</th><th>Ended</th></tr></thead>
              <tbody>
                {sessions.slice(0, 20).map((x) => (
                  <tr key={x.id}><td className="font-semibold">{x.rep_name}</td><td className="text-stone-500">{x.device_label}</td><td>{fmtDateTime(x.started_at)}</td><td>{fmtTime(x.last_seen_at)}</td><td>{x.ended_at ? `${fmtTime(x.ended_at)} (${x.end_reason})` : <span className="font-semibold text-green-700">Active</span>}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Recent donations" subtitle="Read-only view" bodyClass="p-0">
        {donations.length === 0 ? <p className="px-5 py-8 text-center text-sm text-stone-500">No donations yet.</p> : (
          <div className="overflow-x-auto">
            <table className="tt-table w-full">
              <thead><tr><th>No.</th><th>Donor</th><th>To</th><th>Method</th><th className="text-right!">Amount</th><th>Time</th><th>By</th></tr></thead>
              <tbody>
                {donations.slice(0, 100).map((d) => (
                  <tr key={d.id} className={cx(freshIds.has(d.id) && 'tt-new-row', d.status === 'void' && 'opacity-50')}>
                    <td className="font-mono text-xs">{receiptNo(d.receipt_no)}</td>
                    <td className={cx('tt-primary font-semibold', d.status === 'void' && 'line-through')}>{d.donor_name}</td>
                    <td className="text-stone-600">{recipientLabel(d)}</td>
                    <td><MethodBadge method={d.method} /></td>
                    <td className="text-right font-semibold"><FittedMoney value={d.amount} currency={m.currency} maxPx={16} /></td>
                    <td className="whitespace-nowrap text-stone-500">{fmtDate(d.created_at, { day: 'numeric', month: 'short' })} {fmtTime(d.created_at)}</td>
                    <td className="text-stone-500">{d.rep_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Activity log" bodyClass="p-0">
        <ActivityList memorialId={m.id} />
      </Card>

      <Modal open={!!action} onClose={() => setAction(null)} size="sm" title={action ? `${verbs[action.label]} memorial` : ''} footer={<><Button variant="secondary" onClick={() => setAction(null)}>Cancel</Button><Button loading={busy} variant={action?.status === 'suspended' ? 'danger' : 'primary'} onClick={apply}>{action ? verbs[action.label] : ''}</Button></>}>
        <Field label="Note to the family" hint={action?.status === 'rejected' || action?.status === 'suspended' ? 'Explain the reason. The family will see this note.' : 'Optional.'}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Modal>
    </div>
  )
}
