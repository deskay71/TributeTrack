import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '../components/AppHeader'
import { PasswordInput } from '../components/PasswordInput'
import { Alert, Button, Card, Field, Input, useToast } from '../components/ui'
import { useAuth } from '../lib/auth'
import { errMsg, supabase } from '../lib/supabase'

export default function Account() {
  const { profile, refreshProfile, verifyPassword } = useAuth()
  const toast = useToast()
  const [info, setInfo] = useState({ display_name: profile?.display_name || '', phone: profile?.phone || '' })
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [busy, setBusy] = useState<'info' | 'pw' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function saveInfo(e: FormEvent) {
    e.preventDefault()
    setBusy('info')
    const { error } = await supabase.from('profiles').update({ display_name: info.display_name || null, phone: info.phone || null }).eq('id', profile!.id)
    setBusy(null)
    if (error) return toast(errMsg(error), 'error')
    await refreshProfile()
    toast('Profile updated.')
  }

  async function savePw(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (pw.next.length < 8) return setError('New password must be at least 8 characters.')
    if (pw.next !== pw.confirm) return setError('New passwords do not match.')
    setBusy('pw')
    try {
      if (!(await verifyPassword(pw.current))) throw new Error('Current password is incorrect.')
      const { error } = await supabase.auth.updateUser({ password: pw.next })
      if (error) throw error
      setPw({ current: '', next: '', confirm: '' })
      toast('Password changed.')
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="min-h-screen bg-ivory">
      <AppHeader />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
        <Link to={profile?.role === 'admin' ? '/admin' : '/app'} className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-maroon-800">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <h1 className="font-display text-2xl font-bold tracking-tight text-stone-900">Account</h1>
        <Card title="Profile" subtitle={`Signed in as @${profile?.username}`}>
          <form onSubmit={saveInfo} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Display name">
                <Input value={info.display_name} onChange={(e) => setInfo({ ...info, display_name: e.target.value })} />
              </Field>
              <Field label="Phone">
                <Input value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={busy === 'info'}>Save profile</Button>
            </div>
          </form>
        </Card>
        <Card title="Change password">
          <form onSubmit={savePw} className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}
            <Field label="Current password">
              <PasswordInput value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="New password">
                <PasswordInput value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" required />
              </Field>
              <Field label="Confirm new password">
                <PasswordInput value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" required />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={busy === 'pw'}>Update password</Button>
            </div>
          </form>
        </Card>
      </main>
    </div>
  )
}
