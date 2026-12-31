import { Json, Section } from '../api/client'

export const it = (v: unknown): string => {
  if (!v) return ''
  if (typeof v === 'string') return v
  const o = v as Record<string, string>
  return o.it ?? o.en ?? Object.values(o)[0] ?? ''
}

export const setIt = (old: unknown, next: string) => ({
  ...(old && typeof old === 'object' ? (old as Json) : {}),
  it: next,
})

/** Copia immutabile con il valore impostato al percorso "a.0.b". */
export function setPath(obj: any, path: string[], value: (old: any) => any): any {
  const [head, ...rest] = path
  const copy: any = Array.isArray(obj) ? [...obj] : { ...obj }
  copy[head] = rest.length ? setPath(copy[head] ?? {}, rest, value) : value(copy[head])
  return copy
}

export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return 'sec_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function makeSection(type: string, content: Json): Section {
  return {
    id: newId(),
    type,
    content: structuredClone(content),
    design: {},
    layout: { columns: 1, alignment: 'center' },
    settings: { animation: '', anchorId: '' },
  }
}

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export const SECTION_LABELS: Record<string, [string, string]> = {
  header: ['Intestazione', 'Logo, menu e pulsante'],
  hero: ['Copertina', 'Grande titolo con immagine'],
  about: ['Chi siamo', 'Testo e foto'],
  services: ['Servizi', 'Schede con prezzo'],
  features: ['Punti di forza', 'Perché sceglierti'],
  menu: ['Menu / Listino', 'Categorie, piatti e prezzi'],
  gallery: ['Galleria', 'Foto ingrandibili'],
  testimonials: ['Recensioni', 'Parole dei clienti'],
  pricing: ['Prezzi', 'Piani e pacchetti'],
  team: ['Team', 'Le persone'],
  events: ['Eventi', 'Appuntamenti in programma'],
  blog: ['Notizie', 'Articoli'],
  faq: ['FAQ', 'Domande frequenti'],
  cta: ['Invito all’azione', 'Fascia con pulsante'],
  booking: ['Prenotazione', 'Link o widget'],
  contact: ['Contatti', 'Recapiti, orari e modulo'],
  map: ['Mappa', 'Dove siamo'],
  footer: ['Piè di pagina', 'Social e note legali'],
}

export const label = (type: string) => SECTION_LABELS[type]?.[0] || type
