import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold' | 'outline'
const variants: Record<Variant, string> = {
  primary: 'bg-maroon-800 text-white hover:bg-maroon-700 active:bg-maroon-900 shadow-sm shadow-maroon-900/20',
  secondary: 'bg-white text-stone-800 border border-stone-300 hover:bg-stone-50 hover:border-stone-400 shadow-sm',
  outline: 'border border-maroon-800/30 text-maroon-800 hover:bg-maroon-50',
  ghost: 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
  danger: 'bg-red-700 text-white hover:bg-red-600 shadow-sm',
  gold: 'bg-gold-500 text-maroon-950 hover:bg-gold-400 shadow-sm',
}
const sizes = { sm: 'h-8 px-3 text-[13px] gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-12 px-6 text-[15px] gap-2', xl: 'h-14 px-7 text-base gap-2.5' }

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof sizes; loading?: boolean; icon?: ReactNode }
>(function Button({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest }, ref) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg font-semibold whitespace-nowrap transition select-none focus-visible:ring-4 focus-visible:ring-maroon-600/20 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  )
})

export function Field({ label, hint, error, children, className, required }: { label?: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string; required?: boolean }) {
  return (
    <div className={className}>
      {label && (
        <label className="tt-label">
          {label}
          {required && <span className="ml-0.5 text-maroon-600">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-red-700">{error}</p> : hint ? <p className="mt-1.5 text-xs text-stone-500">{hint}</p> : null}
    </div>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx('tt-input', className)} {...rest} />
})
export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx('tt-input min-h-[84px] resize-y', className)} {...rest} />
}
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx('tt-input cursor-pointer appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-10', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2378716c' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...rest}>
      {children}
    </select>
  )
}

const badgeTones = {
  neutral: 'bg-stone-100 text-stone-700 ring-stone-200',
  green: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-800 ring-red-200',
  maroon: 'bg-maroon-50 text-maroon-800 ring-maroon-200',
  blue: 'bg-sky-50 text-sky-800 ring-sky-200',
  gold: 'bg-amber-50 text-gold-700 ring-gold-300',
}
export function Badge({ tone = 'neutral', children, className, dot }: { tone?: keyof typeof badgeTones; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ring-1 ring-inset', badgeTones[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [keyof typeof badgeTones, string]> = {
    pending: ['amber', 'Pending approval'],
    approved: ['green', 'Active'],
    rejected: ['red', 'Rejected'],
    suspended: ['red', 'Suspended'],
    closed: ['neutral', 'Closed'],
  }
  const [tone, label] = map[status] || ['neutral', status]
  return (
    <Badge tone={tone} dot>
      {label}
    </Badge>
  )
}

export function MethodBadge({ method }: { method: string }) {
  const map: Record<string, [keyof typeof badgeTones, string]> = { cash: ['green', 'Cash'], momo: ['gold', 'MoMo'], bank: ['blue', 'Bank'], cheque: ['neutral', 'Cheque'] }
  const [tone, label] = map[method] || ['neutral', method]
  return <Badge tone={tone}>{label}</Badge>
}

export function LiveDot({ className }: { className?: string }) {
  return <span className={cx('tt-live-dot inline-block h-2.5 w-2.5 rounded-full bg-green-600', className)} />
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('h-5 w-5 animate-spin text-maroon-700', className)} />
}

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-sm text-stone-500">
      <Spinner className="h-7 w-7" />
      {label}
    </div>
  )
}

