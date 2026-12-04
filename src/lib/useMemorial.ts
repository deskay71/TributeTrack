import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase'
import type { Beneficiary, BoothSession, Disbursement, Donation, Memorial, Representative } from './types'

export const REP_COLUMNS = 'id, memorial_id, full_name, phone, relationship, role, active, created_at'

export interface MemorialData {
  memorial: Memorial | null
  donations: Donation[]
  disbursements: Disbursement[]
  beneficiaries: Beneficiary[]
  representatives: Representative[]
  sessions: BoothSession[]
  activeSession: BoothSession | null
  loading: boolean
  error: string | null
  live: boolean
  freshIds: Set<string>
  reload: () => Promise<void>
  setMemorial: (m: Memorial) => void
}

async function fetchAll<T>(table: string, memorialId: string, columns = '*', order = 'created_at', asc = false) {
  const out: T[] = []
  const page = 1000
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq('memorial_id', memorialId)
      .order(order, { ascending: asc })
      .range(from, from + page - 1)
    if (error) throw error
    out.push(...((data as T[]) || []))
    if (!data || data.length < page) break
  }
  return out
}

export function useMemorialData(id: string | undefined): MemorialData {
  const [memorial, setMemorial] = useState<Memorial | null>(null)
  const [donations, setDonations] = useState<Donation[]>([])
  const [disbursements, setDisbursements] = useState<Disbursement[]>([])
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([])
  const [representatives, setRepresentatives] = useState<Representative[]>([])
  const [sessions, setSessions] = useState<BoothSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState(false)
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set())
  const [tick, setTick] = useState(0)
  const idRef = useRef(id)
  idRef.current = id

  const reload = useCallback(async () => {
    if (!id) return
    try {
      const [m, d, ds, b, r, s] = await Promise.all([
        supabase.from('memorials').select('*').eq('id', id).maybeSingle(),
        fetchAll<Donation>('donations', id),
        fetchAll<Disbursement>('disbursements', id, '*', 'spent_on'),
        fetchAll<Beneficiary>('memorial_beneficiaries', id, '*', 'created_at', true),
        fetchAll<Representative>('representatives', id, REP_COLUMNS, 'created_at', true),
        supabase.from('booth_sessions').select('id, memorial_id, representative_id, rep_name, rep_role, device_label, started_at, last_seen_at, ended_at, end_reason').eq('memorial_id', id).order('started_at', { ascending: false }).limit(200),
      ])
      if (m.error) throw m.error
      if (!m.data) throw new Error('Memorial not found or you do not have access to it.')
      if (idRef.current !== id) return
      setMemorial(m.data as Memorial)
      setDonations(d.map((x) => ({ ...x, amount: Number(x.amount) })))
      setDisbursements(ds.map((x) => ({ ...x, amount: Number(x.amount) })))
      setBeneficiaries(b)
      setRepresentatives(r)
      setSessions((s.data as BoothSession[]) || [])
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    setLoading(true)
    reload()
  }, [reload])

  // realtime subscriptions
  useEffect(() => {
    if (!id) return
    const ch = supabase
      .channel(`memorial-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'donations', filter: `memorial_id=eq.${id}` }, (p) => {
        const row = p.new as Donation
        if (p.eventType === 'INSERT') {
          setDonations((prev) => (prev.some((x) => x.id === row.id) ? prev : [{ ...row, amount: Number(row.amount) }, ...prev]))
          setFreshIds((s) => new Set(s).add(row.id))
          setTimeout(() => setFreshIds((s) => { const n = new Set(s); n.delete(row.id); return n }), 4000)
        } else if (p.eventType === 'UPDATE') {
          setDonations((prev) => prev.map((x) => (x.id === row.id ? { ...row, amount: Number(row.amount) } : x)))
        } else if (p.eventType === 'DELETE') {
          setDonations((prev) => prev.filter((x) => x.id !== (p.old as Donation).id))
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'disbursements', filter: `memorial_id=eq.${id}` }, (p) => {
        if (p.eventType === 'INSERT') {
          const row = p.new as Disbursement
          setDisbursements((prev) => (prev.some((x) => x.id === row.id) ? prev : [{ ...row, amount: Number(row.amount) }, ...prev]))
        } else if (p.eventType === 'DELETE') {
          setDisbursements((prev) => prev.filter((x) => x.id !== (p.old as Disbursement).id))
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'booth_sessions', filter: `memorial_id=eq.${id}` }, (p) => {
        const row = p.new as BoothSession
        if (p.eventType === 'INSERT') setSessions((prev) => [row, ...prev])
        else if (p.eventType === 'UPDATE') setSessions((prev) => prev.map((x) => (x.id === row.id ? row : x)))
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'memorials', filter: `id=eq.${id}` }, (p) => {
        setMemorial(p.new as Memorial)
      })
      .subscribe((status) => setLive(status === 'SUBSCRIBED'))

    // safety net: periodic refresh in case the realtime socket drops on poor networks
    const poll = setInterval(() => setTick((t) => t + 1), 45000)
    return () => {
      clearInterval(poll)
      supabase.removeChannel(ch)
    }
  }, [id])

  useEffect(() => {
    if (tick > 0) reload()
  }, [tick, reload])

  const activeSession = useMemo(
    () => sessions.find((s) => !s.ended_at && Date.now() - new Date(s.last_seen_at).getTime() < 10 * 60 * 1000) || null,
    [sessions],
  )

  return { memorial, donations, disbursements, beneficiaries, representatives, sessions, activeSession, loading, error, live, freshIds, reload, setMemorial }
}

export function summarize(donations: Donation[], disbursements: Disbursement[]) {
  const valid = donations.filter((d) => d.status === 'valid')
  const sum = (arr: { amount: number }[]) => arr.reduce((a, b) => a + Number(b.amount), 0)
  const total = sum(valid)
  const byMethod = { cash: sum(valid.filter((d) => d.method === 'cash')), momo: sum(valid.filter((d) => d.method === 'momo')), bank: sum(valid.filter((d) => d.method === 'bank')) }
  const disbursed = sum(disbursements)
  return {
    valid,
    total,
    count: valid.length,
    voidCount: donations.length - valid.length,
    byMethod,
    disbursed,
    balance: total - disbursed,
    cashOnHand: byMethod.cash - sum(disbursements.filter((d) => d.method === 'cash')),
    average: valid.length ? total / valid.length : 0,
    donors: new Set(valid.map((d) => (d.donor_phone || d.donor_name).toLowerCase())).size,
  }
}
