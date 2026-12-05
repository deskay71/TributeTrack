import { useLayoutEffect, useRef, useState } from 'react'

/** Hard floor (px) the font may shrink to. Below this a figure would become
 * unreadable; above it the amount always stays on one line, shrinking until
 * it fits its container instead of overflowing. */
const HARD_FLOOR = 5

/**
 * Shrink a single line of text (rendered with whitespace: nowrap) until it
 * fits its container. Used for money figures that can grow very large — the
 * fitted font size keeps the number on one line without overflowing.
 *
 * The font shrinks from maxPx down to minPx; if it still overflows at minPx
 * (very large figures in a narrow container), it keeps shrinking to
 * HARD_FLOOR so the amount always remains on one line rather than spilling
 * out or wrapping.
 */
export function useFitText<T extends HTMLElement = HTMLElement>(text: string, maxPx: number, minPx = 9) {
  const ref = useRef<T>(null)
  const [fontSize, setFontSize] = useState(maxPx)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      let s = maxPx
      el.style.fontSize = `${s}px`
      while (s > minPx && el.scrollWidth > el.clientWidth + 1) {
        s -= 1
        el.style.fontSize = `${s}px`
      }
      // Extremely large figures: keep shrinking below the preferred floor so
      // the amount always stays on one line instead of overflowing.
      while (s > HARD_FLOOR && el.scrollWidth > el.clientWidth + 1) {
        s -= 1
        el.style.fontSize = `${s}px`
      }
      setFontSize(s)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    const fonts = typeof document !== 'undefined' && document.fonts ? document.fonts.ready : null
    fonts?.then(measure).catch(() => {})
    return () => ro.disconnect()
  }, [text, maxPx, minPx])

  return { ref, fontSize }
}
