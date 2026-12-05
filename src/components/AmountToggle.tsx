import { Eye, EyeOff } from 'lucide-react'
import { useAmountHidden } from '../lib/useAmountHidden'
import { cx } from './ui'

/** Eye button that reveals or hides every money amount on the booth board
 * and the user's booth page (state is shared and persisted in localStorage).
 * Useful when bystanders should not see the figures. */
export function AmountToggle({ className }: { className?: string }) {
  const { hidden, toggle } = useAmountHidden()
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={hidden ? 'Show amounts' : 'Hide amounts'}
      title={hidden ? 'Show amounts' : 'Hide amounts'}
      className={cx(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm font-semibold text-white/80 transition hover:bg-white/20',
        className,
      )}
    >
      {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      {hidden ? 'Show amounts' : 'Hide amounts'}
    </button>
  )
}
