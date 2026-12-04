import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { photoUrl } from '../lib/supabase'
import { METHOD_LABEL, money, receiptNo, recipientLabel, TZ } from '../lib/format'
import type { Donation, Memorial } from '../lib/types'

export const RECEIPT_W_MM = 105
export const RECEIPT_H_MM = 74
export const MM_TO_PX = 3.7795275591

export type ReceiptMemorial = Pick<
  Memorial,
  'deceased_name' | 'title_line' | 'age' | 'photo_path' | 'secondary_photo_path' | 'receipt_message' | 'currency'
>
export type ReceiptDonation = Pick<
  Donation,
  'receipt_no' | 'donor_name' | 'recipient_type' | 'recipient_name' | 'amount' | 'method' | 'provider' | 'account_number' | 'transaction_id' | 'created_at' | 'rep_name' | 'status'
>

const MAROON = '#8f1d26'
const DEEP = '#2b0406'

function receiptDate(iso: string) {
  const d = new Date(iso)
  const day = d.toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric' })
  const month = d.toLocaleDateString('en-GB', { timeZone: TZ, month: 'long' })
  const year = d.toLocaleDateString('en-GB', { timeZone: TZ, year: 'numeric' })
  return { day, month, year }
}

/** Fits a single line of text into its box by shrinking the font size (in mm). */
function FitText({ text, max, min, style, className }: { text: string; max: number; min: number; style?: CSSProperties; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(max)
  const [wrap, setWrap] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let s = max
    el.style.whiteSpace = 'nowrap'
    el.style.fontSize = `${s}mm`
    while (el.scrollWidth > el.clientWidth + 1 && s > min) {
      s = Math.round((s - 0.15) * 100) / 100
      el.style.fontSize = `${s}mm`
    }
    const overflow = el.scrollWidth > el.clientWidth + 1
    setSize(s)
    setWrap(overflow)
    el.style.whiteSpace = overflow ? 'normal' : 'nowrap'
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
    if (fonts && fonts.status !== 'loaded') {
      fonts.ready.then(() => {
        if (!ref.current) return
        let s2 = max
        ref.current.style.whiteSpace = 'nowrap'
        ref.current.style.fontSize = `${s2}mm`
        while (ref.current.scrollWidth > ref.current.clientWidth + 1 && s2 > min) {
          s2 = Math.round((s2 - 0.15) * 100) / 100
          ref.current.style.fontSize = `${s2}mm`
        }
        const of2 = ref.current.scrollWidth > ref.current.clientWidth + 1
        ref.current.style.whiteSpace = of2 ? 'normal' : 'nowrap'
        setSize(s2)
        setWrap(of2)
      })
    }
  }, [text, max, min])
  return (
    <div ref={ref} className={className} style={{ ...style, fontSize: `${size}mm`, whiteSpace: wrap ? 'normal' : 'nowrap', lineHeight: wrap ? 1.02 : 1.08 }}>
      {text}
    </div>
  )
}

function Line({ label, children, style, valueSize = 2.75 }: { label: string; children?: ReactNode; style?: CSSProperties; valueSize?: number }) {
  return (
    <div style={{ position: 'absolute', display: 'flex', alignItems: 'flex-end', ...style }}>
      <span style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: '2.85mm', color: '#111', lineHeight: 1, flexShrink: 0 }}>{label}</span>
      <span
        style={{
          flex: 1,
          minWidth: 0,
          marginLeft: '0.4mm',
          borderBottom: '0.22mm dotted #333',
          paddingLeft: '0.8mm',
          paddingBottom: '0.15mm',
          fontFamily: 'Inter, sans-serif',
          fontWeight: 600,
          fontSize: `${valueSize}mm`,
          color: '#1a1a1a',
          lineHeight: 1.05,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {children ?? '\u00A0'}
      </span>
    </div>
  )
}

