import type { Donation, Memorial } from './types'

export const TZ = 'Africa/Accra'

export function money(n: number | string | null | undefined, currency = 'GHS', opts: { symbol?: boolean } = {}) {
  const v = Number(n || 0)
  const s = v.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (opts.symbol === false) return s
  return `${currency === 'GHS' ? 'GH\u20B5' : currency + ' '}${s}`
}

export function compactMoney(n: number, currency = 'GHS') {
  const sym = currency === 'GHS' ? 'GH\u20B5' : currency + ' '
  if (Math.abs(n) >= 1_000_000) return `${sym}${(n / 1_000_000).toFixed(2)}M`
  if (Math.abs(n) >= 10_000) return `${sym}${(n / 1000).toFixed(1)}K`
  return money(n, currency)
}

/** Short, symbol-free figure for chart axes, e.g. 1.5K, 12K, 2.4M. */
export function axisMoney(n: number) {
  const a = Math.abs(n)
  if (a >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`
  if (a >= 1000) return `${+(n / 1000).toFixed(1)}K`
  return String(Math.round(n))
}

const d = (s: string | Date) => (typeof s === 'string' && s.length === 10 ? new Date(s + 'T12:00:00Z') : new Date(s))

export function fmtDate(s?: string | Date | null, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!s) return ''
  return d(s).toLocaleDateString('en-GB', { timeZone: TZ, ...opts })
}
export function fmtTime(s?: string | null) {
  if (!s) return ''
  return new Date(s).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
}
export function fmtDateTime(s?: string | null) {
  if (!s) return ''
  return `${fmtDate(s)} ${fmtTime(s)}`
}
export function dayKey(s: string) {
  return new Date(s).toLocaleDateString('en-CA', { timeZone: TZ })
}
export function todayKey() {
  return new Date().toLocaleDateString('en-CA', { timeZone: TZ })
}
export function relTime(s?: string | null) {
  if (!s) return ''
  const diff = (Date.now() - new Date(s).getTime()) / 1000
  if (diff < 45) return 'just now'
  if (diff < 3600) return `${Math.round(diff / 60)} min ago`
  if (diff < 86400) return `${Math.round(diff / 3600)} h ago`
  return fmtDate(s)
}

export function burialDays(m: Pick<Memorial, 'burial_start' | 'burial_end'>) {
  const out: string[] = []
  const start = new Date(m.burial_start + 'T12:00:00Z')
  const end = new Date(m.burial_end + 'T12:00:00Z')
  for (let t = start; t <= end; t = new Date(t.getTime() + 86400000)) out.push(t.toISOString().slice(0, 10))
  return out
}
export function burialRange(m: Pick<Memorial, 'burial_start' | 'burial_end'>) {
  if (m.burial_start === m.burial_end) return fmtDate(m.burial_start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return `${fmtDate(m.burial_start, { day: 'numeric', month: 'short' })} to ${fmtDate(m.burial_end, { day: 'numeric', month: 'short', year: 'numeric' })}`
}

export const METHOD_LABEL: Record<string, string> = { cash: 'Cash', momo: 'Mobile Money', bank: 'Bank', cheque: 'Cheque' }
export const METHOD_SHORT: Record<string, string> = { cash: 'Cash', momo: 'MoMo', bank: 'Bank', cheque: 'Cheque' }

export const CATEGORY_LABEL: Record<string, string> = {
  individual: 'Individual', family: 'Family', group: 'Group', church: 'Church', company: 'Company / Workplace',
  association: 'Association / Club', other: 'Other',
}
export const RELATIONSHIP_LABEL: Record<string, string> = {
  family: 'Entire Family', spouse: 'Spouse', child: 'Child', sibling: 'Sibling', parent: 'Parent',
  grandchild: 'Grandchild', relative: 'Relative', other: 'Other',
}
export const DISBURSEMENT_LABEL: Record<string, string> = {
  mortuary: 'Mortuary', funeral_home: 'Funeral home', coffin: 'Coffin / Casket', catering: 'Catering',
  canopies_chairs: 'Canopies and chairs', music_sound: 'Music and sound', printing: 'Printing / Brochures',
  transport: 'Transport', church: 'Church / Clergy', venue: 'Venue', refreshments: 'Refreshments', other: 'Other',
}
export const MOMO_PROVIDERS = ['MTN MoMo', 'Telecel Cash', 'AirtelTigo Money']
export const BANKS = [
  'GCB Bank', 'Ecobank Ghana', 'Absa Bank Ghana', 'Stanbic Bank', 'Fidelity Bank', 'CalBank', 'Zenith Bank',
  'Access Bank', 'Agricultural Development Bank', 'Republic Bank', 'Standard Chartered', 'Consolidated Bank Ghana',
  'Prudential Bank', 'Societe Generale Ghana', 'UBA Ghana', 'First Atlantic Bank', 'OmniBSIC Bank', 'Other bank',
]

export function recipientLabel(dn: Pick<Donation, 'recipient_type' | 'recipient_name'>) {
  if (dn.recipient_type === 'family' || !dn.recipient_type) return dn.recipient_name || 'Entire Family'
  const rel = RELATIONSHIP_LABEL[dn.recipient_type] || dn.recipient_type
  return dn.recipient_name ? `${dn.recipient_name} (${rel})` : rel
}

export function receiptNo(n: number) {
  return String(n).padStart(4, '0')
}

/** Standard void reasons used everywhere a donation is voided (booth,
 *  family donations page). Stored as the label text so reports stay
 *  readable and can be filtered consistently. */
export const VOID_REASONS = [
  { value: 'wrong_amount', label: 'Wrong amount' },
  { value: 'duplicate', label: 'Duplicate entry' },
  { value: 'wrong_donor', label: 'Wrong donor' },
  { value: 'test_entry', label: 'Test entry' },
  { value: 'wrong_recipient', label: 'Incorrect recipient' },
  { value: 'other', label: 'Other' },
]

/** Map a stored void_reason back to its standard label (or the raw text). */
export function voidReasonLabel(v: string | null | undefined): string {
  if (!v) return ''
  const hit = VOID_REASONS.find((r) => r.label.toLowerCase() === v.trim().toLowerCase())
  return hit ? hit.label : v
}

export function normalizePhone(p: string) {
  return p.replace(/[^\d+]/g, '')
}

export function deviceLabel() {
  const k = 'tt-device-label'
  let v = localStorage.getItem(k)
  if (!v) {
    const ua = navigator.userAgent
    const kind = /iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'Phone' : 'Computer'
    v = `${kind} ${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    localStorage.setItem(k, v)
  }
  return v
}
