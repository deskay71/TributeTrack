import { useState, type FormEvent } from 'react'
import { HeartHandshake, Pencil, Plus, ShieldCheck, Trash2, UserRound, UsersRound } from 'lucide-react'
import { useMemorialCtx } from './MemorialLayout'
import { Alert, Badge, Button, Card, Empty, Field, Input, Modal, Segmented, Select, useToast } from '../../components/ui'
import { RELATIONSHIP_LABEL, fmtDateTime, fmtTime, money } from '../../lib/format'
import { errMsg, supabase } from '../../lib/supabase'
import type { Representative } from '../../lib/types'

const END_REASON: Record<string, string> = {
  signed_out: 'Signed out', force_ended: 'Ended by family head', timeout: 'Timed out', resumed: 'Resumed', representative_disabled: 'Representative disabled',
  memorial_closed: 'Memorial closed', memorial_suspended: 'Memorial suspended',
}

export default function Team() {
  const { memorial, representatives, beneficiaries, sessions, donations, reload } = useMemorialCtx()
  const m = memorial!
  const toast = useToast()
  const [repModal, setRepModal] = useState<Representative | 'new' | null>(null)
  const [benOpen, setBenOpen] = useState(false)
  const [ben, setBen] = useState({ name: '', relationship: 'spouse' })
  const [busy, setBusy] = useState(false)

  async function addBen(e: FormEvent) {
    e.preventDefault()
    if (!ben.name.trim()) return
    setBusy(true)
    const { error } = await supabase.from('memorial_beneficiaries').insert({ memorial_id: m.id, name: ben.name.trim(), relationship: ben.relationship })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    setBen({ name: '', relationship: ben.relationship })
    setBenOpen(false)
    toast('Recipient added.')
    reload()
  }
  async function removeBen(id: string) {
    if (!confirm('Remove this recipient from the booth options? Past donations are not affected.')) return
    const { error } = await supabase.from('memorial_beneficiaries').delete().eq('id', id)
    if (error) return toast(errMsg(error), 'error')
    reload()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Team and recipients</h1>
        <p className="mt-1 text-sm text-stone-500">Control who can record donations, and who donations can be directed to.</p>
      </div>

      <Card
        title="Booth representatives"
        subtitle="Each representative signs in at the booth with a private PIN. Only one can record at a time."
        action={<Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setRepModal('new')}>Add representative</Button>}
        bodyClass="p-0"
      >
        {representatives.length === 0 ? (
          <Empty icon={<UsersRound className="h-6 w-6" />} title="No representatives yet" body="Add the family members or trusted helpers who will sit at the donation table." />
        ) : (
          <ul className="divide-y divide-stone-100">
            {representatives.map((r) => {
              const mine = donations.filter((d) => d.representative_id === r.id && d.status === 'valid')
              return (
                <li key={r.id} className="flex items-start gap-3 px-4 py-4 sm:items-center sm:gap-4 sm:px-5">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold ${r.active ? 'bg-maroon-800 text-gold-300' : 'bg-stone-200 text-stone-500'}`}>
                    {r.full_name.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                    <div className="min-w-0 sm:flex-1">
                      <p className="font-semibold break-words text-stone-900">{r.full_name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {r.role === 'supervisor' ? <Badge tone="gold"><ShieldCheck className="h-3 w-3" />Supervisor</Badge> : <Badge><UserRound className="h-3 w-3" />Recorder</Badge>}
                        {!r.active && <Badge tone="red">Disabled</Badge>}
                      </div>
                      <p className="mt-1 text-[13px] break-words text-stone-500">{[r.relationship, r.phone].filter(Boolean).join(' \u00B7 ') || 'No details'}</p>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-2 text-[13px] sm:mt-0 sm:block sm:text-right">
                      <p className="font-semibold whitespace-nowrap text-stone-900 tabular-nums">{money(mine.reduce((a, b) => a + b.amount, 0), m.currency)}</p>
                      <p className="text-stone-500">{mine.length} recorded</p>
                    </div>
                  </div>
                  <Button size="sm" variant="secondary" className="shrink-0" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setRepModal(r)}>Edit</Button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="border-t border-stone-100 bg-stone-50/60 px-5 py-3 text-[13px] text-stone-500">
          <b className="text-stone-700">Recorders</b> record donations and print receipts. <b className="text-stone-700">Supervisors</b> can also void entries at the booth with a reason.
        </div>
      </Card>

      <Card
        title="Recipients"
        subtitle="People a donor can direct their contribution to. Entire Family is always available."
        action={<Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setBenOpen(true)}>Add recipient</Button>}
      >
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-2 rounded-xl border border-maroon-200 bg-maroon-50 px-3.5 py-2 text-sm font-semibold text-maroon-900"><HeartHandshake className="h-4 w-4" />Entire Family</span>
          {beneficiaries.map((b) => (
            <span key={b.id} className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm">
              <span className="font-semibold text-stone-900">{b.name}</span>
              <span className="text-stone-500">{RELATIONSHIP_LABEL[b.relationship]}</span>
              <button onClick={() => removeBen(b.id)} className="-mr-1 cursor-pointer rounded p-0.5 text-stone-400 hover:text-red-700" aria-label="Remove"><Trash2 className="h-3.5 w-3.5" /></button>
            </span>
          ))}
        </div>
        {beneficiaries.length === 0 && <p className="mt-3 text-[13px] text-stone-500">Tip: add the spouse and each child so recorders can select them with one tap.</p>}
      </Card>

      <Card title="Booth session history" subtitle="Who recorded, when, and on which device." bodyClass="p-0">
        {sessions.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-stone-500">No booth sessions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tt-table w-full">
              <thead><tr><th>Representative</th><th>Device</th><th>Started</th><th>Ended</th><th>Entries</th><th>Total</th></tr></thead>
              <tbody>
                {sessions.slice(0, 50).map((s) => {
                  const ds = donations.filter((d) => d.session_id === s.id && d.status === 'valid')
                  return (
                    <tr key={s.id}>
                      <td className="font-semibold">{s.rep_name}</td>
                      <td className="text-stone-500">{s.device_label || '-'}</td>
                      <td className="whitespace-nowrap text-stone-600">{fmtDateTime(s.started_at)}</td>
                      <td className="whitespace-nowrap">{s.ended_at ? <span className="text-stone-600">{fmtTime(s.ended_at)} <span className="text-xs text-stone-400">({END_REASON[s.end_reason || ''] || s.end_reason})</span></span> : <Badge tone="green" dot>Active</Badge>}</td>
                      <td className="tabular-nums">{ds.length}</td>
                      <td className="font-semibold tabular-nums">{money(ds.reduce((a, b) => a + b.amount, 0), m.currency)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <RepModal memorialId={m.id} value={repModal} onClose={() => setRepModal(null)} onSaved={() => { setRepModal(null); reload() }} />

      <Modal open={benOpen} onClose={() => setBenOpen(false)} size="sm" title="Add recipient" footer={<><Button variant="secondary" onClick={() => setBenOpen(false)}>Cancel</Button><Button loading={busy} onClick={addBen}>Add</Button></>}>
        <form onSubmit={addBen} className="space-y-4">
          <Field label="Name" required><Input autoFocus value={ben.name} onChange={(e) => setBen({ ...ben, name: e.target.value })} placeholder="e.g. Mrs. Comfort Ocloo" /></Field>
          <Field label="Relationship to the deceased">
            <Select value={ben.relationship} onChange={(e) => setBen({ ...ben, relationship: e.target.value })}>
              {['spouse', 'child', 'sibling', 'parent', 'grandchild', 'relative', 'other'].map((r) => <option key={r} value={r}>{RELATIONSHIP_LABEL[r]}</option>)}
            </Select>
          </Field>
        </form>
      </Modal>
    </div>
  )
}

function RepModal({ memorialId, value, onClose, onSaved }: { memorialId: string; value: Representative | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const isNew = value === 'new'
  const rep = value && value !== 'new' ? value : null
  const [f, setF] = useState({ full_name: '', phone: '', relationship: '', role: 'recorder' as 'recorder' | 'supervisor', pin: '', active: true })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [lastKey, setLastKey] = useState<string | null>(null)

  const key = value === 'new' ? 'new' : value?.id ?? null
  if (key !== lastKey) {
    setLastKey(key)
    setErr(null)
    setF(rep ? { full_name: rep.full_name, phone: rep.phone || '', relationship: rep.relationship || '', role: rep.role, pin: '', active: rep.active } : { full_name: '', phone: '', relationship: '', role: 'recorder', pin: '', active: true })
  }

  async function save(e?: FormEvent) {
    e?.preventDefault()
    setErr(null)
    if (!f.full_name.trim()) return setErr('Enter the representative name.')
    if ((isNew || f.pin) && !/^\d{4,6}$/.test(f.pin)) return setErr('PIN must be 4 to 6 digits.')
    setBusy(true)
    const { error } = isNew
      ? await supabase.rpc('create_representative', { p_memorial: memorialId, p_full_name: f.full_name, p_phone: f.phone, p_relationship: f.relationship, p_role: f.role, p_pin: f.pin })
      : await supabase.rpc('update_representative', { p_rep: rep!.id, p_full_name: f.full_name, p_phone: f.phone, p_relationship: f.relationship, p_role: f.role, p_active: f.active, p_pin: f.pin || null })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast(isNew ? 'Representative added.' : 'Representative updated.')
    onSaved()
  }

  return (
    <Modal open={!!value} onClose={onClose} title={isNew ? 'Add representative' : 'Edit representative'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => save()}>Save</Button></>}>
      <form onSubmit={save} className="space-y-4">
        {err && <Alert tone="error">{err}</Alert>}
        <Field label="Full name" required><Input autoFocus value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Relationship"><Input value={f.relationship} onChange={(e) => setF({ ...f, relationship: e.target.value })} placeholder="e.g. Eldest son" /></Field>
          <Field label="Phone"><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        </div>
        <Field label="Role">
          <Segmented className="flex w-full" value={f.role} onChange={(v) => setF({ ...f, role: v })} options={[{ value: 'recorder', label: 'Recorder' }, { value: 'supervisor', label: 'Supervisor' }]} />
        </Field>
        <Field label={isNew ? 'Booth PIN' : 'New PIN'} required={isNew} hint={isNew ? '4 to 6 digits. Share it privately with this person.' : 'Leave blank to keep the current PIN.'}>
          <Input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, '') })} placeholder="e.g. 4821" />
        </Field>
        {!isNew && (
          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-maroon-800" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
            Active (can sign in at the booth)
          </label>
        )}
      </form>
    </Modal>
  )
}
