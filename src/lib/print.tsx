import type { ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'

let root: Root | null = null
let host: HTMLDivElement | null = null

function ensureHost() {
  if (!host) {
    host = document.createElement('div')
    host.className = 'tt-print-root'
    document.body.appendChild(host)
    root = createRoot(host)
  }
  return { host, root: root! }
}

function setPageStyle(css: string) {
  let el = document.getElementById('tt-page-style') as HTMLStyleElement | null
  if (!el) {
    el = document.createElement('style')
    el.id = 'tt-page-style'
    document.head.appendChild(el)
  }
  el.textContent = css
}

async function waitForAssets(container: HTMLElement) {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
  if (fonts) await fonts.ready
  const imgs = Array.from(container.querySelectorAll('img'))
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve()
          const done = () => resolve()
          img.addEventListener('load', done, { once: true })
          img.addEventListener('error', done, { once: true })
          setTimeout(done, 6000)
        }),
    ),
  )
}

export type PageSize = 'A7-landscape' | 'A7-portrait' | 'A4'

const PAGE_CSS: Record<PageSize, string> = {
  'A7-landscape': '@page { size: 105mm 74mm; margin: 0; } @media print { .tt-print-page { width: 105mm; height: 74mm; overflow: hidden; page-break-after: always; break-after: page; } .tt-print-page:last-child { page-break-after: auto; break-after: auto; } }',
  'A7-portrait': '@page { size: 74mm 105mm; margin: 0; } @media print { .tt-print-page { width: 74mm; height: 105mm; overflow: hidden; display: flex; align-items: center; justify-content: center; page-break-after: always; break-after: page; } .tt-print-page > * { transform: rotate(90deg); } .tt-print-page:last-child { page-break-after: auto; } }',
  A4: '@page { size: A4; margin: 12mm; } @media print { .tt-print-page { width: 100%; } }',
}

/** Renders the given pages off-screen and opens the system print dialog.
 * If `filename` is given, the document title is set to it so the browser's
 * "Save as PDF" uses it as the default file name (restored after printing). */
export async function printPages(pages: ReactNode[], size: PageSize = 'A7-landscape', filename?: string) {
  const { host, root } = ensureHost()
  setPageStyle(PAGE_CSS[size])
  root.render(
    <>
      {pages.map((p, i) => (
        <div className="tt-print-page" key={i}>
          {p}
        </div>
      ))}
    </>,
  )
  await new Promise((r) => setTimeout(r, 60))
  await waitForAssets(host)
  document.body.classList.add('tt-printing')
  // Set the document title so the print-to-PDF filename is meaningful. The
  // title must be committed by the browser before print() is called, so we
  // set it here and wait a frame before opening the print dialog.
  const prevTitle = document.title
  if (filename) document.title = filename
  const cleanup = () => {
    document.body.classList.remove('tt-printing')
    document.title = prevTitle
    window.removeEventListener('afterprint', cleanup)
  }
  window.addEventListener('afterprint', cleanup)
  // Let the browser process the title change, then print.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  window.print()
  // Some mobile browsers return immediately; keep the content mounted until afterprint fires.
  setTimeout(() => {
    if (!document.body.classList.contains('tt-printing')) root.render(<></>)
  }, 120000)
}
