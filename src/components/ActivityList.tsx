import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Ban, CircleDot, FileDown, HandCoins, KeyRound, LogIn, LogOut, Printer, ReceiptText, RefreshCw, Settings, ShieldAlert, ShieldCheck, UserPlus } from 'lucide-react'
import { Button, Empty, Input, Select, Spinner } from './ui'
import { fmtDate, fmtTime, money, receiptNo } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { ActivityLog } from '../lib/types'

const ACTIONS: Record<string, { label: string; icon: typeof CircleDot; tone: string }> = {
  signed_in: { label: 'Signed in to account', icon: LogIn, tone: 'text-stone-500 bg-stone-100' },
  memorial_created: { label: 'Memorial created', icon: CircleDot, tone: 'text-sky-700 bg-sky-50' },
  memorial_updated: { label: 'Memorial details updated', icon: Settings, tone: 'text-stone-600 bg-stone-100' },
  memorial_status_changed: { label: 'Status changed', icon: ShieldCheck, tone: 'text-emerald-700 bg-emerald-50' },
  representative_added: { label: 'Representative added', icon: UserPlus, tone: 'text-sky-700 bg-sky-50' },
  representative_updated: { label: 'Representative updated', icon: UserPlus, tone: 'text-stone-600 bg-stone-100' },
  beneficiary_added: { label: 'Recipient added', icon: UserPlus, tone: 'text-sky-700 bg-sky-50' },
  beneficiary_removed: { label: 'Recipient removed', icon: UserPlus, tone: 'text-stone-600 bg-stone-100' },
  booth_session_started: { label: 'Booth session started', icon: LogIn, tone: 'text-emerald-700 bg-emerald-50' },
  booth_session_ended: { label: 'Booth session ended', icon: LogOut, tone: 'text-stone-600 bg-stone-100' },
  booth_session_force_ended: { label: 'Booth session ended by family head', icon: LogOut, tone: 'text-amber-700 bg-amber-50' },
  booth_session_blocked: { label: 'Booth sign-in blocked (another operator active)', icon: ShieldAlert, tone: 'text-amber-700 bg-amber-50' },
  booth_pin_failed: { label: 'Incorrect booth PIN', icon: KeyRound, tone: 'text-red-700 bg-red-50' },
  donation_recorded: { label: 'Donation recorded', icon: ReceiptText, tone: 'text-maroon-700 bg-maroon-50' },
  donation_voided: { label: 'Donation voided', icon: Ban, tone: 'text-red-700 bg-red-50' },
  receipt_printed: { label: 'Receipt printed', icon: Printer, tone: 'text-stone-600 bg-stone-100' },
  receipt_reprinted: { label: 'Receipt reprinted', icon: Printer, tone: 'text-amber-700 bg-amber-50' },
  disbursement_added: { label: 'Disbursement recorded', icon: HandCoins, tone: 'text-gold-700 bg-amber-50' },
  disbursement_deleted: { label: 'Disbursement deleted', icon: HandCoins, tone: 'text-red-700 bg-red-50' },
  export_generated: { label: 'Export downloaded', icon: FileDown, tone: 'text-emerald-700 bg-emerald-50' },
  report_printed: { label: 'Final report printed', icon: Printer, tone: 'text-emerald-700 bg-emerald-50' },
  display_link_regenerated: { label: 'Live display link regenerated', icon: RefreshCw, tone: 'text-stone-600 bg-stone-100' },
  admin_password_reset: { label: 'Password reset by administrator', icon: KeyRound, tone: 'text-amber-700 bg-amber-50' },
}

