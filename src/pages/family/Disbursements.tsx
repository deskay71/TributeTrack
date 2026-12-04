import { useMemo, useState, type FormEvent } from 'react'
import { HandCoins, Plus, Trash2 } from 'lucide-react'
import { useMemorialCtx } from './MemorialLayout'
import { Alert, Button, Card, Empty, Field, Input, MethodBadge, Modal, Select, Stat, useToast } from '../../components/ui'
import { DISBURSEMENT_LABEL, fmtDate, money } from '../../lib/format'
import { errMsg, supabase } from '../../lib/supabase'
import { summarize } from '../../lib/useMemorial'
import type { Disbursement } from '../../lib/types'

export default function Disbursements() {
  const { memorial, donations, disbursements, reload } = useMemorialCtx()
  const m = memorial!
  const toast = useToast()
  const s = useMemo(() => summarize(donations, disbursements), [donations, disbursements])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [del, setDel] = useState<Disbursement | null>(null)
  const empty = { description: '', category: 'other', payee: '', amount: '', method: 'cash', reference: '', spent_on: new Date().toISOString().slice(0, 10) }
  const [f, setF] = useState(empty)
  const canEdit = m.status === 'approved' || m.status === 'closed'

  const byCat = useMemo(() => {
    const map = new Map<string, number>()
    for (const d of disbursements) map.set(d.category, (map.get(d.category) || 0) + d.amount)
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [disbursements])

  async function save(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    const amount = Number(f.amount)
    if (!f.description.trim()) return setErr('Enter a description.')
    if (!amount || amount <= 0) return setErr('Enter a valid amount.')
    setBusy(true)
    const { error } = await supabase.from('disbursements').insert({
      memorial_id: m.id,
      description: f.description.trim(),
      category: f.category,
      payee: f.payee.trim() || null,
      amount,
      method: f.method,
      reference: f.reference.trim() || null,
      spent_on: f.spent_on,
    })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast('Disbursement recorded.')
    setOpen(false)
    setF(empty)
    reload()
  }

  async function remove() {
    if (!del) return
    const { error } = await supabase.from('disbursements').delete().eq('id', del.id)
    if (error) return toast(errMsg(error), 'error')
    toast('Disbursement removed.')
    setDel(null)
    reload()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Disbursements</h1>
          <p className="mt-1 text-sm text-stone-500">Record every payment made from the collections to keep the balance accurate.</p>
        </div>
        <Button icon={<Plus className="h-4 w-4" />} disabled={!canEdit} onClick={() => setOpen(true)}>Record payment</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total collected" value={money(s.total, m.currency)} />
        <Stat label="Total disbursed" value={money(s.disbursed, m.currency)} />
        <Stat accent label="Balance" value={money(s.balance, m.currency)} sub={`Cash on hand ${money(s.cashOnHand, m.currency)}`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card bodyClass="p-0" title="Payments">
          {disbursements.length === 0 ? (
            <Empty icon={<HandCoins className="h-6 w-6" />} title="No payments recorded" body="Add mortuary fees, catering, canopies, printing and other funeral expenses here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="tt-table w-full">
                <thead>
                  <tr><th>Date</th><th>Description</th><th>Category</th><th>Paid to</th><th>Method</th><th className="text-right!">Amount</th><th /></tr>
                </thead>
                <tbody>
                  {disbursements.map((d) => (
                    <tr key={d.id}>
                      <td className="whitespace-nowrap text-stone-500">{fmtDate(d.spent_on, { day: 'numeric', month: 'short' })}</td>
                      <td className="tt-primary"><p className="font-semibold text-stone-900">{d.description}</p>{d.reference && <p className="text-xs text-stone-500">Ref: {d.reference}</p>}</td>
                      <td className="text-stone-600">{DISBURSEMENT_LABEL[d.category] || d.category}</td>
                      <td className="text-stone-600">{d.payee || '-'}</td>
                      <td><MethodBadge method={d.method} /></td>
                      <td className="text-right font-semibold whitespace-nowrap tabular-nums">{money(d.amount, m.currency)}</td>
                      <td className="text-right">
                        <button onClick={() => setDel(d)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-700" title="Delete"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="By category">
          {byCat.length === 0 ? <p className="text-sm text-stone-500">No data yet.</p> : (
            <ul className="space-y-3">
              {byCat.map(([k, v]) => (
                <li key={k}>
                  <div className="flex justify-between text-sm"><span className="text-stone-700">{DISBURSEMENT_LABEL[k] || k}</span><span className="font-semibold tabular-nums">{money(v, m.currency)}</span></div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-gold-500" style={{ width: `${(v / (byCat[0][1] || 1)) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Record a payment" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} onClick={save}>Save payment</Button></>}>
        <form onSubmit={save} className="space-y-4">
          {err && <Alert tone="error">{err}</Alert>}
          <Field label="Description" required>
            <Input autoFocus value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. Mortuary fees" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                {Object.entries(DISBURSEMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Amount (GHS)" required>
              <Input type="number" inputMode="decimal" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
            </Field>
            <Field label="Paid to">
              <Input value={f.payee} onChange={(e) => setF({ ...f, payee: e.target.value })} />
            </Field>
            <Field label="Date">
              <Input type="date" value={f.spent_on} onChange={(e) => setF({ ...f, spent_on: e.target.value })} />
            </Field>
            <Field label="Payment method">
              <Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
                <option value="cash">Cash</option><option value="momo">Mobile Money</option><option value="bank">Bank</option><option value="cheque">Cheque</option>
              </Select>
            </Field>
            <Field label="Reference">
              <Input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} placeholder="Invoice or transaction no." />
            </Field>
          </div>
        </form>
      </Modal>

      <Modal open={!!del} onClose={() => setDel(null)} size="sm" title="Delete payment" footer={<><Button variant="secondary" onClick={() => setDel(null)}>Cancel</Button><Button variant="danger" onClick={remove}>Delete</Button></>}>
        <p className="text-sm text-stone-600">Remove <b>{del?.description}</b> ({money(del?.amount, m.currency)})? This action is recorded in the activity log.</p>
      </Modal>
    </div>
  )
}