export function Receipt({ memorial, donation, mono = false }: { memorial: ReceiptMemorial; donation: ReceiptDonation | null; mono?: boolean }) {
  const main = photoUrl(memorial.photo_path)
  const small = photoUrl(memorial.secondary_photo_path) || main
  const date = donation ? receiptDate(donation.created_at) : null
  const nonCash = donation && donation.method !== 'cash'
  const amount = donation ? money(donation.amount, memorial.currency) : ''
  const toLabel = donation ? recipientLabel(donation) : ''
  const isVoid = donation?.status === 'void'

  return (
    <div
      className="tt-receipt"
      style={{
        position: 'relative',
        width: `${RECEIPT_W_MM}mm`,
        height: `${RECEIPT_H_MM}mm`,
        overflow: 'hidden',
        background: '#fff',
        color: '#111',
        fontFamily: 'Montserrat, sans-serif',
        filter: mono ? 'grayscale(1) contrast(1.15)' : undefined,
        boxSizing: 'border-box',
      }}
    >
      {/* top rule */}
      <div style={{ position: 'absolute', inset: '0 0 auto 0', height: '0.9mm', background: '#1d1d1d' }} />

      {/* decorative rings */}
      <svg viewBox="0 0 100 100" style={{ position: 'absolute', right: '-9mm', top: '-11mm', width: '34mm', height: '34mm', opacity: 0.55 }}>
        {[14, 22, 30, 38, 46].map((r) => (
          <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#c9c2c2" strokeWidth="0.7" />
        ))}
      </svg>
      <svg viewBox="0 0 100 100" style={{ position: 'absolute', right: '-17mm', top: '20mm', width: '30mm', height: '30mm', opacity: 0.45 }}>
        {[16, 26, 36, 46].map((r) => (
          <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#c9c2c2" strokeWidth="0.7" />
        ))}
      </svg>

      {/* header banner */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: '5.2mm',
          width: '81mm',
          height: '7.6mm',
          background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(214,150,154,0.65) 12%, #b4414a 34%, ${MAROON} 58%, #4a070b 82%, ${DEEP} 100%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '10mm',
          top: '5.2mm',
          width: '62mm',
          height: '7.6mm',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          fontWeight: 800,
          fontSize: '3.55mm',
          letterSpacing: '0.04mm',
          whiteSpace: 'nowrap',
          zIndex: 3,
        }}
      >
        ACKNOWLEDGEMENT OF RECEIPT
      </div>

      {/* portrait */}
      {main ? (
        <img
          src={main}
          alt=""
          crossOrigin="anonymous"
          style={{
            position: 'absolute',
            right: 0,
            top: '2.2mm',
            width: '41mm',
            height: `${RECEIPT_H_MM - 2.2}mm`,
            objectFit: 'cover',
            objectPosition: 'center top',
            zIndex: 2,
            WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.6) 14%, #000 30%)',
            maskImage: 'linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.6) 14%, #000 30%)',
          }}
        />
      ) : (
        <div style={{ position: 'absolute', right: 0, top: '2.2mm', width: '34mm', bottom: 0, zIndex: 2, background: 'linear-gradient(90deg, rgba(255,255,255,0), #f1eaea 40%)' }} />
      )}

      {/* receipt number */}
      <div style={{ position: 'absolute', left: '3mm', top: '1.7mm', fontFamily: 'Inter, sans-serif', fontSize: '2.05mm', fontWeight: 700, color: MAROON, letterSpacing: '0.1mm' }}>
        No. {donation ? receiptNo(donation.receipt_no) : '____'}
      </div>

      {/* family line */}
      <div style={{ position: 'absolute', left: '2mm', width: '64mm', top: '14.2mm', textAlign: 'center', fontWeight: 500, fontSize: '2.85mm', color: '#111', whiteSpace: 'nowrap' }}>
        {memorial.title_line || 'The Entire Family Of The Late'}
      </div>

      {/* deceased name */}
      <FitText
        text={(memorial.deceased_name || '').toUpperCase()}
        max={7.4}
        min={4.4}
        style={{
          position: 'absolute',
          left: '1.5mm',
          width: '66mm',
          top: '18mm',
          height: '9.2mm',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          fontFamily: '"Playfair Display", Georgia, serif',
          fontWeight: 500,
          color: MAROON,
          letterSpacing: '-0.05mm',
          overflow: 'hidden',
          zIndex: 3,
        }}
      />

      <div style={{ position: 'absolute', left: '2mm', width: '64mm', top: '27.8mm', textAlign: 'center', fontWeight: 500, fontSize: '2.85mm', color: '#111', whiteSpace: 'nowrap' }}>
        Wish To Express Our Sincere Gratitude To:
      </div>

      {/* fields */}
      <Line label="Donor:" style={{ left: '3mm', width: '61mm', top: '33.6mm' }}>
        {donation?.donor_name}
      </Line>
      <Line label="To:" style={{ left: '3mm', width: '61mm', top: '38.8mm' }} valueSize={2.45}>
        {toLabel}
      </Line>
      {/* Amount on its own full-width line, with a shrink-to-fit font so the
          full amount always shows even for very large sums */}
      <div style={{ position: 'absolute', left: '3mm', width: '61mm', top: '43.6mm', display: 'flex', alignItems: 'flex-end' }}>
        <span style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: '2.85mm', color: '#111', lineHeight: 1, flexShrink: 0, marginRight: '0.4mm' }}>Amt:</span>
        <FitText
          text={amount || ' '}
          max={2.55}
          min={1.7}
          className="min-w-0"
          style={{ flex: 1, borderBottom: '0.22mm dotted #333', paddingLeft: '0.8mm', paddingBottom: '0.15mm', fontFamily: 'Inter, sans-serif', fontWeight: 600, color: '#1a1a1a' }}
        />
      </div>
      <div style={{ position: 'absolute', left: '3mm', width: '43mm', top: '48.6mm', display: 'flex', alignItems: 'flex-end', whiteSpace: 'nowrap', overflow: 'hidden' }}>
        <span style={{ fontWeight: 700, fontSize: '2.85mm', lineHeight: 1 }}>Date:</span>
        <span style={{ marginLeft: '0.4mm', fontFamily: 'Montserrat, sans-serif', fontWeight: 500, fontSize: '2.45mm', lineHeight: 1 }}>
          <span style={{ borderBottom: '0.22mm dotted #333', padding: '0 0.8mm', fontWeight: 600 }}>{date ? date.day : '\u00A0\u00A0\u00A0\u00A0'}</span>
          {' / '}
          {date ? date.month : '__________'}
          {' / '}
          {date ? date.year : '____'}
        </span>
      </div>
      <Line label="Sign:" style={{ left: '47mm', width: '17mm', top: '48.6mm' }} />

      {/* payment details */}
      <div
        style={{
          position: 'absolute',
          left: '3mm',
          width: '61mm',
          top: '52.4mm',
          fontFamily: 'Inter, sans-serif',
          fontSize: '2.05mm',
          lineHeight: 1.35,
          color: '#2a2a2a',
          zIndex: 3,
        }}
      >
        {donation && (
          <>
            <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <b style={{ fontWeight: 700 }}>Paid via:</b> {METHOD_LABEL[donation.method]}
              {nonCash && donation.provider ? ` (${donation.provider})` : ''}
              {nonCash && donation.account_number ? (
                <>
                  {'  '}
                  <b style={{ fontWeight: 700 }}>{donation.method === 'bank' ? 'From Acct:' : 'From No.:'}</b> {donation.account_number}
                </>
              ) : null}
            </div>
            {nonCash && donation.transaction_id && (
              <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                <b style={{ fontWeight: 700 }}>Transaction ID:</b> {donation.transaction_id}
              </div>
            )}
          </>
        )}
      </div>

      {/* bottom banner */}
      <div
        style={{
          position: 'absolute',
          left: '7mm',
          top: '61.4mm',
          width: '57mm',
          height: '6.2mm',
          background: `linear-gradient(90deg, ${DEEP} 0%, #5e0a10 30%, ${MAROON} 62%, #c0262f 100%)`,
          clipPath: 'polygon(0 0, 100% 0, 96.5% 100%, 0 100%)',
        }}
      />
      <FitText
        text={memorial.receipt_message || 'May God Bless You For Your Kind Contributions'}
        max={2.4}
        min={1.55}
        style={{
          position: 'absolute',
          left: '16mm',
          top: '61.4mm',
          width: '46mm',
          height: '6.2mm',
          display: 'flex',
          alignItems: 'center',
          color: '#fff',
          fontWeight: 700,
          overflow: 'hidden',
          zIndex: 3,
        }}
      />

      {/* small round portrait */}
      <div
        style={{
          position: 'absolute',
          left: '2.2mm',
          top: '57.6mm',
          width: '13.6mm',
          height: '13.6mm',
          borderRadius: '50%',
          background: 'linear-gradient(145deg, #e6cf94, #a8832f 55%, #e6cf94)',
          padding: '0.55mm',
          boxSizing: 'border-box',
          zIndex: 4,
          boxShadow: '0 0.3mm 0.8mm rgba(0,0,0,0.35)',
        }}
      >
        <div style={{ width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', background: '#ddd', border: '0.35mm solid #1d1d1d', boxSizing: 'border-box' }}>
          {small && <img src={small} alt="" crossOrigin="anonymous" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', filter: memorial.secondary_photo_path ? undefined : 'grayscale(1)' }} />}
        </div>
      </div>

      {/* age badge */}
      {memorial.age != null && (
        <div
          style={{
            position: 'absolute',
            right: '3.2mm',
            bottom: '3mm',
            width: '12mm',
            height: '12mm',
            borderRadius: '50%',
            padding: '0.55mm',
            boxSizing: 'border-box',
            background: 'linear-gradient(145deg, #e6cf94, #a8832f 55%, #e6cf94)',
            zIndex: 4,
            boxShadow: '0 0.3mm 0.9mm rgba(0,0,0,0.45)',
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              background: 'radial-gradient(circle at 35% 30%, #3a1214, #120405 70%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontFamily: '"Playfair Display", Georgia, serif',
              fontSize: memorial.age >= 100 ? '4.4mm' : '5.6mm',
              fontWeight: 500,
              lineHeight: 1,
              border: '0.25mm solid #e6cf94',
              boxSizing: 'border-box',
            }}
          >
            {memorial.age}
          </div>
        </div>
      )}

      {/* footer credit */}
      <div style={{ position: 'absolute', left: '17mm', top: '69.6mm', fontFamily: 'Inter, sans-serif', fontSize: '1.55mm', color: '#8a8a8a', whiteSpace: 'nowrap', zIndex: 3 }}>
        {donation?.rep_name ? `Received by ${donation.rep_name}  |  ` : ''}TributeTrack
      </div>

      {isVoid && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ transform: 'rotate(-14deg)', border: '0.8mm solid #b91c1c', color: '#b91c1c', fontWeight: 800, fontSize: '9mm', padding: '0.5mm 4mm', letterSpacing: '1mm', background: 'rgba(255,255,255,0.75)' }}>
            VOID
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Scales the true-size receipt for on-screen preview. `width` is the preferred
 * (maximum) width; the preview shrinks to fit narrower containers such as phones.
 */
export function ReceiptPreview({ width, ...props }: { width: number } & Parameters<typeof Receipt>[0]) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(width)
  useLayoutEffect(() => {
    const parent = ref.current?.parentElement
    if (!parent) return
    const update = () => {
      const cs = getComputedStyle(parent)
      const avail = parent.clientWidth - parseFloat(cs.paddingLeft || '0') - parseFloat(cs.paddingRight || '0')
      setW(Math.max(180, Math.min(width, avail > 0 ? avail : width)))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(parent)
    return () => ro.disconnect()
  }, [width])
  const scale = w / (RECEIPT_W_MM * MM_TO_PX)
  return (
    <div ref={ref} style={{ width: w, maxWidth: '100%', height: RECEIPT_H_MM * MM_TO_PX * scale }} className="overflow-hidden rounded-lg shadow-[0_10px_30px_-10px_rgba(0,0,0,0.35)] ring-1 ring-black/5">
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: `${RECEIPT_W_MM}mm` }}>
        <Receipt {...props} />
      </div>
    </div>
  )
}
