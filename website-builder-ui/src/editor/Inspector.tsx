import { useState } from 'react'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { Json, Section } from '../api/client'
import { it, label, move, setIt } from '../lib/content'
import { Button, Check, Color, ListEditor, Select, Text } from '../ui/kit'
import { ImageField, MediaLibrary, mediaUrl } from '../ui/media'

type Kind = 'i18n' | 'i18nArea' | 'str' | 'date' | 'image' | 'cta' | 'bool' | 'features'
type F = [key: string, label: string, kind: Kind]
type ListSpec = { key: string; label: string; titleKey: string; fields: F[] }

const HEADING: F = ['heading', 'Titolo', 'i18n']

const FIELDS: Record<string, F[]> = {
  header: [['siteName', 'Nome nel menu', 'i18n'], ['logoMediaId', 'Logo', 'image'], ['cta', 'Pulsante', 'cta'], ['sticky', 'Resta visibile scorrendo', 'bool']],
  hero: [HEADING, ['subheading', 'Sottotitolo', 'i18nArea'], ['mediaId', 'Immagine di sfondo', 'image'], ['cta', 'Pulsante principale', 'cta'], ['secondaryCta', 'Secondo pulsante', 'cta']],
  about: [HEADING, ['body', 'Testo', 'i18nArea'], ['mediaId', 'Foto', 'image'], ['cta', 'Pulsante', 'cta']],
  cta: [HEADING, ['body', 'Testo', 'i18nArea'], ['cta', 'Pulsante', 'cta']],
  contact: [HEADING, ['phone', 'Telefono (vuoto = Impostazioni)', 'str'], ['email', 'Email (vuoto = Impostazioni)', 'str'], ['address', 'Indirizzo (vuoto = Impostazioni)', 'i18n'], ['showForm', 'Mostra il modulo di contatto', 'bool']],
  map: [HEADING, ['address', 'Indirizzo (vuoto = Impostazioni)', 'str'], ['embedUrl', 'Link di incorporamento (facoltativo)', 'str']],
  booking: [HEADING, ['body', 'Testo', 'i18nArea'], ['cta', 'Pulsante (link esterno)', 'cta'], ['embedUrl', 'Widget di prenotazione (URL https)', 'str']],
  footer: [['copyright', 'Testo finale', 'i18n']],
}

const LISTS: Record<string, ListSpec> = {
  services: { key: 'items', label: 'Servizi', titleKey: 'title', fields: [['title', 'Nome', 'i18n'], ['description', 'Descrizione', 'i18nArea'], ['price', 'Prezzo', 'str'], ['icon', 'Icona (emoji)', 'str'], ['mediaId', 'Foto', 'image']] },
  features: { key: 'items', label: 'Punti di forza', titleKey: 'title', fields: [['title', 'Titolo', 'i18n'], ['description', 'Descrizione', 'i18nArea'], ['icon', 'Icona (emoji)', 'str'], ['mediaId', 'Foto', 'image']] },
  testimonials: { key: 'items', label: 'Recensioni', titleKey: 'author', fields: [['quote', 'Recensione', 'i18nArea'], ['author', 'Autore', 'str'], ['role', 'Provenienza', 'str'], ['avatarMediaId', 'Foto', 'image']] },
  pricing: { key: 'items', label: 'Piani', titleKey: 'name', fields: [['name', 'Nome', 'i18n'], ['price', 'Prezzo', 'str'], ['period', 'Periodo (es. /mese)', 'str'], ['features', 'Cosa include (una per riga)', 'features'], ['cta', 'Pulsante', 'cta'], ['highlighted', 'Metti in evidenza', 'bool']] },
  faq: { key: 'items', label: 'Domande', titleKey: 'question', fields: [['question', 'Domanda', 'i18n'], ['answer', 'Risposta', 'i18nArea']] },
  team: { key: 'members', label: 'Persone', titleKey: 'name', fields: [['name', 'Nome', 'str'], ['role', 'Ruolo', 'i18n'], ['bio', 'Biografia', 'i18nArea'], ['photoMediaId', 'Foto', 'image']] },
  events: { key: 'items', label: 'Eventi', titleKey: 'title', fields: [['title', 'Titolo', 'i18n'], ['date', 'Data', 'date'], ['place', 'Luogo', 'i18n'], ['description', 'Descrizione', 'i18nArea']] },
  blog: { key: 'items', label: 'Articoli', titleKey: 'title', fields: [['title', 'Titolo', 'i18n'], ['date', 'Data', 'date'], ['excerpt', 'Anteprima', 'i18nArea'], ['body', 'Testo completo', 'i18nArea'], ['mediaId', 'Foto', 'image']] },
}

