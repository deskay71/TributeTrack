import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { TOUR_STEPS, type TourStep, isTourDone, markTourDone } from '../lib/tour'
import { cx } from './ui'

type Rect = { top: number; left: number; width: number; height: number }

function findTarget(target: string | undefined): Rect | null {
  if (!target) return null
  const nodes = Array.from(document.querySelectorAll(`[data-tour="${target}"]`))
  for (const n of nodes) {
    const r = (n as HTMLElement).getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return { top: r.top, left: r.left, width: r.width, height: r.height }
  }
  return null
}

const TourCtx = createContext<{ openTour: () => void }>({ openTour: () => {} })

/** Open the onboarding tour from anywhere under the memorial layout. */
export function useTour() {
  return useContext(TourCtx)
}

/** First-run onboarding tour: spotlights each feature and explains it, with
 * Next/Prev/Skip controls. Auto-starts the first time a family head opens a
 * memorial (unless already completed/skipped); can be replayed via
 * `useTour().openTour()`. */
export function TourProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [idx, setIdx] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const navigate = useNavigate()
  const loc = useLocation()
  const measureTimer = useRef<number | null>(null)

  const step: TourStep = TOUR_STEPS[idx]

  const openTour = useCallback(() => {
    setIdx(0)
    setOpen(true)
  }, [])

  // Auto-start on first visit to a memorial.
  useEffect(() => {
    if (!isTourDone()) {
      const t = setTimeout(() => openTour(), 700)
      return () => clearTimeout(t)
    }
  }, [openTour])

  const close = useCallback(() => {
    setOpen(false)
    markTourDone()
  }, [])

  const measure = useCallback(() => {
    setRect(findTarget(step.target))
  }, [step.target])

  // Navigate to the step's route, then measure the target once it renders.
  useEffect(() => {
    if (!open) return
    if (step.path !== undefined) {
      const memId = loc.pathname.split('/')[3]
      const target = step.path === '' ? `/app/m/${memId}` : `/app/m/${memId}/${step.path}`
      if (loc.pathname !== target) navigate(target, { replace: true })
    }
  }, [open, idx, step.path, loc.pathname, navigate])

  useLayoutEffect(() => {
    if (!open) return
    if (measureTimer.current) window.clearTimeout(measureTimer.current)
    measureTimer.current = window.setTimeout(measure, 120)
    return () => {
      if (measureTimer.current) window.clearTimeout(measureTimer.current)
    }
  }, [open, idx, loc.pathname, measure])

  // Re-measure on scroll/resize so the spotlight tracks the element.
  useEffect(() => {
    if (!open || !step.target) return
    const onScroll = () => measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [open, step.target, measure])

  const next = () => (idx < TOUR_STEPS.length - 1 ? setIdx(idx + 1) : close())
  const prev = () => idx > 0 && setIdx(idx - 1)
  const skip = () => close()

  const vw = window.innerWidth
  const vh = window.innerHeight

  const hasTarget = Boolean(step.target)
  const tipW = 340
  let tipLeft = rect ? rect.left + rect.width / 2 - tipW / 2 : vw / 2 - tipW / 2
  tipLeft = Math.max(12, Math.min(tipLeft, vw - tipW - 12))
  const tipBelow = rect ? rect.top + rect.height + 12 : vh / 2 - 90
  const tipAbove = rect ? rect.top - 12 : vh / 2 - 90
  const tipTop = rect ? (tipBelow + 200 > vh ? Math.max(12, tipAbove - 200) : tipBelow) : tipAbove

  return (
    <TourCtx.Provider value={{ openTour }}>
      {children}
      {open && (
        <div className="fixed inset-0 z-[100]" aria-live="polite">
          {/* spotlight hole + dark overlay */}
          {hasTarget && rect && (
            <div
              className="pointer-events-none fixed"
              style={{
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height,
                boxShadow: '0 0 0 9999px rgba(20,8,10,0.72)',
                borderRadius: 10,
                transition: 'all .2s ease',
              }}
            />
          )}

          {/* tooltip card */}
          <div
            className={cx(
              'pointer-events-auto fixed w-[min(340px,calc(100vw-24px))] rounded-2xl border border-white/10 bg-white p-5 shadow-2xl',
              hasTarget ? '' : 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2',
            )}
            style={hasTarget ? { left: tipLeft, top: tipTop } : undefined}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-maroon-900">{step.title}</h3>
              <button
                type="button"
                onClick={skip}
                aria-label="Skip tour"
                className="cursor-pointer rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">{step.body}</p>

            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={prev}
                disabled={idx === 0}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-stone-500 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <div className="flex items-center gap-1.5">
                {idx > 0 && (
                  <span className="text-xs font-medium text-stone-400">
                    {idx + 1}/{TOUR_STEPS.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={skip}
                  className="cursor-pointer rounded-lg px-3 py-1.5 text-sm font-semibold text-stone-500 transition hover:bg-stone-100"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={next}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-maroon-800 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-maroon-700"
                >
                  {idx === TOUR_STEPS.length - 1 ? 'Finish' : 'Next'}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </TourCtx.Provider>
  )
}
