import { useLayoutEffect, useRef, useState } from 'react'

/**
 * Shrink a single line of text (rendered with whitespace: nowrap) until it
 * fits its container. Used for money figures that can grow very large — the
 * fitted font size keeps the number on one line without overflowing.
 */
export function useFitText<T extends HTMLElement = HTMLElement>(text: string, maxPx: number, minPx = 13) {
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