function Fields({ websiteId, fields, data, onChange }: { websiteId: string; fields: F[]; data: Json; onChange: (next: Json) => void }) {
  const set = (key: string, value: unknown) => onChange({ ...data, [key]: value })
  return (
    <>
      {fields.map(([key, name, kind]) => {
        const value = data[key]
        if (kind === 'image') return <ImageField key={key} websiteId={websiteId} label={name} value={value} onChange={(id) => set(key, id)} />
        if (kind === 'bool') return <Check key={key} label={name} checked={key === 'highlighted' ? Boolean(value) : value !== false} onChange={(v) => set(key, v)} />
        if (kind === 'cta') {
          const cta: Json = value || {}
          return (
            <div key={key} className="space-y-2 rounded-lg border border-white/10 p-2.5">
              <Text label={`${name}: testo`} value={it(cta.label)} placeholder="Vuoto = nessun pulsante" onChange={(v) => set(key, { href: cta.href || '#contact', label: setIt(cta.label, v) })} />
              <Text label="Collegamento" value={cta.href || ''} hint="#contact, /pagina, https://…, tel:, mailto:" onChange={(v) => set(key, { label: cta.label || { it: '' }, href: v })} />
            </div>
          )
        }
        if (kind === 'features') {
          return <Text key={key} label={name} rows={4} value={(value || []).map(it).join('\n')} onChange={(v) => set(key, v.split('\n').map((line) => ({ it: line })))} />
        }
        const i18n = kind.startsWith('i18n')
        return (
          <Text key={key} label={name} rows={kind === 'i18nArea' ? 4 : undefined} type={kind === 'date' ? 'date' : 'text'}
            value={i18n ? it(value) : value || ''}
            onChange={(v) => set(key, i18n ? setIt(value, v) : v)} />
        )
      })}
    </>
  )
}

function MenuEditor({ groups, onChange }: { groups: Json[]; onChange: (g: Json[]) => void }) {
  return (
    <ListEditor label="Categorie" items={groups} onChange={onChange} create={() => ({ name: { it: 'Nuova categoria' }, items: [] })} title={(g) => it(g.name)}>
      {(g, setGroup) => (
        <>
          <Text label="Nome categoria" value={it(g.name)} onChange={(v) => setGroup({ ...g, name: setIt(g.name, v) })} />
          <ListEditor label="Voci" items={(g.items || []) as Json[]} onChange={(items) => setGroup({ ...g, items })}
            create={() => ({ name: { it: '' }, price: '', description: { it: '' } })} title={(d) => `${it(d.name)} ${d.price || ''}`.trim()}>
            {(d, setDish) => (
              <>
                <Text label="Nome" value={it(d.name)} onChange={(v) => setDish({ ...d, name: setIt(d.name, v) })} />
                <Text label="Prezzo" value={d.price || ''} onChange={(v) => setDish({ ...d, price: v })} />
                <Text label="Descrizione / ingredienti / allergeni" rows={2} value={it(d.description)} onChange={(v) => setDish({ ...d, description: setIt(d.description, v) })} />
              </>
            )}
          </ListEditor>
        </>
      )}
    </ListEditor>
  )
}