function describe(l: ActivityLog) {
  const d = l.details as Record<string, string | number | boolean | null>
  switch (l.action) {
    case 'donation_recorded':
      return `No. ${receiptNo(Number(d.receipt_no))} \u00B7 ${d.donor} \u00B7 ${money(Number(d.amount))} (${String(d.method).toUpperCase()})`
    case 'donation_voided':
      return `No. ${receiptNo(Number(d.receipt_no))} \u00B7 ${d.donor} \u00B7 ${money(Number(d.amount))} \u00B7 Reason: ${d.reason}`
    case 'receipt_printed':
    case 'receipt_reprinted':
      return `No. ${receiptNo(Number(d.receipt_no))} \u00B7 ${d.donor}`
    case 'memorial_status_changed':
      return `${d.from} to ${d.to}${d.note ? ` \u00B7 ${d.note}` : ''}`
    case 'disbursement_added':
    case 'disbursement_deleted':
      return `${d.description} \u00B7 ${money(Number(d.amount))}`
    case 'booth_session_started':
    case 'booth_pin_failed':
      return d.device ? `Device ${d.device}` : ''
    case 'booth_session_blocked':
      return `${d.active_operator} was already recording`
    case 'representative_added':
    case 'representative_updated':
      return `${d.name}${d.role ? ` (${d.role})` : ''}${d.pin_changed ? ' \u00B7 PIN changed' : ''}${d.active === false ? ' \u00B7 disabled' : ''}`
    case 'beneficiary_added':
    case 'beneficiary_removed':
      return String(d.name)
    case 'export_generated':
      return `${String(d.kind).replace(/_/g, ' ')} (${d.rows} rows)`
    case 'admin_password_reset':
      return `User @${d.user}`
    default:
      return ''
  }
}

export function ActivityList({ memorialId, showMemorial = false, memorialNames = {} }: { memorialId?: string; showMemorial?: boolean; memorialNames?: Record<string, string> }) {
  const [rows, setRows] = useState<ActivityLog[] | null>(null)
  const [limit, setLimit] = useState(200)
  const [action, setAction] = useState('')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    let query = supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(limit)
    if (memorialId) query = query.eq('memorial_id', memorialId)
    if (action) query = query.eq('action', action)
    const { data } = await query
    setRows((data as ActivityLog[]) || [])
    setLoading(false)
  }, [memorialId, limit, action])

  useEffect(() => {
    load()
  }, [load])

  const s = q.trim().toLowerCase()
  const filtered = (rows || []).filter((r) => !s || [r.actor_name, JSON.stringify(r.details), memorialNames[r.memorial_id || '']].some((v) => v && v.toLowerCase().includes(s)))

  let lastDay = ''
  return (
    <div>
      <div className="flex flex-wrap gap-3 border-b border-stone-100 p-4">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search person, donor, receipt" className="max-w-xs" />
        <Select value={action} onChange={(e) => setAction(e.target.value)} className="max-w-xs">
          <option value="">All activity</option>
          {Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <Button variant="secondary" onClick={load} loading={loading} icon={<RefreshCw className="h-4 w-4" />}>Refresh</Button>
      </div>
      {!rows ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <Empty title="No activity found" />
      ) : (
        <ul className="px-4 py-2">
          {filtered.map((l) => {
            const a = ACTIONS[l.action] || { label: l.action.replace(/_/g, ' '), icon: CircleDot, tone: 'text-stone-500 bg-stone-100' }
            const day = fmtDate(l.created_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
            const header = day !== lastDay
            lastDay = day
            return (
              <li key={l.id}>
                {header && <p className="mt-4 mb-2 text-[11px] font-semibold tracking-wider text-stone-400 uppercase">{day}</p>}
                <div className="flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-stone-50">
                  <span className={`mt-0.5 rounded-lg p-1.5 ${a.tone}`}><a.icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-stone-900"><span className="font-semibold">{a.label}</span>{describe(l) && <span className="text-stone-600"> &middot; {describe(l)}</span>}</p>
                    <p className="text-xs text-stone-500">
                      {l.actor_name ? `by ${l.actor_name}` : 'System'}
                      {showMemorial && l.memorial_id && memorialNames[l.memorial_id] && (
                        <> &middot; <Link to={`/admin/memorials/${l.memorial_id}`} className="text-maroon-700 hover:underline">{memorialNames[l.memorial_id]}</Link></>
                      )}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-stone-400 tabular-nums">{fmtTime(l.created_at)}</span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {rows && rows.length >= limit && (
        <div className="border-t border-stone-100 p-4 text-center">
          <Button variant="secondary" size="sm" onClick={() => setLimit(limit + 300)}>Load more</Button>
        </div>
      )}
    </div>
  )
}
