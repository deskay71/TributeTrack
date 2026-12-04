import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Logo, LogoMark, Wordmark } from './Logo'

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-maroon-950 lg:block">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(70% 60% at 30% 30%, rgba(143,29,38,0.6) 0%, rgba(35,5,7,0) 70%)' }} />
        <svg className="absolute -right-24 -bottom-24 h-[520px] w-[520px] opacity-[0.08]" viewBox="0 0 100 100">
          {[10, 18, 26, 34, 42, 50].map((r) => (
            <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#e6cf94" strokeWidth="0.4" />
          ))}
        </svg>
        <div className="relative flex h-full flex-col justify-between p-12">
          <Link to="/" className="inline-flex items-center gap-3">
            <LogoMark size={40} tone="light" />
            <Wordmark tone="light" className="text-xl" />
          </Link>
          <div>
            <p className="font-serif text-[2.6rem] leading-tight text-white">
              Every contribution.
              <br />
              <span className="text-gold-300 italic">Accounted for.</span>
            </p>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-white/65">
              Live funeral donation management with printed acknowledgements, family representative controls and complete financial reports.
            </p>
          </div>
          <p className="text-xs text-white/40">Secure and audited. Built for Ghanaian funerals.</p>
        </div>
      </aside>
      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[420px]">
          <Link to="/" className="mb-10 inline-block lg:hidden">
            <Logo />
          </Link>
          <h1 className="font-display text-[1.75rem] font-bold tracking-tight text-stone-900">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-stone-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-stone-500">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
