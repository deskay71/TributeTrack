import { createRoot } from 'react-dom/client'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import { Receipt, RECEIPT_W_MM, RECEIPT_H_MM } from '../components/Receipt'
import type { Donation, Memorial } from './types'
import { getPrintPrefs } from './booth'
import { receiptFilename } from './receipts'

/** Wait for all images in a container to load (or give up after a timeout). */
function waitForImages(container: HTMLElement) {
  const imgs = Array.from(container.querySelectorAll('img'))
  return Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve()
          img.addEventListener('load', () => resolve(), { once: true })
          img.addEventListener('error', () => resolve(), { once: true })
          setTimeout(resolve, 6000)
        }),
    ),
  )
}

/**
 * Downloads a donation receipt as a PDF file named
 * `<donor>_<deceased>_TT.pdf`, generated directly in the browser — no print
 * dialog involved, so the filename is fully under our control.
 *
 * Renders the true-size A7 receipt off-screen, captures it to a canvas, and
 * writes it into a single-page A7-landscape PDF.
 */
export async function downloadReceiptPdf(memorial: Memorial, donation: Donation) {
  const prefs = getPrintPrefs()
  const filename = receiptFilename(donation, memorial)

  // Render the receipt off-screen at true size.
  const host = document.createElement('div')
  host.className = 'tt-download-root'
  host.style.cssText = 'position:fixed;left:-99999px;top:0;'
  document.body.appendChild(host)
  const root = createRoot(host)
  root.render(<Receipt memorial={memorial} donation={donation} mono={prefs.mono} />)

  try {
    // Let React commit, then wait for fonts and images.
    await new Promise((r) => setTimeout(r, 80))
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
    if (fonts) await fonts.ready
    await waitForImages(host)

    // Capture at high resolution for a crisp PDF.
    const canvas = await html2canvas(host, {
      scale: 3,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    })

    // Build a single-page A7-landscape PDF and fill it with the capture.
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [RECEIPT_W_MM, RECEIPT_H_MM] })
    const imgData = canvas.toDataURL('image/jpeg', 0.95)
    pdf.addImage(imgData, 'JPEG', 0, 0, RECEIPT_W_MM, RECEIPT_H_MM, undefined, 'FAST')
    pdf.save(filename)
  } finally {
    root.unmount()
    host.remove()
  }
}
