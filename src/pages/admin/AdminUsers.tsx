import { useEffect, useMemo, useState } from 'react'
import { KeyRound, Search } from 'lucide-react'
import { Alert, Badge, Button, Card, Empty, Field, Input, Modal, PageLoader, useToast } from '../../components/ui'
import { PasswordInput } from '../../components/PasswordInput'
import { fmtDate } from '../../lib/format'
import { errMsg, supabase } from '../../lib/supabase'
import type { Profile } from '../../lib/types'

type Row = Profile & { memorials: { id: string; deceased_name: string; status: string }[] }

export default function AdminUsers() {
  const toast = useToast()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [reset, setReset] = useState<Row | null>(null)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase
      .from('profiles')
      .select('*, memorials!memorials_owner_id_fkey(id, deceased_name, status)')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(errMsg(error))
        setRows((data as Row[]) || [])
      })
  }, [])

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (rows || []).filter((r) => !s || [r.username, r.display_name, r.phone, ...r.memorials.map((m) => m.deceased_name)].some((v) => v && v.toLowerCase().includes(s)))
  }, [rows, q])

  async function doReset() {
    if (!reset) return
    if (pw.length < 8) return toast('Password must be at least 8 characters.', 'error')
    setBusy(true)
    const { error } = await supabase.rpc('admin_reset_password', { p_user: reset.id, p_password: pw })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    toast(`Password reset for @${reset.username}. Share it with them securely.`)
    setReset(null)
    setPw('')
  }

  if (error) return <Alert tone="error">{error}</Alert>
  if (!rows) return <PageLoader />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Family accounts</h1>
          <p className="mt-1 text-sm text-stone-500">Accounts sign in with a username only, so password resets are handled here.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search accounts" className="pl-9" />
        </div>
      </div>
      <Card bodyClass="p-0">
        {filtered.length === 0 ? <Empty title="No accounts found" /> : (
          <div className="overflow-x-auto">
            <table className="tt-table w-full">
              <thead><tr><th>Username</th><th>Name / phone</th><th>Role</th><th>Memorials</th><th>Joined</th><th className="text-right!">Actions</th></tr></thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="font-semibold">@{r.username}</td>
                    <td><p>{r.display_name || <span className="text-stone-300">-</span>}</p><p className="text-xs text-stone-500">{r.phone}</p></td>
                    <td>{r.role === 'admin' ? <Badge tone="maroon">Admin</Badge> : <Badge>Family</Badge>}</td>
                    <td className="max-w-xs">{r.memorials.length === 0 ? <span className="text-stone-400">None</span> : r.memorials.map((m) => <span key={m.id} className="mr-2 inline-block text-[13px]">{m.deceased_name} <span className="text-xs text-stone-400">({m.status})</span></span>)}</td>
                    <td className="whitespace-nowrap text-stone-500">{fmtDate(r.created_at)}</td>
                    <td className="text-right">{r.role !== 'admin' && <Button size="sm" variant="secondary" icon={<KeyRound className="h-3.5 w-3.5" />} onClick={() => setReset(r)}>Reset password</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Modal open={!!reset} onClose={() => setReset(null)} size="sm" title={`Reset password for @${reset?.username}`} footer={<><Button variant="secondary" onClick={() => setReset(null)}>Cancel</Button><Button loading={busy} onClick={doReset}>Reset password</Button></>}>
        <Field label="New password" hint="At least 8 characters. Share it with the family securely and ask them to change it.">
          <PasswordInput autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
      </Modal>
    </div>
  )
}
