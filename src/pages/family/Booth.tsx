import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Banknote,
  Ban,
  CheckCircle2,
  Download,
  Landmark,
  Lock,
  LogOut,
  Pause,
  Play,
  Printer,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Smartphone,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { LogoMark } from '../../components/Logo'
import { PinPad } from '../../components/PinPad'
import { PasswordInput } from '../../components/PasswordInput'
import { ReceiptPreview } from '../../components/Receipt'
import { Alert, Button, Field, Input, MethodBadge, Modal, PageLoader, Segmented, Select, cx, useToast } from '../../components/ui'
import { AmountToggle } from '../../components/AmountToggle'
import { FittedMoney } from '../../components/FittedMoney'
import { useAuth } from '../../lib/auth'
import { useAmountHidden } from '../../lib/useAmountHidden'
import { clearBoothBreak, clearBoothIdleLock, clearBoothLock, clearBoothSession, getBoothBreak, getBoothIdleLock, getBoothSession, getPrintPrefs, saveBoothSession, savePrintPrefs, setBoothBreak, setBoothIdleLock, setBoothLock, type PrintPrefs } from '../../lib/booth'
import { BANKS, CATEGORY_LABEL, MOMO_PROVIDERS, RELATIONSHIP_LABEL, VOID_REASONS, burialDays, deviceLabel, fmtTime, money, receiptNo, recipientLabel, todayKey } from '../../lib/format'
import { printDonationReceipts } from '../../lib/receipts'
import { downloadReceiptPdf } from '../../lib/downloadReceipt'
import { errMsg, photoUrl, supabase } from '../../lib/supabase'
import { useMemorialData } from '../../lib/useMemorial'
import type { BoothSession, BoothSessionToken, Donation, Method, Representative } from '../../lib/types'

const QUICK = [20, 50, 100, 200, 500, 1000]
const CATS = ['individual', 'family', 'group', 'church', 'company', 'association'] as const
const IDLE_MS = 5 * 60 * 1000

type FormState = {
  donor_name: string
  donor_phone: string
  donor_category: string
  affiliation: string
  recipientKey: string // 'family' | beneficiary id | 'other'
  other_name: string
  other_rel: string
  amount: string
  method: Method
  provider: string
  account_number: string
  transaction_id: string
  note: string
}
const blank = (): FormState => ({
  donor_name: '',
  donor_phone: '',
  donor_category: 'individual',
  affiliation: '',
  recipientKey: 'family',
  other_name: '',
  other_rel: 'relative',
  amount: '',
  method: 'cash',
  provider: '',
  account_number: '',
  transaction_id: '',
  note: '',
})

export default function Booth() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { verifyPassword } = useAuth()
  const data = useMemorialData(id)
  const { memorial, representatives, beneficiaries, donations, loading, error } = data

  const [session, setSession] = useState<BoothSessionToken | null>(() => (id ? getBoothSession(id) : null))
  const [checking, setChecking] = useState(true)
  const [endedNotice, setEndedNotice] = useState<string | null>(null)

  // lock this device into booth mode
  useEffect(() => {
    if (id) setBoothLock(id)
  }, [id])

  const endLocal = useCallback(
    (notice?: string) => {
      if (id) clearBoothSession(id)
      setSession(null)
      if (notice) setEndedNotice(notice)
    },
    [id],
  )

  // verify the stored session + heartbeat
  useEffect(() => {
    if (!session) {
      setChecking(false)
      return
    }
    let stop = false
    const beat = async () => {
      const { data: r, error: e } = await supabase.rpc('booth_heartbeat', { p_token: session.token })
      if (stop) return
      setChecking(false)
      if (e) return // network issue: keep session, retry later
      if (!(r as { active: boolean }).active) {
        const reason = (r as { reason?: string }).reason
        endLocal(reason === 'force_ended' ? 'Your session was ended by the family head.' : reason === 'timeout' ? 'Your session timed out. Please sign in again.' : 'Your booth session has ended.')
      }
    }
    beat()
    const t = setInterval(beat, 30000)
    return () => {
      stop = true
      clearInterval(t)
    }
  }, [session, endLocal])

  if (loading || checking) return <PageLoader label="Preparing the donation booth" />
  if (error || !memorial)
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <Alert tone="error">{error || 'Memorial not found'}</Alert>
      </div>
    )

  const exitBooth = async (password: string) => {
    const ok = await verifyPassword(password)
    if (!ok) return false
    if (session) await supabase.rpc('end_booth_session', { p_token: session.token })
    endLocal()
    clearBoothLock()
    nav(`/app/m/${memorial.id}`)
    return true
  }

  if (memorial.status !== 'approved') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory px-4">
        <div className="tt-card max-w-md p-8 text-center">
          <Lock className="mx-auto h-8 w-8 text-maroon-700" />
          <h1 className="mt-4 font-display text-xl font-bold">Booth unavailable</h1>
          <p className="mt-2 text-sm text-stone-500">This memorial is {memorial.status === 'pending' ? 'awaiting approval' : memorial.status}. Donations cannot be recorded right now.</p>
          <Button
            className="mt-6"
            variant="secondary"
            onClick={() => {
              clearBoothLock()
              nav(`/app/m/${memorial.id}`)
            }}
          >
            Back to dashboard
          </Button>
        </div>
      </div>
    )
  }

  return session ? (
    <BoothConsole
      key={session.session_id}
      data={data}
      session={session}
      onSignOut={async () => {
        await supabase.rpc('end_booth_session', { p_token: session.token })
        endLocal()
        toast('Signed out of the booth.')
      }}
      onSessionLost={(msg) => endLocal(msg)}
      onExit={exitBooth}
    />
  ) : (
    <OperatorSignIn
      memorialId={memorial.id}
      memorialName={memorial.deceased_name}
      photo={photoUrl(memorial.photo_path)}
      reps={representatives.filter((r) => r.active)}
      notice={endedNotice}
      onStarted={(s) => {
        saveBoothSession(s)
        setEndedNotice(null)
        setSession(s)
        data.reload()
      }}
      onExit={exitBooth}
      donationsToday={donations.filter((d) => d.status === 'valid' && d.created_at.slice(0, 10) === todayKey()).length}
      beneficiaries={beneficiaries.length}
    />
  )
}

