import { LogoMark, Wordmark } from './Logo'

export function Preloader({ leaving = false }: { leaving?: boolean }) {
  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-maroon-950 transition-opacity duration-500 ${leaving ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      role="status"
      aria-label="Loading TributeTrack"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{ background: 'radial-gradient(60% 50% at 50% 42%, rgba(143,29,38,0.55) 0%, rgba(35,5,7,0) 70%)' }}
      />
      <div className="relative flex flex-col items-center">
        <div className="relative">
          <div className="tt-logo-glow absolute inset-[-18px] rounded-full bg-gold-500/15 blur-2xl" />
          <LogoMark size={112} animated tone="light" />
        </div>
        <div className="tt-fade-up mt-7 text-[2.1rem] leading-none" style={{ animationDelay: '1.05s' }}>
          <Wordmark tone="light" />
        </div>
        <p
          className="tt-fade-up mt-3 font-serif text-[1.05rem] tracking-wide text-gold-300/90 italic"
          style={{ animationDelay: '1.35s' }}
        >
          Every contribution. Accounted for.
        </p>
        <div className="tt-fade mt-9 h-[2px] w-44 overflow-hidden rounded-full bg-white/10" style={{ animationDelay: '0.4s' }}>
          <div className="tt-progress h-full w-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-300" />
        </div>
      </div>
    </div>
  )
}
