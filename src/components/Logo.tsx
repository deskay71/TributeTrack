interface LogoMarkProps {
  size?: number
  animated?: boolean
  tone?: 'light' | 'dark'
  className?: string
}

// Mourning ribbon whose right tail resolves into a check mark, enclosed in a seal ring:
// remembrance + accountability.
export const RIBBON_PATH =
  'M21 51 L32 31 C36 24 40 18 36.5 13 C34 9.5 30 9.5 27.5 13 C24 18 28 24 32 31 L37.5 40.5 L49 23'

export function LogoMark({ size = 40, animated = false, tone = 'dark', className = '' }: LogoMarkProps) {
  const ribbon = tone === 'dark' ? '#5c0f14' : '#faf7f2'
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`${animated ? '' : 'tt-logo-static'} ${className}`}
      aria-hidden="true"
    >
      <circle
        className="tt-logo-ring"
        style={{ ['--len' as string]: 160 }}
        cx="32"
        cy="32"
        r="25"
        fill="none"
        stroke="#c9a24a"
        strokeWidth="2"
        strokeLinecap="round"
        transform="rotate(-90 32 32)"
      />
      <path
        className="tt-logo-ribbon"
        style={{ ['--len' as string]: 120 }}
        d={RIBBON_PATH}
        fill="none"
        stroke={ribbon}
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Wordmark({ tone = 'dark', className = '' }: { tone?: 'light' | 'dark'; className?: string }) {
  return (
    <span className={`font-display font-bold tracking-tight ${tone === 'dark' ? 'text-maroon-900' : 'text-ivory'} ${className}`}>
      Tribute<span className={tone === 'dark' ? 'text-gold-600' : 'text-gold-400'}>Track</span>
    </span>
  )
}

export function Logo({ size = 34, tone = 'dark', className = '' }: { size?: number; tone?: 'light' | 'dark'; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} tone={tone} />
      <Wordmark tone={tone} className="text-[1.2rem]" />
    </span>
  )
}