/* ------------------------------------------------------------------ */
function ExitModal({ open, onClose, onExit }: { open: boolean; onClose: () => void; onExit: (pw: string) => Promise<boolean> }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Exit booth mode"
      subtitle="Enter the family account password to return to the full dashboard."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            loading={busy}
            onClick={async () => {
              setBusy(true)
              setErr(null)
              const ok = await onExit(pw)
              setBusy(false)
              if (!ok) setErr('Incorrect password.')
            }}
          >
            Unlock and exit
          </Button>
        </>
      }
    >
      {err && <Alert tone="error" className="mb-4">{err}</Alert>}
      <Field label="Account password">
        <PasswordInput autoFocus value={pw} onChange={(e) => setPw(e.target.value)} />
      </Field>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
function OperatorSignIn({
  memorialId,
  memorialName,
  photo,
  reps,
  notice,
  onStarted,
  onExit,
  donationsToday,
  beneficiaries,
}: {
  memorialId: string
  memorialName: string
  photo: string | null
  reps: Representative[]
  notice: string | null
  onStarted: (s: BoothSessionToken) => void
  onExit: (pw: string) => Promise<boolean>
  donationsToday: number
  beneficiaries: number
}) {
  const [rep, setRep] = useState<Representative | null>(null)
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [exitOpen, setExitOpen] = useState(false)

  async function start() {
    if (!rep || busy) return
    setBusy(true)
    setErr(null)
    const { data, error } = await supabase.rpc('start_booth_session', { p_memorial: memorialId, p_rep: rep.id, p_pin: pin, p_device: deviceLabel() })
    setBusy(false)
    setPin('')
    if (error) return setErr(errMsg(error))
    const r = data as { ok: boolean; error?: string; session_id: string; token: string; rep_id: string; rep_name: string; rep_role: 'recorder' | 'supervisor' }
    if (!r.ok) return setErr(r.error || 'Unable to start the session.')
    onStarted({ session_id: r.session_id, token: r.token, rep_id: r.rep_id, rep_name: r.rep_name, rep_role: r.rep_role, memorial_id: memorialId })
  }

  return (
    <div className="min-h-screen bg-ivory">
      <header className="flex h-16 items-center justify-between border-b border-stone-200 bg-white px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <LogoMark size={30} />
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase">Donation booth</p>
            <p className="font-serif text-[15px] leading-tight text-maroon-900">{memorialName}</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" icon={<Lock className="h-4 w-4" />} onClick={() => setExitOpen(true)}>Exit booth</Button>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col items-center px-4 py-10">
        {photo && <img src={photo} alt="" className="h-24 w-24 rounded-full object-cover object-top shadow-lg ring-4 ring-white" />}
        <h1 className="mt-5 text-center font-display text-2xl font-bold text-stone-900">{rep ? `Enter PIN for ${rep.full_name}` : 'Who is recording donations?'}</h1>
        <p className="mt-1.5 text-center text-sm text-stone-500">{rep ? 'Your 4 to 6 digit booth PIN.' : 'Any representative can record here, and multiple recorders can work at the same time to keep the queue moving. Every entry is logged under your name.'}</p>

        {notice && <Alert tone="warn" className="mt-6 w-full max-w-md">{notice}</Alert>}
        {err && <Alert tone="error" className="mt-6 w-full max-w-md">{err}</Alert>}

        {!rep ? (
          reps.length === 0 ? (
            <div className="tt-card mt-8 w-full max-w-md p-6 text-center">
              <UsersRound className="mx-auto h-8 w-8 text-maroon-700" />
              <p className="mt-3 font-semibold">No representatives yet</p>
              <p className="mt-1 text-sm text-stone-500">Exit the booth and add representatives with PINs under Team and recipients.</p>
            </div>
          ) : (
            <div className="mt-8 grid w-full gap-3 sm:grid-cols-2">
              {reps.map((r) => (
                <button key={r.id} onClick={() => { setRep(r); setErr(null) }} className="tt-card flex cursor-pointer items-center gap-4 p-4 text-left transition hover:border-maroon-300 hover:shadow-lg active:scale-[0.99]">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-maroon-800 font-display text-base font-bold text-gold-300">
                    {r.full_name.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-stone-900">{r.full_name}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
                      {r.role === 'supervisor' ? <ShieldCheck className="h-3.5 w-3.5 text-gold-700" /> : <UserRound className="h-3.5 w-3.5" />}
                      {r.role === 'supervisor' ? 'Supervisor' : 'Recorder'}{r.relationship ? ` \u00B7 ${r.relationship}` : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="mt-8 w-full">
            <PinPad value={pin} onChange={setPin} onSubmit={start} disabled={busy} />
            <div className="mt-6 text-center">
              <button onClick={() => { setRep(null); setPin(''); setErr(null) }} className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-stone-500 hover:text-maroon-800">
                <ArrowLeft className="h-4 w-4" /> Choose a different person
              </button>
            </div>
          </div>
        )}

        <p className="mt-12 text-xs text-stone-400">
          {donationsToday} donations recorded today &middot; {beneficiaries} named recipients &middot; Device {deviceLabel()}
        </p>
      </main>
      <ExitModal open={exitOpen} onClose={() => setExitOpen(false)} onExit={onExit} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
function BoothConsole({
  data,
  session,
  onSignOut,
  onSessionLost,
  onExit,
}: {
  data: ReturnType<typeof useMemorialData>
  session: BoothSessionToken
  onSignOut: () => void
  onSessionLost: (msg: string) => void
  onExit: (pw: string) => Promise<boolean>
}) {
  const { memorial, beneficiaries, donations, sessions } = data
  const { hidden } = useAmountHidden()
  const m = memorial!
  const toast = useToast()
  const [f, setF] = useState<FormState>(blank)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [last, setLast] = useState<Donation | null>(null)
  const [prefs, setPrefs] = useState<PrintPrefs>(getPrintPrefs)
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [voiding, setVoiding] = useState<Donation | null>(null)
  const [voidReason, setVoidReason] = useState('')
  // duplicate-entry warning: same donor + amount + method recorded today
  const [duplicate, setDuplicate] = useState<Donation | null>(null)
  // supervisor ending another recorder's session
  const [ending, setEnding] = useState<BoothSession | null>(null)
  const [endingBusy, setEndingBusy] = useState(false)
  // break / handover mode: recording locked until the PIN is entered again
  const [breakMode, setBreakMode] = useState(() => (session.memorial_id ? getBoothBreak(session.memorial_id) : false))
  const [breakPin, setBreakPin] = useState('')
  const [breakBusy, setBreakBusy] = useState(false)
  const [breakErr, setBreakErr] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  // idle re-lock: after 5 minutes with no user activity, the PIN screen
  // appears again. The session itself stays active — entering the PIN
  // resumes it for the same recorder (no exit, no operator switch).
  const [locked, setLocked] = useState(() => (session.memorial_id ? getBoothIdleLock(session.memorial_id) : false))
  const [lockPin, setLockPin] = useState('')
  const [lockBusy, setLockBusy] = useState(false)
  const [lockErr, setLockErr] = useState<string | null>(null)
  const idleTimer = useRef<number | undefined>(undefined)
  const armIdle = useCallback(() => {
    window.clearTimeout(idleTimer.current)
    idleTimer.current = window.setTimeout(() => {
      setLocked(true)
      if (session.memorial_id) setBoothIdleLock(session.memorial_id)
    }, IDLE_MS)
  }, [session.memorial_id])
  useEffect(() => {
    armIdle()
    const events = ['pointerdown', 'keydown', 'touchstart']
    const onActivity = () => armIdle()
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }))
    return () => {
      window.clearTimeout(idleTimer.current)
      events.forEach((ev) => window.removeEventListener(ev, onActivity))
    }
  }, [armIdle])

  async function unlock(pin: string) {
    if (!pin || lockBusy) return
    setLockBusy(true)
    setLockErr(null)
    const { data, error } = await supabase.rpc('verify_booth_pin', { p_token: session.token, p_pin: pin })
    setLockBusy(false)
    if (error) {
      if (/SESSION_ENDED/.test(error.message)) {
        onSessionLost(errMsg(error))
        return
      }
      setLockErr(errMsg(error))
      return
    }
    const r = data as { ok: boolean; error?: string }
    if (!r.ok) return setLockErr(r.error || 'Incorrect PIN.')
    setLockPin('')
    if (session.memorial_id) clearBoothIdleLock(session.memorial_id)
    setLocked(false)
    armIdle()
  }

  // break / handover mode: put the booth on break (recording locks), resume
  // with the PIN. Auto-resumes after 15 minutes so the booth is never stuck.
  const BREAK_MS = 15 * 60 * 1000
  useEffect(() => {
    if (!breakMode) return
    const t = window.setTimeout(() => resumeBreak(true), BREAK_MS)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [breakMode])

  function startBreak() {
    setBreakMode(true)
    setBreakPin('')
    setBreakErr(null)
    if (session.memorial_id) setBoothBreak(session.memorial_id)
  }

  async function resumeBreak(auto = false) {
    if (!breakMode || breakBusy) return
    if (!auto) {
      if (!breakPin) return
      setBreakBusy(true)
      setBreakErr(null)
      const { data, error } = await supabase.rpc('verify_booth_pin', { p_token: session.token, p_pin: breakPin })
      setBreakBusy(false)
      if (error) {
        if (/SESSION_ENDED/.test(error.message)) {
          onSessionLost(errMsg(error))
          return
        }
        setBreakErr(errMsg(error))
        return
      }
      const r = data as { ok: boolean; error?: string }
      if (!r.ok) return setBreakErr(r.error || 'Incorrect PIN.')
      setBreakPin('')
    }
    if (session.memorial_id) clearBoothBreak(session.memorial_id)
    setBreakMode(false)
    setBreakErr(null)
    armIdle()
  }

  const mine = useMemo(() => donations.filter((d) => d.session_id === session.session_id), [donations, session.session_id])
  const mineTotal = mine.filter((d) => d.status === 'valid').reduce((a, b) => a + b.amount, 0)
  // supervisors oversee the whole booth: every donation recorded today,
  // across all recorders' sessions, so any entry can be voided
  const boothDonations = useMemo(() => donations.filter((d) => d.created_at.slice(0, 10) === todayKey()), [donations])
  // per-recorder stats for the booth today (count, valid total, voids)
  const recorderStats = useMemo(() => {
    const map = new Map<string, { count: number; total: number; voids: number }>()
    for (const d of boothDonations) {
      const key = d.rep_name || 'Booth'
      const e = map.get(key) ?? { count: 0, total: 0, voids: 0 }
      e.count += 1
      if (d.status === 'valid') e.total += Number(d.amount)
      else e.voids += 1
      map.set(key, e)
    }
    return [...map.entries()].map(([name, s]) => ({ name, ...s }))
  }, [boothDonations])
  // active booth sessions (for supervisor oversight and force-end)
  const activeSessions = useMemo(
    () => sessions.filter((s) => !s.ended_at && Date.now() - new Date(s.last_seen_at).getTime() < 10 * 60 * 1000),
    [sessions],
  )
  const outsideWindow = !burialDays(m).includes(todayKey())

  const knownDonors = useMemo(() => {
    const map = new Map<string, Donation>()
    for (const d of donations) if (!map.has(d.donor_name.toLowerCase())) map.set(d.donor_name.toLowerCase(), d)
    return map
  }, [donations])
  const affiliations = useMemo(() => Array.from(new Set(donations.map((d) => d.affiliation).filter(Boolean))) as string[], [donations])

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((p) => ({ ...p, [k]: v }))

  function onDonorName(v: string) {
    const known = knownDonors.get(v.trim().toLowerCase())
    setF((p) => ({
      ...p,
      donor_name: v,
      donor_phone: p.donor_phone || (known?.donor_phone ?? ''),
      affiliation: p.affiliation || (known?.affiliation ?? ''),
      donor_category: known && p.donor_category === 'individual' ? known.donor_category : p.donor_category,
    }))
  }

  function recipient(): { type: string; name: string | null } {
    if (f.recipientKey === 'family') return { type: 'family', name: null }
    if (f.recipientKey === 'other') return { type: f.other_rel || 'other', name: f.other_name.trim() || null }
    const b = beneficiaries.find((x) => x.id === f.recipientKey)
    return b ? { type: b.relationship, name: b.name } : { type: 'family', name: null }
  }

  async function submit(e: FormEvent, print: boolean) {
    e.preventDefault()
    setErr(null)
    const amount = Number(f.amount)
    if (!f.donor_name.trim()) return setErr('Enter the donor or group name.')
    if (!amount || amount <= 0) return setErr('Enter a valid amount.')
    if (f.recipientKey === 'other' && !f.other_name.trim()) return setErr('Enter the name of the person the donation is for.')
    if (f.method !== 'cash') {
      if (!f.provider) return setErr(f.method === 'momo' ? 'Select the Mobile Money network.' : 'Select the bank.')
      if (!f.account_number.trim()) return setErr(f.method === 'momo' ? 'Enter the MoMo number the money was sent from.' : 'Enter the account number the money was sent from.')
      if (!f.transaction_id.trim()) return setErr('Enter the transaction ID.')
    }
    const r = recipient()
    // duplicate-entry warning: same donor + amount + method recorded today
    const dup = donations.find(
      (d) => d.status === 'valid' && d.created_at.slice(0, 10) === todayKey() &&
        d.donor_name.trim().toLowerCase() === f.donor_name.trim().toLowerCase() &&
        Number(d.amount) === amount && d.method === f.method,
    )
    if (dup) return setDuplicate(dup)
    await recordAnyway(r.type, r.name, amount, print)
  }

  async function recordAnyway(recipientType: string, recipientName: string | null, amount: number, print: boolean) {
    setBusy(true)
    setErr(null)
    const { data: row, error } = await supabase.rpc('record_donation', {
      p_token: session.token,
      p_donor_name: f.donor_name,
      p_donor_phone: f.donor_phone,
      p_donor_category: f.donor_category,
      p_affiliation: f.affiliation,
      p_recipient_type: recipientType,
      p_recipient_name: recipientName,
      p_amount: amount,
      p_method: f.method,
      p_provider: f.provider || null,
      p_account_number: f.account_number || null,
      p_transaction_id: f.transaction_id || null,
      p_note: f.note || null,
    })
    setBusy(false)
    if (error) {
      const msg = errMsg(error)
      if (/SESSION_ENDED/.test(error.message)) return onSessionLost(msg)
      return setErr(msg)
    }
    const d = { ...(row as Donation), amount: Number((row as Donation).amount) }
    setLast(d)
    setF(blank())
    if (print && prefs.autoPrint) printDonationReceipts(m, [d], session.rep_name)
    setTimeout(() => nameRef.current?.focus(), 50)
  }

  async function doVoid() {
    if (!voiding) return
    const reason = VOID_REASONS.find((r) => r.value === voidReason)?.label || voidReason
    const { error } = await supabase.rpc('void_donation', { p_donation: voiding.id, p_reason: reason, p_token: session.token })
    if (error) return toast(errMsg(error), 'error')
    toast(`Receipt ${receiptNo(voiding.receipt_no)} voided.`)
    setVoiding(null)
    setVoidReason('')
    data.reload()
  }

  async function endSession() {
    if (!ending) return
    setEndingBusy(true)
    const { data, error } = await supabase.rpc('supervisor_end_session', { p_token: session.token, p_session_id: ending.id })
    setEndingBusy(false)
    if (error) {
      if (/SESSION_ENDED/.test(error.message)) {
        onSessionLost(errMsg(error))
        return
      }
      toast(errMsg(error), 'error')
      return
    }
    const r = data as { ok: boolean; error?: string; rep_name?: string }
    if (!r.ok) return toast(r.error || 'Could not end that session.', 'error')
    toast(`${r.rep_name || 'Recorder'}'s session ended.`)
    setEnding(null)
    data.reload()
  }

  const methodOptions = [
    { value: 'cash' as Method, label: <span className="inline-flex items-center gap-2"><Banknote className="h-4.5 w-4.5" />Cash</span> },
    { value: 'momo' as Method, label: <span className="inline-flex items-center gap-2"><Smartphone className="h-4.5 w-4.5" />MoMo</span> },
    { value: 'bank' as Method, label: <span className="inline-flex items-center gap-2"><Landmark className="h-4.5 w-4.5" />Bank</span> },
  ]

  return (
    <div className="min-h-screen bg-stone-100">
      {/* top bar */}
      <header className="sticky top-0 z-30 bg-maroon-950 text-white shadow-lg">
        <div className="flex h-16 items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="hidden shrink-0 min-[400px]:block"><LogoMark size={30} tone="light" /></span>
            <div className="min-w-0">
              <p className="truncate font-serif text-[15px] leading-tight text-gold-300">{m.deceased_name}</p>
              <p className="flex items-center gap-1.5 truncate text-xs text-white/70">
                <span className="tt-live-dot inline-block h-1.5 w-1.5 rounded-full bg-green-400" />
                {session.rep_name} &middot; {session.rep_role === 'supervisor' ? 'Supervisor' : 'Recorder'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            <div className="mr-2 hidden text-right md:block">
              <p className="text-[10px] font-semibold tracking-wider text-white/50 uppercase">My session</p>
              <p className="text-sm font-bold">{mine.filter((d) => d.status === 'valid').length} &middot; <FittedMoney value={mineTotal} currency={m.currency} maxPx={14} hidden={hidden} /></p>
            </div>
            <AmountToggle />
            <button onClick={() => setPrefsOpen(true)} className="cursor-pointer rounded-lg p-2 sm:p-2.5 text-white/80 hover:bg-white/10" aria-label="Printer settings"><Settings2 className="h-5 w-5" /></button>
            <button onClick={() => data.reload()} className="hidden cursor-pointer rounded-lg p-2.5 text-white/80 hover:bg-white/10 sm:block" aria-label="Refresh"><RefreshCw className="h-5 w-5" /></button>
            <button onClick={() => (breakMode ? resumeBreak(false) : startBreak())} className="cursor-pointer rounded-lg p-2 sm:p-2.5 text-white/80 hover:bg-white/10" aria-label={breakMode ? 'Resume recording' : 'Put booth on break'} title={breakMode ? 'Resume recording (PIN required)' : 'Cover break'}>
              {breakMode ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
            </button>
            <Button size="sm" variant="gold" onClick={onSignOut} icon={<LogOut className="h-4 w-4" />}>
              <span className="hidden sm:inline">Switch operator</span>
              <span className="sm:hidden">Sign out</span>
            </Button>
            <button onClick={() => setExitOpen(true)} className="cursor-pointer rounded-lg p-2 sm:p-2.5 text-white/80 hover:bg-white/10" aria-label="Exit booth"><Lock className="h-5 w-5" /></button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[1fr_380px]">
        <form onSubmit={(e) => submit(e, true)} className="space-y-4">
          {outsideWindow && (
            <Alert tone="info">Today is outside the scheduled burial dates. Donations will still be recorded with today&apos;s date.</Alert>
          )}
          {err && <Alert tone="error">{err}</Alert>}

          <section className="tt-card space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-bold text-stone-900">Donor</h2>
              <span className="text-xs text-stone-400">Next receipt No. {receiptNo(m.receipt_seq + 1)}</span>
            </div>
            <Field label="Donor or group name" required>
              <Input ref={nameRef} autoFocus list="tt-donors" value={f.donor_name} onChange={(e) => onDonorName(e.target.value)} placeholder="e.g. Mr. Kwame Boateng or Presby Men's Fellowship" className="h-12 text-base" autoComplete="off" />
              <datalist id="tt-donors">
                {Array.from(knownDonors.values()).slice(0, 200).map((d) => <option key={d.id} value={d.donor_name} />)}
              </datalist>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Donor phone number" hint="Used for thank-you calls after the funeral.">
                <Input type="tel" inputMode="tel" value={f.donor_phone} onChange={(e) => set('donor_phone', e.target.value)} placeholder="e.g. 024 123 4567" className="h-12 text-base" />
              </Field>
              <Field label="Group, organisation or source" hint="Optional. e.g. church, workplace, association.">
                <Input list="tt-affiliations" value={f.affiliation} onChange={(e) => set('affiliation', e.target.value)} placeholder="Optional" className="h-12 text-base" />
                <datalist id="tt-affiliations">{affiliations.map((a) => <option key={a} value={a} />)}</datalist>
              </Field>
            </div>
            <div>
              <p className="tt-label">Donor type</p>
              <div className="flex flex-wrap gap-2">
                {CATS.map((c) => (
                  <button type="button" key={c} onClick={() => set('donor_category', c)} className={cx('cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition', f.donor_category === c ? 'border-maroon-800 bg-maroon-800 text-white' : 'border-stone-300 bg-white text-stone-600 hover:border-maroon-300')}>
                    {CATEGORY_LABEL[c].split(' /')[0]}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="tt-card space-y-4 p-4 sm:p-5">
            <h2 className="font-display text-[15px] font-bold text-stone-900">Donation is for</h2>
            <div className="flex flex-wrap gap-2">
              {[{ id: 'family', label: 'Entire Family' }, ...beneficiaries.map((b) => ({ id: b.id, label: `${b.name} (${RELATIONSHIP_LABEL[b.relationship] || b.relationship})` })), { id: 'other', label: 'Someone else' }].map((o) => (
                <button type="button" key={o.id} onClick={() => set('recipientKey', o.id)} className={cx('cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-semibold transition', f.recipientKey === o.id ? 'border-maroon-800 bg-maroon-50 text-maroon-900 ring-2 ring-maroon-800/15' : 'border-stone-300 bg-white text-stone-700 hover:border-maroon-300')}>
                  {o.label}
                </button>
              ))}
            </div>
            {f.recipientKey === 'other' && (
              <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
                <Field label="Name of recipient" required>
                  <Input value={f.other_name} onChange={(e) => set('other_name', e.target.value)} placeholder="e.g. Mrs. Akua Asante" className="h-12 text-base" />
                </Field>
                <Field label="Relationship">
                  <Select value={f.other_rel} onChange={(e) => set('other_rel', e.target.value)} className="h-12 text-base">
                    {['spouse', 'child', 'sibling', 'parent', 'grandchild', 'relative', 'other'].map((r) => <option key={r} value={r}>{RELATIONSHIP_LABEL[r]}</option>)}
                  </Select>
                </Field>
              </div>
            )}
          </section>

          <section className="tt-card space-y-4 p-4 sm:p-5">
            <h2 className="font-display text-[15px] font-bold text-stone-900">Amount and payment</h2>
            <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
              <Field label={`Amount (${m.currency === 'GHS' ? 'GH\u20B5' : m.currency})`} required>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-display text-xl font-bold text-stone-400">{m.currency === 'GHS' ? 'GH\u20B5' : m.currency}</span>
                  <Input type="number" inputMode="decimal" step="0.01" min="0" value={f.amount} onChange={(e) => set('amount', e.target.value)} placeholder="0.00" className="h-16 pl-16 font-display text-3xl font-bold tabular-nums" />
                </div>
              </Field>
              <div className="flex flex-wrap gap-2">
                {QUICK.map((q) => (
                  <button type="button" key={q} onClick={() => set('amount', String(q))} className={cx('h-11 min-w-[64px] cursor-pointer rounded-lg border px-3 text-sm font-bold tabular-nums transition', Number(f.amount) === q ? 'border-maroon-800 bg-maroon-800 text-white' : 'border-stone-300 bg-white text-stone-700 hover:border-maroon-300')}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <Segmented size="lg" className="flex w-full" value={f.method} onChange={(v) => setF((p) => ({ ...p, method: v, provider: '', account_number: '', transaction_id: '' }))} options={methodOptions} />
            {f.method !== 'cash' && (
              <div className="grid gap-4 rounded-xl border border-gold-300/60 bg-amber-50/40 p-4 sm:grid-cols-3">
                <Field label={f.method === 'momo' ? 'Network' : 'Bank'} required>
                  <Select value={f.provider} onChange={(e) => set('provider', e.target.value)} className="h-12">
                    <option value="">Select</option>
                    {(f.method === 'momo' ? MOMO_PROVIDERS : BANKS).map((p) => <option key={p}>{p}</option>)}
                  </Select>
                </Field>
                <Field label={f.method === 'momo' ? 'Sent from (MoMo number)' : 'Sent from (account number)'} required>
                  <Input inputMode="numeric" value={f.account_number} onChange={(e) => set('account_number', e.target.value)} className="h-12" placeholder={f.method === 'momo' ? '024 000 0000' : 'Account number'} />
                </Field>
                <Field label="Transaction ID" required>
                  <Input value={f.transaction_id} onChange={(e) => set('transaction_id', e.target.value)} className="h-12" placeholder="From the payment message" />
                </Field>
              </div>
            )}
            <Field label="Note (optional)">
              <Input value={f.note} onChange={(e) => set('note', e.target.value)} placeholder="Internal note, not printed" />
            </Field>
          </section>

          <div className="sticky bottom-0 z-20 -mx-3 flex flex-col gap-2 border-t border-stone-200 bg-stone-100/95 px-3 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:rounded-2xl sm:border sm:bg-white sm:p-3 sm:shadow-lg">
            <div className="hidden flex-1 items-center px-2 text-sm text-stone-500 sm:flex">
              {f.amount && Number(f.amount) > 0 ? <span>Recording <b className="text-stone-900">{hidden ? 'GH₵••••••' : money(Number(f.amount), m.currency)}</b>{f.donor_name ? <> from <b className="text-stone-900">{f.donor_name}</b></> : null}</span> : 'Fill in the donor and amount.'}
            </div>
            <Button type="button" variant="secondary" size="xl" disabled={busy} onClick={(e) => submit(e as unknown as FormEvent, false)}>Record only</Button>
            <Button type="submit" size="xl" loading={busy} icon={<Printer className="h-5 w-5" />}>{prefs.autoPrint ? 'Record and print' : 'Record donation'}</Button>
          </div>
        </form>

        {/* side panel */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          {last && (
            <div className="tt-card tt-fade-up overflow-hidden">
              <div className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" /> Receipt {receiptNo(last.receipt_no)} recorded
              </div>
              <div className="p-4">
                <ReceiptPreview width={346} memorial={m} donation={last} mono={prefs.mono} />
                <div className="mt-3 flex gap-2">
                  <Button className="flex-1" variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => printDonationReceipts(m, [last], session.rep_name)}>Print</Button>
                  <Button className="flex-1" variant="secondary" icon={<Download className="h-4 w-4" />} onClick={() => downloadReceiptPdf(m, last)}>Download PDF</Button>
                </div>
              </div>
            </div>
          )}
          {session.rep_role === 'supervisor' ? (
            <>
            <div className="tt-card">
              <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
                <h3 className="font-display text-sm font-bold">Booth donations</h3>
                <span className="text-xs text-stone-500">{boothDonations.length} entries today</span>
              </div>
              {recorderStats.length > 0 && (
                <div className="flex flex-wrap gap-2 border-b border-stone-100 px-4 py-3">
                  {recorderStats.map((s) => (
                    <div key={s.name} className="flex min-w-0 items-center gap-2 rounded-lg bg-stone-50 px-2.5 py-1.5">
                      <span className="truncate text-xs font-semibold text-stone-700">{s.name}</span>
                      <span className="text-xs text-stone-400">{s.count} · <FittedMoney value={s.total} currency={m.currency} maxPx={13} minPx={8} hidden={hidden} />{s.voids > 0 ? ` · ${s.voids} voided` : ''}</span>
                    </div>
                  ))}
                </div>
              )}
              {boothDonations.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-stone-500">No donations recorded at the booth today yet.</p>
              ) : (
                <ul className="max-h-[480px] divide-y divide-stone-100 overflow-y-auto">
                  {boothDonations.map((d) => (
                    <li key={d.id} className={cx('flex items-center gap-3 px-4 py-3', d.status === 'void' && 'opacity-50')}>
                      <div className="min-w-0 flex-1">
                        <p className={cx('truncate text-sm font-semibold', d.status === 'void' && 'line-through')}>{d.donor_name}</p>
                        <p className="flex items-center gap-1.5 text-xs text-stone-500">No. {receiptNo(d.receipt_no)} &middot; {fmtTime(d.created_at)} &middot; <MethodBadge method={d.method} /></p>
                        <p className="truncate text-xs text-stone-400">To: {recipientLabel(d)}</p>
                        <p className="truncate text-xs text-stone-400">Recorded by {d.rep_name || 'booth'}</p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-sm font-bold"><FittedMoney value={d.amount} currency={m.currency} maxPx={16} minPx={8} hidden={hidden} /></p>
                        <div className="mt-1 flex justify-end gap-1">
                          <button onClick={() => downloadReceiptPdf(m, d)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-100 hover:text-maroon-800" aria-label="Download PDF"><Download className="h-4 w-4" /></button>
                          <button onClick={() => printDonationReceipts(m, [d], session.rep_name)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-100 hover:text-maroon-800" aria-label="Reprint"><Printer className="h-4 w-4" /></button>
                          {d.status === 'valid' && (
                            <button onClick={() => setVoiding(d)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-700" aria-label="Void"><Ban className="h-4 w-4" /></button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {session.rep_role === 'supervisor' && (
              <div className="tt-card">
                <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
                  <h3 className="font-display text-sm font-bold">Recorders on duty</h3>
                  <span className="text-xs text-stone-500">{activeSessions.length} active</span>
                </div>
                {activeSessions.filter((s) => s.id !== session.session_id).length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-stone-500">No other active booth sessions right now.</p>
                ) : (
                  <ul className="divide-y divide-stone-100">
                    {activeSessions
                      .filter((s) => s.id !== session.session_id)
                      .map((s) => (
                        <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-stone-900">{s.rep_name}</p>
                            <p className="truncate text-xs text-stone-500">{s.rep_role === 'supervisor' ? 'Supervisor' : 'Recorder'} · {s.device_label || 'device'} · since {fmtTime(s.started_at)}</p>
                          </div>
                          <button onClick={() => setEnding(s)} className="shrink-0 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-50">End session</button>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            )}
            </>
          ) : (
            <div className="tt-card">
              <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
                <h3 className="font-display text-sm font-bold">This session</h3>
                <span className="text-xs text-stone-500">{mine.length} entries</span>
              </div>
              {mine.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-stone-500">Donations you record will appear here.</p>
              ) : (
                <ul className="max-h-[480px] divide-y divide-stone-100 overflow-y-auto">
                  {mine.map((d) => (
                    <li key={d.id} className={cx('flex items-center gap-3 px-4 py-3', d.status === 'void' && 'opacity-50')}>
                      <div className="min-w-0 flex-1">
                        <p className={cx('truncate text-sm font-semibold', d.status === 'void' && 'line-through')}>{d.donor_name}</p>
                        <p className="flex items-center gap-1.5 text-xs text-stone-500">No. {receiptNo(d.receipt_no)} &middot; {fmtTime(d.created_at)} &middot; <MethodBadge method={d.method} /></p>
                        <p className="truncate text-xs text-stone-400">To: {recipientLabel(d)}</p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-sm font-bold"><FittedMoney value={d.amount} currency={m.currency} maxPx={16} minPx={8} hidden={hidden} /></p>
                        <div className="mt-1 flex justify-end gap-1">
                          <button onClick={() => downloadReceiptPdf(m, d)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-100 hover:text-maroon-800" aria-label="Download PDF"><Download className="h-4 w-4" /></button>
                          <button onClick={() => printDonationReceipts(m, [d], session.rep_name)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-100 hover:text-maroon-800" aria-label="Reprint"><Printer className="h-4 w-4" /></button>
                          {session.rep_role === 'supervisor' && d.status === 'valid' && (
                            <button onClick={() => setVoiding(d)} className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-700" aria-label="Void"><Ban className="h-4 w-4" /></button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <Link to="#" onClick={(e) => { e.preventDefault(); setExitOpen(true) }} className="block text-center text-xs text-stone-400 hover:text-stone-600">Exit booth mode (family head password required)</Link>
        </aside>
      </div>

      <Modal open={prefsOpen} onClose={() => setPrefsOpen(false)} title="Printer settings" subtitle="Saved on this device." footer={<Button onClick={() => setPrefsOpen(false)}>Done</Button>}>
        <div className="space-y-5">
          <Field label="Paper orientation" hint="Most portable printers feed A7 cards in portrait. Choose portrait to rotate the receipt automatically.">
            <Segmented className="flex w-full" value={prefs.orientation} onChange={(v) => { const p = { ...prefs, orientation: v }; setPrefs(p); savePrintPrefs(p) }} options={[{ value: 'A7-landscape', label: 'A7 landscape (105 x 74 mm)' }, { value: 'A7-portrait', label: 'A7 portrait feed' }]} />
          </Field>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-maroon-800" checked={prefs.mono} onChange={(e) => { const p = { ...prefs, mono: e.target.checked }; setPrefs(p); savePrintPrefs(p) }} />
            <span><span className="block text-sm font-semibold">Monochrome (thermal printers)</span><span className="text-xs text-stone-500">Prints in high-contrast black and white.</span></span>
          </label>
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-maroon-800" checked={prefs.autoPrint} onChange={(e) => { const p = { ...prefs, autoPrint: e.target.checked }; setPrefs(p); savePrintPrefs(p) }} />
            <span><span className="block text-sm font-semibold">Open print dialog after recording</span><span className="text-xs text-stone-500">Turn off if you prefer to print from the session list.</span></span>
          </label>
          <Alert tone="info">In the print dialog, select your portable printer, set paper size to A7 (or 74 x 105 mm), margins to None, and scale to 100%.</Alert>
        </div>
      </Modal>

      <Modal open={!!voiding} onClose={() => setVoiding(null)} size="sm" title={`Void receipt ${voiding ? receiptNo(voiding.receipt_no) : ''}`} subtitle="The record is kept and marked void in all reports." footer={<><Button variant="secondary" onClick={() => setVoiding(null)}>Cancel</Button><Button variant="danger" disabled={!voidReason} onClick={doVoid}>Void donation</Button></>}>
        <Field label="Reason" required hint="A standard reason keeps the records consistent across all reports.">
          <Select value={voidReason} onChange={(e) => setVoidReason(e.target.value)} className="h-12">
            <option value="">Select a reason</option>
            {VOID_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </Select>
        </Field>
      </Modal>

      <Modal open={!!ending} onClose={() => setEnding(null)} size="sm" title="End recorder session" subtitle="This ends the recorder's booth session. Their recorded donations stay in the records." footer={<><Button variant="secondary" onClick={() => setEnding(null)}>Cancel</Button><Button variant="danger" loading={endingBusy} onClick={endSession}>End session</Button></>}>
        <p className="text-sm text-stone-600">End the active booth session for <b>{ending?.rep_name}</b>? Other recorders keep recording.</p>
      </Modal>

      <Modal open={!!duplicate} onClose={() => setDuplicate(null)} size="sm" title="Possible duplicate" subtitle="A very similar donation was just recorded." footer={<><Button variant="secondary" onClick={() => setDuplicate(null)}>Cancel</Button><Button variant="danger" onClick={() => { setDuplicate(null); const r = recipient(); void recordAnyway(r.type, r.name, Number(f.amount), true) }}>Record anyway</Button></>}>
        <Alert tone="warn">
          <b>{duplicate?.donor_name}</b> · {duplicate ? (hidden ? 'GH₵••••••' : money(duplicate.amount, m.currency)) : ''} via {duplicate?.method === 'cash' ? 'Cash' : duplicate?.method === 'momo' ? 'MoMo' : 'Bank'} was already recorded as receipt <b>{duplicate ? receiptNo(duplicate.receipt_no) : ''}</b>. Record this one anyway?
        </Alert>
      </Modal>

      {locked && (
        <IdleLockScreen
          repName={session.rep_name}
          role={session.rep_role}
          pin={lockPin}
          setPin={setLockPin}
          busy={lockBusy}
          err={lockErr}
          onSubmit={unlock}
          onExit={onExit}
        />
      )}
      {breakMode && (
        <IdleLockScreen
          repName={session.rep_name}
          role={session.rep_role}
          pin={breakPin}
          setPin={setBreakPin}
          busy={breakBusy}
          err={breakErr}
          onSubmit={() => resumeBreak(false)}
          onExit={onExit}
          title="Booth on break"
          body="Recording is paused for a break. Enter your PIN to resume. Recording unlocks automatically after 15 minutes if not resumed."
        />
      )}

      <ExitModal open={exitOpen} onClose={() => setExitOpen(false)} onExit={onExit} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
function IdleLockScreen({
  repName,
  role,
  pin,
  setPin,
  busy,
  err,
  onSubmit,
  onExit,
  title,
  body,
}: {
  repName: string
  role: 'recorder' | 'supervisor'
  pin: string
  setPin: (v: string) => void
  busy: boolean
  err: string | null
  onSubmit: (pin: string) => void
  onExit: (pw: string) => Promise<boolean>
  title?: string
  body?: string
}) {
  const [exitOpen, setExitOpen] = useState(false)
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-stone-100/95 backdrop-blur-sm">
      <header className="flex h-16 items-center justify-between border-b border-stone-200 bg-white px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <LogoMark size={30} />
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-stone-500 uppercase">Donation booth</p>
            <p className="font-serif text-[15px] leading-tight text-maroon-900">{title || 'Portal inactive'}</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" icon={<Lock className="h-4 w-4" />} onClick={() => setExitOpen(true)}>Exit booth</Button>
      </header>

      <main className="mx-auto flex w-full max-w-sm flex-col items-center px-4 py-10">
        <div className="tt-card w-full p-6 text-center">
          <Lock className="mx-auto h-10 w-10 text-maroon-700" />
          <h2 className="mt-4 font-display text-xl font-bold text-stone-900">{title ? 'Enter your PIN to resume' : 'Enter your PIN to resume'}</h2>
          <p className="mt-1.5 text-sm text-stone-500">{body || `The booth has been inactive for over 5 minutes. Your session is still active — enter your PIN to keep recording as ${repName}.`}</p>
        </div>
        {err && <Alert tone="error" className="mt-4 w-full">{err}</Alert>}
        <div className="mt-4 w-full">
          <PinPad value={pin} onChange={setPin} onSubmit={() => onSubmit(pin)} disabled={busy} />
        </div>
        <p className="mt-4 text-xs text-stone-400">Recording as {repName} · {role === 'supervisor' ? 'Supervisor' : 'Recorder'}</p>
      </main>

      <ExitModal open={exitOpen} onClose={() => setExitOpen(false)} onExit={onExit} />
    </div>
  )
}
