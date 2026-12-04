import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { PasswordInput } from '../components/PasswordInput'
import { Alert, Button, Field, Input } from '../components/ui'
import { useAuth } from '../lib/auth'
import { errMsg } from '../lib/supabase'

export default function Login() {
  const { signIn, profile } = useAuth()
  const nav = useNavigate()
  const loc = useLocation() as { state?: { from?: string } }
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (profile) return <Navigate to={profile.role === 'admin' ? '/admin' : '/app'} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const p = await signIn(username, password)
      const from = loc.state?.from
      nav(from && from !== '/login' ? from : p.role === 'admin' ? '/admin' : '/app', { replace: true })
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your family or administrator account."
      footer={
        <>
          New to TributeTrack?{' '}
          <Link to="/register" className="font-semibold text-maroon-800 hover:underline">
            Create a family account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Username">
          <Input autoFocus autoComplete="username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. asantefamily" required />
        </Field>
        <Field label="Password">
          <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" required />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Sign in
        </Button>
        <p className="text-center text-xs text-stone-500">Forgot your password? Contact the TributeTrack administrator to reset it.</p>
      </form>
    </AuthLayout>
  )
}
