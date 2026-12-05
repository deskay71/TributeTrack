import { money } from '../lib/format'
import { useFitText } from '../lib/useFit'

/** Masked stand-in shown when amounts are hidden (eye toggle). */
function masked(currency?: string) {
  const sym = currency === 'GHS' ? 'GH₵' : currency ? `${currency} ` : ''
  return `${sym}••••••`
}

/**
 * Renders a money figure on one line, automatically shrinking the font until
 * the number fits its container — for totals and amounts that can grow very
 * large. The element is inline-block with a max width so its overflow can be
 * measured against the parent.
 *
 * When `hidden` is true the figure is replaced with a masked placeholder so
 * bystanders cannot read the amount.
 */
export function FittedMoney({ value, currency, maxPx = 40, minPx = 9, hidden = false, className = '' }: { value: number | string | null | undefined; currency?: string; maxPx?: number; minPx?: number; hidden?: boolean; className?: string }) {
  const text = hidden ? masked(currency) : money(value, currency || 'GHS')
  const { ref, fontSize } = useFitText<HTMLSpanElement>(text, maxPx, minPx)
  return (
    <span ref={ref} className={`inline-block max-w-full whitespace-nowrap tabular-nums ${className}`} style={{ fontSize }}>
      {text}
    </span>
  )
}