function GalleryEditor({ websiteId, ids, onChange }: { websiteId: string; ids: string[]; onChange: (ids: string[]) => void }) {
  return (
    <div className="space-y-3">
      {ids.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {ids.map((id, i) => (
            <div key={id} className="relative">
              <img src={mediaUrl(id)} alt="" className="aspect-square w-full rounded-lg object-cover" />
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60">
                <button type="button" aria-label="Sposta prima" onClick={() => onChange(move(ids, i, i - 1))}><ChevronUp size={14} /></button>
                <button type="button" aria-label="Sposta dopo" onClick={() => onChange(move(ids, i, i + 1))}><ChevronDown size={14} /></button>
                <button type="button" aria-label="Togli dalla galleria" onClick={() => onChange(ids.filter((x) => x !== id))}><X size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-slate-500">Clicca una foto per aggiungerla o toglierla.</p>
      <MediaLibrary websiteId={websiteId} selected={ids}
        onPick={(id) => onChange(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])} />
    </div>
  )
}

type Props = { websiteId: string; section: Section | null; onChange: (next: Section) => void }

export default function Inspector({ websiteId, section, onChange }: Props) {
  const [tab, setTab] = useState<'content' | 'style' | 'advanced'>('content')

  if (!section) {
    return (
      <div className="p-5 text-sm leading-relaxed text-slate-400">
        <p className="mb-3 font-medium text-slate-200">Nessuna sezione selezionata</p>
        <p>Clicca una sezione nell’anteprima o nell’elenco. Puoi anche cliccare un testo nell’anteprima e scrivere direttamente.</p>
      </div>
    )
  }

  const { content: c, design: d, layout: l, settings: s, type } = section
  const content = (next: Json) => onChange({ ...section, content: next })
  const design = (patch: Json) => onChange({ ...section, design: { ...d, ...patch } })
  const layout = (patch: Json) => onChange({ ...section, layout: { ...l, ...patch } })
  const settings = (patch: Json) => onChange({ ...section, settings: { ...s, ...patch } })
  const list = LISTS[type]

  return (
    <div className="text-sm">
      <div className="border-b border-white/10 p-3">
        <h3 className="font-semibold">{label(type)}</h3>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-surface-950 p-1">
          {([['content', 'Contenuto'], ['style', 'Stile'], ['advanced', 'Avanzate']] as const).map(([id, name]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`rounded-md py-1 text-xs font-medium ${tab === id ? 'bg-brand-600' : 'text-slate-400'}`}>{name}</button>
          ))}
        </div>
      </div>

      <div className="space-y-3 p-3" key={section.id}>
        {tab === 'content' && (
          <>
            <Fields websiteId={websiteId} fields={FIELDS[type] || (type === 'gallery' || type === 'menu' || list ? [HEADING] : [])} data={c} onChange={content} />
            {list && (
              <ListEditor label={list.label} items={(c[list.key] || []) as Json[]} onChange={(items) => content({ ...c, [list.key]: items })}
                create={() => ({} as Json)} title={(item) => it(item[list.titleKey])}>
                {(item, set) => <Fields websiteId={websiteId} fields={list.fields} data={item} onChange={set} />}
              </ListEditor>
            )}
            {type === 'menu' && <MenuEditor groups={c.groups || []} onChange={(groups) => content({ ...c, groups })} />}
            {type === 'gallery' && <GalleryEditor websiteId={websiteId} ids={c.mediaIds || []} onChange={(mediaIds) => content({ ...c, mediaIds })} />}
            {type === 'header' && <p className="text-xs text-slate-500">Le voci del menu si modificano nel pannello “Menu”.</p>}
          </>
        )}

        {tab === 'style' && (
          <>
            <div className="grid grid-cols-3 gap-2">
              <Color label="Sfondo" value={d.backgroundColor || ''} fallback="#ffffff" onChange={(v) => design({ backgroundColor: v })} />
              <Color label="Testo" value={d.textColor || ''} fallback="#1a1a1a" onChange={(v) => design({ textColor: v })} />
              <Color label="Accento" value={d.accentColor || ''} fallback="#c9a227" onChange={(v) => design({ accentColor: v })} />
            </div>
            <ImageField websiteId={websiteId} label="Immagine di sfondo" value={d.backgroundImageMediaId} onChange={(id) => design({ backgroundImageMediaId: id })} />
            <label className="block text-xs font-medium text-slate-400">
              Scurisci lo sfondo: {Math.round((d.overlayOpacity || 0.45) * 100)}%
              <input type="range" min={0.1} max={0.85} step={0.05} className="w-full accent-indigo-500" value={d.overlayOpacity || 0.45} onChange={(e) => design({ overlayOpacity: Number(e.target.value) })} />
            </label>
            <Select label="Allineamento" value={l.alignment || 'center'} onChange={(v) => layout({ alignment: v })} options={[['left', 'Sinistra'], ['center', 'Centro'], ['right', 'Destra']]} />
            <Select label="Colonne" value={String(l.columns || 1)} onChange={(v) => layout({ columns: Number(v) })} options={[['1', 'Automatiche'], ['2', '2'], ['3', '3'], ['4', '4']]} />
            {type === 'about' && <Select label="Posizione foto" value={l.variant || 'image-right'} onChange={(v) => layout({ variant: v })} options={[['image-right', 'A destra'], ['image-left', 'A sinistra']]} />}
            <Select label="Spaziatura" value={l.padding || ''} onChange={(v) => layout({ padding: v })} options={[['', 'Normale'], ['1.5rem 1.5rem', 'Compatta'], ['8rem 1.5rem', 'Ampia']]} />
            <Select label="Animazione all’ingresso" value={s.animation || ''} onChange={(v) => settings({ animation: v })} options={[['', 'Nessuna'], ['fade', 'Dissolvenza'], ['fade-up', 'Dal basso'], ['zoom', 'Zoom']]} />
          </>
        )}

        {tab === 'advanced' && (
          <>
            <Text label="Ancora" value={s.anchorId || ''} placeholder={type} hint={`Per collegarti a questa sezione usa #${s.anchorId || type}`} onChange={(v) => settings({ anchorId: v.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} />
            <Text label="Larghezza massima contenuto" value={l.maxWidth || ''} placeholder="1120px" onChange={(v) => layout({ maxWidth: v })} />
            <Text label="Padding CSS" value={l.padding || ''} placeholder="4rem 1.5rem" onChange={(v) => layout({ padding: v })} />
            <Text label="Raggio angoli" value={d.borderRadius || ''} placeholder="0px" onChange={(v) => design({ borderRadius: v })} />
            <Text label="Spessore bordo" value={d.borderWidth || ''} placeholder="0px" onChange={(v) => design({ borderWidth: v })} />
            <Color label="Colore bordo" value={d.borderColor || ''} fallback="#000000" onChange={(v) => design({ borderColor: v })} />
            <div className="space-y-1 pt-1">
              <Check label="Visibile su computer" checked={s.visibleDesktop !== false} onChange={(v) => settings({ visibleDesktop: v })} />
              <Check label="Visibile su tablet" checked={s.visibleTablet !== false} onChange={(v) => settings({ visibleTablet: v })} />
              <Check label="Visibile su telefono" checked={s.visibleMobile !== false} onChange={(v) => settings({ visibleMobile: v })} />
            </div>
            <Button variant="ghost" onClick={() => onChange({ ...section, design: {}, layout: { columns: 1, alignment: 'center' } })}>Ripristina lo stile predefinito</Button>
          </>
        )}
      </div>
    </div>
  )
}