export function Card({ children, className, title, action, subtitle, bodyClass }: { children: ReactNode; className?: string; title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; bodyClass?: string }) {
  return (
    <section className={cx('tt-card', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            {title && <h3 className="font-display text-[15px] font-bold text-stone-900">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-[13px] text-stone-500">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cx('min-w-0', bodyClass ?? 'p-4 sm:p-5')}>{children}</div>
    </section>
  )
}

export function Stat({ label, value, sub, icon, accent = false, className }: { label: ReactNode; value: ReactNode; sub?: ReactNode; icon?: ReactNode; accent?: boolean; className?: string }) {
  return (
    <div className={cx('relative min-w-0 overflow-hidden rounded-2xl p-4 sm:p-5', accent ? 'bg-gradient-to-br from-maroon-800 to-maroon-950 text-white shadow-lg shadow-maroon-900/20' : 'tt-card', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className={cx('text-[12px] font-semibold tracking-wider uppercase', accent ? 'text-gold-300' : 'text-stone-500')}>{label}</p>
        {icon && <span className={cx('rounded-lg p-2', accent ? 'bg-white/10 text-gold-300' : 'bg-maroon-50 text-maroon-700')}>{icon}</span>}
      </div>
      <p className={cx('mt-2 font-display text-[1.45rem] leading-tight font-bold break-words tabular-nums sm:text-[1.65rem]', accent ? 'text-white' : 'text-stone-900')}>{value}</p>
      {sub && <p className={cx('mt-1 text-[13px]', accent ? 'text-white/70' : 'text-stone-500')}>{sub}</p>}
    </div>
  )
}

export function Empty({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-4 rounded-2xl bg-maroon-50 p-4 text-maroon-700">{icon}</div>}
      <h4 className="font-display text-base font-bold text-stone-900">{title}</h4>
      {body && <p className="mt-1.5 max-w-md text-sm text-stone-500">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Alert({ tone = 'info', children, className, title }: { tone?: 'info' | 'warn' | 'error' | 'success'; children: ReactNode; className?: string; title?: ReactNode }) {
  const t = {
    info: ['bg-sky-50 border-sky-200 text-sky-900', <Info key="i" className="h-5 w-5 text-sky-700" />],
    warn: ['bg-amber-50 border-amber-200 text-amber-900', <AlertTriangle key="w" className="h-5 w-5 text-amber-700" />],
    error: ['bg-red-50 border-red-200 text-red-900', <AlertTriangle key="e" className="h-5 w-5 text-red-700" />],
    success: ['bg-emerald-50 border-emerald-200 text-emerald-900', <CheckCircle2 key="s" className="h-5 w-5 text-emerald-700" />],
  }[tone]
  return (
    <div className={cx('flex gap-3 rounded-xl border px-4 py-3 text-sm', t[0] as string, className)}>
      <span className="mt-px shrink-0">{t[1]}</span>
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5 opacity-90' : ''}>{children}</div>
      </div>
    </div>
  )
}

export function Modal({ open, onClose, title, children, footer, size = 'md', subtitle }: { open: boolean; onClose: () => void; title?: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  const w = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size]
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="tt-fade absolute inset-0 bg-stone-950/50 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('tt-fade-up relative flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl', w)}>
        {title && (
          <div className="flex items-start justify-between gap-4 border-b border-stone-100 px-5 py-4">
            <div>
              <h3 className="font-display text-base font-bold text-stone-900">{title}</h3>
              {subtitle && <p className="mt-0.5 text-[13px] text-stone-500">{subtitle}</p>}
            </div>
            <button onClick={onClose} className="-m-1 cursor-pointer rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-stone-100 bg-stone-50/60 px-5 py-3.5">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

// ---------- Toasts ----------
type Toast = { id: number; tone: 'success' | 'error' | 'info'; text: string }
const ToastCtx = createContext<(text: string, tone?: Toast['tone']) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const push = useCallback((text: string, tone: Toast['tone'] = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, tone, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 6000 : 3500)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-3 z-[90] flex flex-col items-center gap-2 px-3 sm:top-auto sm:right-5 sm:bottom-5 sm:left-auto sm:items-end">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={cx(
                'tt-fade-up pointer-events-auto flex max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg',
                t.tone === 'success' && 'border-emerald-200 bg-white text-emerald-900',
                t.tone === 'error' && 'border-red-200 bg-white text-red-900',
                t.tone === 'info' && 'border-stone-200 bg-white text-stone-800',
              )}
            >
              {t.tone === 'success' ? <CheckCircle2 className="mt-px h-4.5 w-4.5 shrink-0 text-emerald-600" /> : t.tone === 'error' ? <AlertTriangle className="mt-px h-4.5 w-4.5 shrink-0 text-red-600" /> : <Info className="mt-px h-4.5 w-4.5 shrink-0 text-stone-500" />}
              {t.text}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  )
}
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastCtx)

export function Segmented<T extends string>({ value, onChange, options, className, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string; size?: 'md' | 'lg' }) {
  return (
    <div className={cx('inline-flex max-w-full rounded-xl bg-stone-100 p-1', className)}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 cursor-pointer rounded-lg font-semibold whitespace-nowrap transition',
            size === 'lg' ? 'px-2.5 py-2.5 text-sm sm:px-4 sm:text-[15px]' : 'px-2.5 py-1.5 text-[13px] sm:px-3',
            value === o.value ? 'bg-white text-maroon-800 shadow-sm ring-1 ring-stone-200' : 'text-stone-500 hover:text-stone-800',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
