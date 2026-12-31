import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export type Viewport = 'desktop' | 'tablet' | 'mobile'

/**
 * Anteprima del sito. Il primo HTML viene caricato nell'iframe; i successivi
 * sostituiscono solo contenuto e stile, senza perdere la posizione di scorrimento.
 */
export default function Preview({ html, pageId, viewport, selectedId, scrollToken }: {
  html: string
  pageId: string
  viewport: Viewport
  selectedId: string | null
  scrollToken: number
}) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [size, setSize] = useState({ w: 1000, h: 700 })
  const [initial, setInitial] = useState({ pageId: '', html: '' })
  const [loaded, setLoaded] = useState(0)

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  function mark() {
    const doc = frame.current?.contentDocument
    doc?.querySelectorAll('[data-section-id]').forEach((el) => el.classList.toggle('wb-selected', el.getAttribute('data-section-id') === selectedId))
  }

  useEffect(() => {
    if (!html) return
    const doc = frame.current?.contentDocument
    const win = frame.current?.contentWindow as (Window & { wbInit?: () => void }) | null | undefined
    const root = doc?.getElementById('wb-root')
    if (initial.pageId !== pageId || !doc || !root || !win?.wbInit) {
      setInitial({ pageId, html })
      return
    }
    const apply = () => {
      const next = new DOMParser().parseFromString(html, 'text/html')
      doc.getElementById('wb-theme')!.textContent = next.getElementById('wb-theme')!.textContent
      next.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
        const href = link.getAttribute('href')
        if (![...doc.querySelectorAll('link')].some((l) => l.getAttribute('href') === href)) doc.head.appendChild(doc.importNode(link, true))
      })
      root.innerHTML = next.getElementById('wb-root')!.innerHTML
      win.wbInit!()
      mark()
    }
    // Non interrompere chi sta scrivendo direttamente nell'anteprima.
    const active = doc.activeElement as HTMLElement | null
    if (active?.hasAttribute('data-edit')) active.addEventListener('focusout', () => setTimeout(apply, 0), { once: true })
    else apply()
  }, [html, pageId])

  useEffect(mark, [selectedId, loaded])

  useEffect(() => {
    if (!scrollToken || !selectedId) return
    // Scorre solo l'iframe: scrollIntoView sposterebbe anche i contenitori dell'editor.
    const win = frame.current?.contentWindow
    const el = frame.current?.contentDocument?.querySelector(`[data-section-id="${selectedId}"]`)
    if (win && el) win.scrollTo({ top: el.getBoundingClientRect().top + win.scrollY - 80, behavior: 'smooth' })
  }, [scrollToken])

  const target = viewport === 'mobile' ? 390 : viewport === 'tablet' ? 768 : Math.max(1200, size.w)
  const scale = Math.min(1, size.w / target)

  return (
    <div ref={box} className="relative h-full w-full overflow-clip">
      <div className="absolute top-0 overflow-clip rounded-lg bg-white shadow-2xl" style={{ width: target * scale, height: size.h, left: (size.w - target * scale) / 2 }}>
        <iframe ref={frame} title="Anteprima sito" className="origin-top-left border-0" srcDoc={initial.html} onLoad={() => setLoaded((n) => n + 1)}
          style={{ width: target, height: size.h / scale, transform: `scale(${scale})` }} />
      </div>
    </div>
  )
}
