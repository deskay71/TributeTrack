import type { Donation, Memorial } from '../lib/types'
import { METHOD_LABEL, burialRange, fmtDate, fmtDateTime, money, receiptNo, recipientLabel, voidReasonLabel } from '../lib/format'
import { photoUrl } from '../lib/supabase'
import { RIBBON_PATH } from './Logo'

const th: React.CSSProperties = { textAlign: 'left', padding: '6px 8px', fontSize: 10, letterSpacing: 0.4, textTransform: 'uppercase', color: '#5c0f14', borderBottom: '1.5px solid #5c0f14', fontWeight: 700 }
const td: React.CSSProperties = { padding: '5px 8px', fontSize: 11, borderBottom: '1px solid #ece7e1', verticalAlign: 'top' }
const tdr: React.CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }

function H({ children }: { children: React.ReactNode }) {
  return <h2 style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 800, color: '#3d0a0d', margin: '22px 0 8px', letterSpacing: 0.3, textTransform: 'uppercase', breakAfter: 'avoid' }}>{children}</h2>
}

/** End-of-day booth cash-up for a single day: totals by payment method,
 *  voided entries with reasons, per-recorder breakdown and the day's
 *  register. Printed on A4 from the Reports page. */
export function CashUpReport({ memorial, day, donations }: { memorial: Memorial; day: string; donations: Donation[] }) {
  const c = memorial.currency
  const dayDonations = donations.filter((d) => d.created_at.slice(0, 10) === day)
  const valid = dayDonations.filter((d) => d.status === 'valid')
  const voided = dayDonations.filter((d) => d.status === 'void')
  const sum = (arr: { amount: number }[]) => arr.reduce((a, b) => a + Number(b.amount), 0)
  const byMethod = [
    ['Cash', sum(valid.filter((d) => d.method === 'cash')), valid.filter((d) => d.method === 'cash').length],
    ['MoMo', sum(valid.filter((d) => d.method === 'momo')), valid.filter((d) => d.method === 'momo').length],
    ['Bank', sum(valid.filter((d) => d.method === 'bank')), valid.filter((d) => d.method === 'bank').length],
  ]
  const printed = dayDonations.reduce((a, b) => a + Number(b.print_count || 0), 0)

  const voidByReason = new Map<string, number>()
  for (const d of voided) {
    const k = voidReasonLabel(d.void_reason) || 'Unspecified'
    voidByReason.set(k, (voidByReason.get(k) || 0) + 1)
  }
  const byRep = new Map<string, { t: number; n: number; v: number }>()
  for (const d of dayDonations) {
    const k = d.rep_name || 'Booth'
    const cur = byRep.get(k) || { t: 0, n: 0, v: 0 }
    cur.n += 1
    if (d.status === 'valid') cur.t += Number(d.amount)
    else cur.v += 1
    byRep.set(k, cur)
  }
  const sortedReps = Array.from(byRep.entries()).sort((a, b) => b[1].t - a[1].t)
  const register = [...dayDonations].sort((a, b) => a.receipt_no - b.receipt_no)
  const img = photoUrl(memorial.photo_path)

  return (
    <div style={{ fontFamily: 'Inter, sans-serif', color: '#1c1917', background: '#fff', maxWidth: 780, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, borderBottom: '3px solid #5c0f14', paddingBottom: 14 }}>
        {img && <img src={img} alt="" style={{ width: 64, height: 76, objectFit: 'cover', objectPosition: 'top', borderRadius: 6, border: '2px solid #c9a24a' }} />}
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: '#a8832f', fontWeight: 700, margin: 0 }}>Booth cash-up</p>
          <p style={{ fontFamily: '"Playfair Display", Georgia, serif', fontSize: 26, color: '#5c0f14', margin: '2px 0 0' }}>The Late {memorial.deceased_name}</p>
          <p style={{ fontSize: 11.5, color: '#57534e', margin: '4px 0 0' }}>
            {fmtDate(day + 'T00:00:00Z')} &middot; {burialRange(memorial)}{memorial.location ? ` &middot; ${memorial.location}` : ''}
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <svg viewBox="0 0 64 64" width="34" height="34"><circle cx="32" cy="32" r="25" fill="none" stroke="#c9a24a" strokeWidth="2" /><path d={RIBBON_PATH} fill="none" stroke="#5c0f14" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <p style={{ fontSize: 9, color: '#78716c', margin: '2px 0 0' }}>TributeTrack</p>
        </div>
      </div>
      <p style={{ fontSize: 10, color: '#78716c', margin: '6px 0 0' }}>Generated {fmtDateTime(new Date().toISOString())}. Voided entries are excluded from all totals.</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 16 }}>
        {[
          ['Collected (valid)', money(sum(valid), c), true],
          ['Voided', money(sum(voided), c), false],
          ['Receipts printed', String(printed), false],
        ].map(([k, v, accent]) => (
          <div key={k as string} style={{ border: '1px solid #e7e1d8', borderRadius: 8, padding: '10px 12px', background: accent ? '#5c0f14' : '#faf7f2', color: accent ? '#fff' : '#1c1917' }}>
            <p style={{ fontSize: 9.5, letterSpacing: 0.8, textTransform: 'uppercase', margin: 0, color: accent ? '#e6cf94' : '#78716c', fontWeight: 700 }}>{k}</p>
            <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 18, fontWeight: 800, margin: '3px 0 0' }}>{v}</p>
          </div>
        ))}
      </div>

      <H>Breakdown by payment method</H>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr><th style={th}>Method</th><th style={{ ...th, textAlign: 'right' }}>Count</th><th style={{ ...th, textAlign: 'right' }}>Amount</th></tr></thead>
        <tbody>
          {byMethod.map(([k, t, n]) => (
            <tr key={k as string}><td style={td}>{k as string}</td><td style={tdr}>{n as number}</td><td style={tdr}>{money(t as number, c)}</td></tr>
          ))}
          <tr><td style={{ ...td, fontWeight: 700 }}>Total</td><td style={{ ...tdr, fontWeight: 700 }}>{valid.length}</td><td style={{ ...tdr, fontWeight: 700 }}>{money(sum(valid), c)}</td></tr>
        </tbody>
      </table>

      <H>Recorders</H>
      {sortedReps.length === 0 ? (
        <p style={{ fontSize: 11, color: '#78716c', margin: '4px 0 0' }}>No booth donations recorded on this day.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Recorder</th><th style={{ ...th, textAlign: 'right' }}>Entries</th><th style={{ ...th, textAlign: 'right' }}>Valid total</th><th style={{ ...th, textAlign: 'right' }}>Voided</th></tr></thead>
          <tbody>
            {sortedReps.map(([k, v]) => (
              <tr key={k}><td style={td}>{k}</td><td style={tdr}>{v.n}</td><td style={tdr}>{money(v.t, c)}</td><td style={tdr}>{v.v}</td></tr>
            ))}
          </tbody>
        </table>
      )}

      {voided.length > 0 && (
        <>
          <H>Voided entries</H>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>Reason</th><th style={{ ...th, textAlign: 'right' }}>Count</th><th style={{ ...th, textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>
              {Array.from(voidByReason.entries()).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
                <tr key={k}><td style={td}>{k}</td><td style={tdr}>{n}</td><td style={tdr}>{money(voided.filter((d) => (voidReasonLabel(d.void_reason) || 'Unspecified') === k).reduce((a, b) => a + Number(b.amount), 0), c)}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <H>Register — {fmtDate(day + 'T00:00:00Z')}</H>
      {register.length === 0 ? (
        <p style={{ fontSize: 11, color: '#78716c', margin: '4px 0 0' }}>No entries.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>No.</th><th style={th}>Donor</th><th style={th}>To</th><th style={{ ...th, textAlign: 'right' }}>Method</th><th style={{ ...th, textAlign: 'right' }}>Amount</th><th style={th}>Recorder</th></tr></thead>
          <tbody>
            {register.map((d) => (
              <tr key={d.id} style={d.status === 'void' ? { opacity: 0.55 } : undefined}>
                <td style={td}>{receiptNo(d.receipt_no)}</td>
                <td style={td}>{d.donor_name}{d.status === 'void' ? ` (void: ${voidReasonLabel(d.void_reason)})` : ''}</td>
                <td style={td}>{recipientLabel(d)}</td>
                <td style={{ ...td, textAlign: 'right' }}>{METHOD_LABEL[d.method] || d.method}</td>
                <td style={tdr}>{money(Number(d.amount), c)}</td>
                <td style={td}>{d.rep_name || 'Booth'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
