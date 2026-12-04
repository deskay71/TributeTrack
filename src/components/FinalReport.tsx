import type { Disbursement, Donation, Memorial } from '../lib/types'
import { CATEGORY_LABEL, DISBURSEMENT_LABEL, METHOD_LABEL, burialDays, burialRange, dayKey, fmtDate, fmtDateTime, money, receiptNo, recipientLabel } from '../lib/format'
import { summarize } from '../lib/useMemorial'
import { photoUrl } from '../lib/supabase'
import { RIBBON_PATH } from './Logo'

const th: React.CSSProperties = { textAlign: 'left', padding: '6px 8px', fontSize: 10, letterSpacing: 0.4, textTransform: 'uppercase', color: '#5c0f14', borderBottom: '1.5px solid #5c0f14', fontWeight: 700 }
const td: React.CSSProperties = { padding: '5px 8px', fontSize: 11, borderBottom: '1px solid #ece7e1', verticalAlign: 'top' }
const tdr: React.CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }

function H({ children }: { children: React.ReactNode }) {
  return <h2 style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 800, color: '#3d0a0d', margin: '22px 0 8px', letterSpacing: 0.3, textTransform: 'uppercase', breakAfter: 'avoid' }}>{children}</h2>
}

export function FinalReport({ memorial, donations, disbursements, includeRegister = true }: { memorial: Memorial; donations: Donation[]; disbursements: Disbursement[]; includeRegister?: boolean }) {
  const s = summarize(donations, disbursements)
  const c = memorial.currency
  const days = burialDays(memorial)
  const extraDays = Array.from(new Set(s.valid.map((d) => dayKey(d.created_at)))).filter((d) => !days.includes(d)).sort()
  const allDays = [...days, ...extraDays].sort()

  const byRec = new Map<string, { t: number; n: number }>()
  const byGrp = new Map<string, { t: number; n: number }>()
  const byCat = new Map<string, { t: number; n: number }>()
  const byRep = new Map<string, { t: number; n: number }>()
  for (const d of s.valid) {
    const add = (map: Map<string, { t: number; n: number }>, k: string) => {
      const cur = map.get(k) || { t: 0, n: 0 }
      map.set(k, { t: cur.t + d.amount, n: cur.n + 1 })
    }
    add(byRec, recipientLabel(d))
    if (d.affiliation) add(byGrp, d.affiliation)
    add(byCat, CATEGORY_LABEL[d.donor_category] || d.donor_category)
    add(byRep, d.rep_name || 'Unknown')
  }
  const sorted = (m: Map<string, { t: number; n: number }>) => Array.from(m.entries()).sort((a, b) => b[1].t - a[1].t)
  const register = [...donations].sort((a, b) => a.receipt_no - b.receipt_no)
  const img = photoUrl(memorial.photo_path)

  const Breakdown = ({ rows, label }: { rows: [string, { t: number; n: number }][]; label: string }) => (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr><th style={th}>{label}</th><th style={{ ...th, textAlign: 'right' }}>Count</th><th style={{ ...th, textAlign: 'right' }}>Amount</th><th style={{ ...th, textAlign: 'right' }}>Share</th></tr></thead>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}><td style={td}>{k}</td><td style={tdr}>{v.n}</td><td style={tdr}>{money(v.t, c)}</td><td style={tdr}>{s.total ? ((v.t / s.total) * 100).toFixed(1) : '0.0'}%</td></tr>
        ))}
      </tbody>
    </table>
  )

  return (
    <div style={{ fontFamily: 'Inter, sans-serif', color: '#1c1917', background: '#fff', maxWidth: 780, margin: '0 auto' }}>
      {/* header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, borderBottom: '3px solid #5c0f14', paddingBottom: 14 }}>
        {img && <img src={img} alt="" style={{ width: 64, height: 76, objectFit: 'cover', objectPosition: 'top', borderRadius: 6, border: '2px solid #c9a24a' }} />}
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: '#a8832f', fontWeight: 700, margin: 0 }}>Final financial report</p>
          <p style={{ fontFamily: '"Playfair Display", Georgia, serif', fontSize: 26, color: '#5c0f14', margin: '2px 0 0' }}>The Late {memorial.deceased_name}</p>
          <p style={{ fontSize: 11.5, color: '#57534e', margin: '4px 0 0' }}>
            {memorial.age != null ? `Aged ${memorial.age} \u00B7 ` : ''}Burial: {burialRange(memorial)}{memorial.location ? ` \u00B7 ${memorial.location}` : ''}
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <svg viewBox="0 0 64 64" width="34" height="34"><circle cx="32" cy="32" r="25" fill="none" stroke="#c9a24a" strokeWidth="2" /><path d={RIBBON_PATH} fill="none" stroke="#5c0f14" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <p style={{ fontSize: 9, color: '#78716c', margin: '2px 0 0' }}>TributeTrack</p>
        </div>
      </div>
      <p style={{ fontSize: 10, color: '#78716c', margin: '6px 0 0' }}>Generated {fmtDateTime(new Date().toISOString())}. Voided entries are excluded from all totals.</p>

      {/* summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 16 }}>
        {[
          ['Total collected', money(s.total, c), true],
          ['Total disbursed', money(s.disbursed, c), false],
          ['Balance', money(s.balance, c), false],
        ].map(([k, v, accent]) => (
          <div key={k as string} style={{ border: '1px solid #e7e1d8', borderRadius: 8, padding: '10px 12px', background: accent ? '#5c0f14' : '#faf7f2', color: accent ? '#fff' : '#1c1917' }}>
            <p style={{ fontSize: 9.5, letterSpacing: 0.8, textTransform: 'uppercase', margin: 0, color: accent ? '#e6cf94' : '#78716c', fontWeight: 700 }}>{k}</p>
            <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 18, fontWeight: 800, margin: '3px 0 0' }}>{v}</p>
          </div>
        ))}
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12 }}>
        <tbody>
          {[
            ['Cash received', money(s.byMethod.cash, c)],
            ['Mobile Money received', money(s.byMethod.momo, c)],
            ['Bank transfers received', money(s.byMethod.bank, c)],
            ['Cash on hand (cash received less cash payments)', money(s.cashOnHand, c)],
            ['Valid donations / unique donors', `${s.count} / ${s.donors}`],
            ['Voided entries', String(s.voidCount)],
            ['Average donation', money(s.average, c)],
          ].map(([k, v]) => (
            <tr key={k}><td style={td}>{k}</td><td style={tdr}><b>{v}</b></td></tr>
          ))}
        </tbody>
      </table>

      <H>Collections by day</H>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr><th style={th}>Day</th><th style={{ ...th, textAlign: 'right' }}>Cash</th><th style={{ ...th, textAlign: 'right' }}>MoMo</th><th style={{ ...th, textAlign: 'right' }}>Bank</th><th style={{ ...th, textAlign: 'right' }}>Total</th></tr></thead>
        <tbody>
          {allDays.map((d) => {
            const r = s.valid.filter((x) => dayKey(x.created_at) === d)
            const sum = (m?: string) => r.filter((x) => !m || x.method === m).reduce((a, b) => a + b.amount, 0)
            return (
              <tr key={d}><td style={td}>{fmtDate(d, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}{days.includes(d) ? '' : ' (outside burial dates)'}</td><td style={tdr}>{money(sum('cash'), c)}</td><td style={tdr}>{money(sum('momo'), c)}</td><td style={tdr}>{money(sum('bank'), c)}</td><td style={tdr}><b>{money(sum(), c)}</b></td></tr>
            )
          })}
        </tbody>
      </table>

      <H>By recipient</H>
      <Breakdown rows={sorted(byRec)} label="Recipient" />
      <H>By donor type</H>
      <Breakdown rows={sorted(byCat)} label="Donor type" />
      {byGrp.size > 0 && (
        <>
          <H>By group or source</H>
          <Breakdown rows={sorted(byGrp)} label="Group / source" />
        </>
      )}
      <H>By recorder</H>
      <Breakdown rows={sorted(byRep)} label="Representative" />

      <H>Disbursements</H>
      {disbursements.length === 0 ? (
        <p style={{ fontSize: 11, color: '#78716c' }}>No disbursements recorded.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Date</th><th style={th}>Description</th><th style={th}>Category</th><th style={th}>Paid to</th><th style={th}>Method</th><th style={{ ...th, textAlign: 'right' }}>Amount</th></tr></thead>
          <tbody>
            {[...disbursements].sort((a, b) => a.spent_on.localeCompare(b.spent_on)).map((d) => (
              <tr key={d.id}><td style={td}>{fmtDate(d.spent_on)}</td><td style={td}>{d.description}{d.reference ? ` (Ref ${d.reference})` : ''}</td><td style={td}>{DISBURSEMENT_LABEL[d.category]}</td><td style={td}>{d.payee || '-'}</td><td style={td}>{METHOD_LABEL[d.method]}</td><td style={tdr}>{money(d.amount, c)}</td></tr>
            ))}
            <tr><td style={{ ...td, fontWeight: 700 }} colSpan={5}>Total disbursed</td><td style={{ ...tdr, fontWeight: 700 }}>{money(s.disbursed, c)}</td></tr>
          </tbody>
        </table>
      )}

      {includeRegister && (
        <>
          <H>Donation register</H>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>No.</th><th style={th}>Date</th><th style={th}>Donor</th><th style={th}>To</th><th style={th}>Method / Ref</th><th style={{ ...th, textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>
              {register.map((d) => (
                <tr key={d.id} style={{ opacity: d.status === 'void' ? 0.55 : 1, breakInside: 'avoid' }}>
                  <td style={td}>{receiptNo(d.receipt_no)}</td>
                  <td style={{ ...td, whiteSpace: 'nowrap' }}>{fmtDate(d.created_at, { day: 'numeric', month: 'short' })}</td>
                  <td style={td}>{d.donor_name}{d.affiliation ? <span style={{ color: '#78716c' }}> ({d.affiliation})</span> : null}{d.status === 'void' ? <b style={{ color: '#b91c1c' }}> VOID: {d.void_reason}</b> : null}</td>
                  <td style={td}>{recipientLabel(d)}</td>
                  <td style={td}>{METHOD_LABEL[d.method]}{d.transaction_id ? ` \u00B7 ${d.transaction_id}` : ''}</td>
                  <td style={{ ...tdr, textDecoration: d.status === 'void' ? 'line-through' : 'none' }}>{money(d.amount, c)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {/* signatures */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, marginTop: 44, breakInside: 'avoid' }}>
        {['Family Head', 'Treasurer', 'Witness'].map((r) => (
          <div key={r}>
            <div style={{ borderBottom: '1px solid #1c1917', height: 34 }} />
            <p style={{ fontSize: 10.5, margin: '5px 0 0', fontWeight: 600 }}>{r}</p>
            <p style={{ fontSize: 9.5, margin: '2px 0 0', color: '#78716c' }}>Name, signature and date</p>
          </div>
        ))}
      </div>
    </div>
  )
}
