import { useEffect } from 'react'
import { Delete } from 'lucide-react'
import { cx } from './ui'

export function PinPad({ value, onChange, onSubmit, length = 6, disabled }: { value: string; onChange: (v: string) => void; onSubmit: () => void; length?: number; disabled?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (disabled) return
      if (/^\d$/.test(e.key) && value.length < length) onChange(value + e.key)
      else if (e.key === 'Backspace') onChange(value.slice(0, -1))
      else if (e.key === 'Enter' && value.length >= 4) onSubmit()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [value, onChange, onSubmit, length, disabled])

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok']
  return (
    <div className="mx-auto w-full max-w-[300px]">
      <div className="mb-6 flex justify-center gap-3">
        {Array.from({ length: Math.max(4, value.length) }).map((_, i) => (
          <span key={i} className={cx('h-3.5 w-3.5 rounded-full border-2 transition', i < value.length ? 'border-maroon-800 bg-maroon-800' : 'border-stone-300')} />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {keys.map((k) =>
          k === 'del' ? (
            <button key={k} type="button" disabled={disabled} onClick={() => onChange(value.slice(0, -1))} className="flex h-16 cursor-pointer items-center justify-center rounded-2xl text-stone-500 transition hover:bg-stone-100 active:scale-95" aria-label="Delete">
              <Delete className="h-6 w-6" />
            </button>
          ) : k === 'ok' ? (
            <button key={k} type="button" disabled={disabled || value.length < 4} onClick={onSubmit} className="flex h-16 cursor-pointer items-center justify-center rounded-2xl bg-maroon-800 text-base font-bold text-white transition hover:bg-maroon-700 active:scale-95 disabled:opacity-40">
              Enter
            </button>
          ) : (
            <button key={k} type="button" disabled={disabled} onClick={() => value.length < length && onChange(value + k)} className="h-16 cursor-pointer rounded-2xl border border-stone-200 bg-white font-display text-2xl font-semibold text-stone-800 shadow-sm transition hover:border-maroon-300 hover:bg-maroon-50 active:scale-95">
              {k}
            </button>
          ),
        )}
      </div>
    </div>
  )
}
