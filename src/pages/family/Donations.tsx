import { useMemo, useState } from 'react'
import { Ban, Download, Eye, Printer, ReceiptText, Search } from 'lucide-react'
import { useMemorialCtx } from './MemorialLayout'
import { Badge, Button, Card, Empty, Field, Input, MethodBadge, Modal, Select, cx, useToast } from '../../components/ui'
import { ReceiptPreview } from '../../components/Receipt'
import { FittedMoney } from '../../components/FittedMoney'
import { CATEGORY_LABEL, METHOD_LABEL, VOID_REASONS, burialDays, dayKey, fmtDate, fmtDateTime, fmtTime, receiptNo, recipientLabel } from '../../lib/format'
import { printDonationReceipts } from '../../lib/receipts'
import { downloadReceiptPdf } from '../../lib/downloadReceipt'
import { errMsg, supabase } from '../../lib/supabase'
import { exportDonationsXlsx } from '../../lib/excel'
import type { Donation } from '../../lib/types'

const PAGE = 50

export default function Donations() {
  const { memorial, donations, freshIds, reload } = useMemorialCtx()
  const m = memorial!
  const toast = useToast()
  const [q, setQ] = useState('')
  const [method, setMethod] = useState('')
  const [status, setStatus] = useState('valid')
  const [cat, setCat] = useState('')
  const [day, setDay] = useState('')
  const [rep, setRep] = useState('')
  const [page, setPage] = useState(0)
  const [view, setView] = useState<Donation | null>(null)
  const [voiding, setVoiding] = useState<Donation | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const days = useMemo(() => Array.from(new Set([...burialDays(m), ...donations.map((d) => dayKey(d.created_at))])).sort(), [donations, m])
  const reps = useMemo(() => Array.from(new Set(donations.map((d) => d.rep_name).filter(Boolean))) as string[], [donations])

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return donations.filter((d) => {
      if (method && d.method !== method) return false
      if (status && d.status !== status) return false
      if (cat && d.donor_category !== cat) return false
      if (day && dayKey(d.created_at) !== day) return false
      if (rep && d.rep_name !== rep) return false
      if (!s) return true
      return [d.donor_name, d.donor_phone, d.affiliation, d.transaction_id, d.account_number, d.recipient_name, String(d.receipt_no)].some((v) => v && v.toLowerCase().includes(s))
    })
  }, [donations, q, method, status, cat, day, rep])

  const total = filtered.filter((d) => d.status === 'valid').reduce((a, b) => a + b.amount, 0)
  const pageRows = filtered.slice(page * PAGE, page * PAGE + PAGE)
  const pages = Math.ceil(filtered.length / PAGE)

  async function doVoid() {
    if (!voiding) return
    setBusy(true)
    const reasonText = VOID_REASONS.find((r) => r.value === reason)?.label || reason
    const { error } = await supabase.rpc('void_donation', { p_donation: voiding.id, p_reason: reasonText, p_token: null })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    toast(`Receipt ${receiptNo(voiding.receipt_no)} voided.`)
    setVoiding(null)
    setReason('')
    reload()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Donations</h1>
          <p className="mt-1 text-sm text-stone-500">Search, filter, reprint receipts and void mistakes. Every change is logged.</p>
        </div>
        <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => exportDonationsXlsx(m, filtered)}>Export filtered</Button>
      </div>

      <Card bodyClass="p-4">
        <div className="grid gap-3 md:grid-cols-[1.5fr_repeat(5,1fr)]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Name, phone, receipt no., transaction ID" className="pl-9" />
          </div>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}>
            <option value="valid">Valid only</option>
            <option value="void">Voided only</option>
            <option value="">All statuses</option>
          </Select>
          <Select value={method} onChange={(e) => { setMethod(e.target.value); setPage(0) }}>
            <option value="">All methods</option>
            {Object.entries(METHOD_LABEL).filter(([k]) => k !== 'cheque').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select value={cat} onChange={(e) => { setCat(e.target.value); setPage(0) }}>
            <option value="">All donor types</option>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Select value={day} onChange={(e) => { setDay(e.target.value); setPage(0) }}>
            <option value="">All days</option>
            {days.map((d) => <option key={d} value={d}>{fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' })}</option>)}
          </Select>
          <Select value={rep} onChange={(e) => { setRep(e.target.value); setPage(0) }}>
            <option value="">All recorders</option>
            {reps.map((r) => <option key={r}>{r}</option>)}
          </Select>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-stone-600">
          <span><b className="text-stone-900">{filtered.length}</b> records</span>
          <span>Valid total <b className="text-stone-900"><FittedMoney value={total} currency={m.currency} maxPx={18} /></b></span>
        </div>
      </Card>

      <Card bodyClass="p-0">
        {filtered.length === 0 ? (
          <Empty icon={<ReceiptText className="h-6 w-6" />} title="No donations match" body="Adjust the filters or record donations from the booth." />
        ) : (
          <div className="overflow-x-auto">
            <table className="tt-table w-full">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Donor</th>
                  <th>Phone</th>
                  <th>To</th>
                  <th>Method</th>
                  <th className="text-right!">Amount</th>
                  <th>Date</th>
                  <th>Recorded by</th>
                  <th className="text-right!">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((d) => (
                  <tr key={d.id} className={cx(freshIds.has(d.id) && 'tt-new-row', d.status === 'void' && 'bg-red-50/40')}>
                    <td className="font-mono text-xs text-stone-500">{receiptNo(d.receipt_no)}</td>
                    <td className="tt-primary">
                      <p className={cx('font-semibold text-stone-900', d.status === 'void' && 'line-through opacity-60')}>{d.donor_name}</p>
                      <p className="text-xs text-stone-500">{[CATEGORY_LABEL[d.donor_category], d.affiliation].filter(Boolean).join(' \u00B7 ')}</p>
                      {d.status === 'void' && <Badge tone="red" className="mt-1">Void: {d.void_reason}</Badge>}
                    </td>
                    <td className="whitespace-nowrap text-stone-600">{d.donor_phone || <span className="text-stone-300">-</span>}</td>
                    <td className="max-w-[180px] truncate text-stone-600">{recipientLabel(d)}</td>
                    <td>
                      <MethodBadge method={d.method} />
                      {d.transaction_id && <p className="mt-0.5 font-mono text-[11px] text-stone-400">{d.transaction_id}</p>}
                    </td>
                    <td className="text-right font-semibold"><FittedMoney value={d.amount} currency={m.currency} maxPx={16} /></td>
                    <td className="whitespace-nowrap text-stone-500">{fmtDate(d.created_at, { day: 'numeric', month: 'short' })} {fmtTime(d.created_at)}</td>
                    <td className="whitespace-nowrap text-stone-500">{d.rep_name || '-'}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setView(d)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-800" title="View"><Eye className="h-4 w-4" /></button>
                        <button onClick={() => downloadReceiptPdf(m, d)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-100 hover:text-maroon-800" title="Download PDF"><Download className="h-4 w-4" /></button>
                        <button onClick={() => printDonationReceipts(m, [d])} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-100 hover:text-maroon-800" title="Print receipt"><Printer className="h-4 w-4" /></button>
                        {d.status === 'valid' && (
                          <button onClick={() => setVoiding(d)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-700" title="Void"><Ban className="h-4 w-4" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-stone-100 px-4 py-3 text-sm">
            <span className="text-stone-500">Page {page + 1} of {pages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Card>

      <Modal open={!!view} onClose={() => setView(null)} size="lg" title={view ? `Receipt ${receiptNo(view.receipt_no)}` : ''} footer={view && <div className="flex gap-2"><Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => downloadReceiptPdf(m, view)}>Download PDF</Button><Button icon={<Printer className="h-4 w-4" />} onClick={() => printDonationReceipts(m, [view])}>Print receipt</Button></div>}>
        {view && (
          <div className="space-y-5">
            <div className="flex justify-center"><ReceiptPreview width={560} memorial={m} donation={view} /></div>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              {[
                ['Donor', view.donor_name],
                ['Phone', view.donor_phone],
                ['Donor type', CATEGORY_LABEL[view.donor_category]],
                ['Group / source', view.affiliation],
                ['To', recipientLabel(view)],
                ['Amount', <FittedMoney key="amt" value={view.amount} currency={m.currency} maxPx={18} />],
                ['Method', METHOD_LABEL[view.method] + (view.provider ? ` (${view.provider})` : '')],
                ['Sent from', view.account_number],
                ['Transaction ID', view.transaction_id],
                ['Recorded', fmtDateTime(view.created_at)],
                ['Recorded by', view.rep_name],
                ['Times printed', String(view.print_count)],
                ['Note', view.note],
                ...(view.status === 'void' ? [['Voided', `${fmtDateTime(view.voided_at)} by ${view.voided_by_name}: ${view.void_reason}`]] : []),
              ].filter(([, v]) => v).map(([k, v]) => (
                <div key={k as string}>
                  <dt className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{k}</dt>
                  <dd className="mt-0.5 text-stone-900">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Modal>

      <Modal open={!!voiding} onClose={() => setVoiding(null)} size="sm" title={`Void receipt ${voiding ? receiptNo(voiding.receipt_no) : ''}`} subtitle={voiding ? <>{voiding.donor_name}, <FittedMoney value={voiding.amount} currency={m.currency} maxPx={14} /></> : ''} footer={<><Button variant="secondary" onClick={() => setVoiding(null)}>Cancel</Button><Button variant="danger" loading={busy} disabled={!reason} onClick={doVoid}>Void donation</Button></>}>
        <Field label="Reason for voiding" required hint="The donation stays in the records, excluded from totals. A standard reason keeps reports consistent.">
          <Select value={reason} onChange={(e) => setReason(e.target.value)} className="h-12">
            <option value="">Select a reason</option>
            {VOID_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </Select>
        </Field>
      </Modal>
    </div>
  )
}
