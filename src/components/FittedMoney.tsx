import { money } from '../lib/format'
import { useFitText } from '../lib/useFit'

/**
 * Renders a money figure on one line, automatically shrinking the font until
 * the number fits its container — for totals and amounts that can grow very
 * large. The element is inline-block with a max width so its overflow can be
 * measured against the parent.
 */
export function FittedMoney({ value, currency, maxPx = 40, minPx = 13, className = '' }: { value: number | string | null | undefined; currency?: string; maxPx?: number; minPx?: number; className?: string }) {
  const text = money(value, currency || 'GHS')
  const { ref, fontSize } = useFitText<HTMLSpanElement>(text, maxPx, minPx)
  return (
    <span ref={ref} className={`inline-block max-w-full whitespace-nowrap tabular-nums ${className}`} style={{ fontSize }}>
      {text}
    </span>
  )
}
