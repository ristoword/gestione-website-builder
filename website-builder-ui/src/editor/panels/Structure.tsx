import { useState } from 'react'
import { ChevronDown, ChevronUp, Copy, Eye, EyeOff, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import { Json, Nav, NavItem, Page, Section } from '../../api/client'
import { label, makeSection, move, newId, SECTION_LABELS, it } from '../../lib/content'
import { Button, inputClass, ListEditor, Modal, Select, Text } from '../../ui/kit'

type SectionsProps = {
  sections: Section[]
  selectedId: string | null
  defaults: Record<string, Json>
  onSelect: (id: string) => void
  onChange: (next: Section[]) => void
}

export function SectionsPanel({ sections, selectedId, defaults, onSelect, onChange }: SectionsProps) {
  const [library, setLibrary] = useState(false)
  const [drag, setDrag] = useState<number | null>(null)

  function add(type: string) {
    const section = makeSection(type, defaults[type] || {})
    const selected = sections.findIndex((s) => s.id === selectedId)
    const footer = sections.findIndex((s) => s.type === 'footer')
    let at = type === 'header' ? 0 : type === 'footer' ? sections.length : selected >= 0 ? selected + 1 : footer >= 0 ? footer : sections.length
    if (footer >= 0 && at > footer && type !== 'footer') at = footer
    onChange([...sections.slice(0, at), section, ...sections.slice(at)])
    onSelect(section.id)
    setLibrary(false)
  }

  return (
    <div className="space-y-3">
      <Button variant="primary" className="w-full" onClick={() => setLibrary(true)}><Plus size={14} /> Aggiungi sezione</Button>
      <ul className="space-y-1">
        {sections.map((s, i) => {
          const hidden = s.settings.visibleDesktop === false && s.settings.visibleMobile === false
          return (
            <li key={s.id} draggable onDragStart={() => setDrag(i)} onDragEnd={() => setDrag(null)} onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (drag !== null) onChange(move(sections, drag, i)) }}
              className={`rounded-lg border ${s.id === selectedId ? 'border-brand-500 bg-brand-600/20' : 'border-white/5 bg-white/[0.03]'}`}>
              <div className="flex items-center gap-1 px-1.5">
                <GripVertical size={14} className="shrink-0 cursor-grab text-slate-600" />
                <button type="button" className={`min-w-0 flex-1 py-2 text-left text-sm ${hidden ? 'opacity-50' : ''}`} onClick={() => onSelect(s.id)}>
                  <span className="block truncate">{label(s.type)}</span>
                  <span className="block truncate text-xs text-slate-500">{it(s.content.heading || s.content.siteName)}</span>
                </button>
              </div>
              {s.id === selectedId && (
                <div className="flex justify-end border-t border-white/10">
                  <Button variant="ghost" title="Sposta su" disabled={i === 0} onClick={() => onChange(move(sections, i, i - 1))}><ChevronUp size={14} /></Button>
                  <Button variant="ghost" title="Sposta giù" disabled={i === sections.length - 1} onClick={() => onChange(move(sections, i, i + 1))}><ChevronDown size={14} /></Button>
                  <Button variant="ghost" title={hidden ? 'Mostra' : 'Nascondi'} onClick={() => onChange(sections.map((x) => x.id === s.id ? { ...x, settings: { ...x.settings, visibleDesktop: hidden, visibleTablet: hidden, visibleMobile: hidden } } : x))}>{hidden ? <EyeOff size={14} /> : <Eye size={14} />}</Button>
                  <Button variant="ghost" title="Duplica" onClick={() => {
                    const copy = { ...structuredClone(s), id: newId() }
                    copy.settings.anchorId = ''
                    onChange([...sections.slice(0, i + 1), copy, ...sections.slice(i + 1)])
                    onSelect(copy.id)
                  }}><Copy size={14} /></Button>
                  <Button variant="danger" title="Elimina (annullabile)" onClick={() => onChange(sections.filter((x) => x.id !== s.id))}><Trash2 size={14} /></Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {!sections.length && <p className="text-sm text-slate-500">Pagina vuota: aggiungi la prima sezione.</p>}
      {library && (
        <Modal title="Aggiungi una sezione" onClose={() => setLibrary(false)}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(SECTION_LABELS).map(([type, [name, desc]]) => (
              <button key={type} type="button" onClick={() => add(type)} className="rounded-xl border border-white/10 p-3 text-left hover:border-brand-500 hover:bg-brand-600/10">
                <span className="block text-sm font-semibold">{name}</span>
                <span className="text-xs text-slate-400">{desc}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </div>
  )
}

type PagesProps = {
  pages: Page[]
  pageId: string
  onSelect: (id: string) => void
  onCreate: (title: string) => void
  onRename: (page: Page, title: string, slug: string) => void
  onDuplicate: (id: string) => void
  onDelete: (page: Page) => void
}

export function PagesPanel({ pages, pageId, onSelect, onCreate, onRename, onDuplicate, onDelete }: PagesProps) {
  const [dialog, setDialog] = useState<{ page?: Page; title: string; slug: string } | null>(null)

  function submit() {
    if (!dialog?.title.trim()) return
    if (dialog.page) onRename(dialog.page, dialog.title.trim(), dialog.slug.trim())
    else onCreate(dialog.title.trim())
    setDialog(null)
  }

  return (
    <div className="space-y-3">
      <Button variant="primary" className="w-full" onClick={() => setDialog({ title: '', slug: '' })}><Plus size={14} /> Nuova pagina</Button>
      <ul className="space-y-1">
        {pages.map((p) => (
          <li key={p.id} className={`flex items-center rounded-lg border ${p.id === pageId ? 'border-brand-500 bg-brand-600/20' : 'border-white/5'}`}>
            <button type="button" className="min-w-0 flex-1 px-2.5 py-2 text-left" onClick={() => onSelect(p.id)}>
              <span className="block truncate text-sm">{p.title || p.slug}</span>
              <span className="text-xs text-slate-500">{p.path}</span>
            </button>
            <Button variant="ghost" title="Rinomina" onClick={() => setDialog({ page: p, title: p.title, slug: p.slug })}><Pencil size={13} /></Button>
            <Button variant="ghost" title="Duplica" onClick={() => onDuplicate(p.id)}><Copy size={13} /></Button>
            {!p.is_home && <Button variant="danger" title="Elimina" onClick={() => window.confirm(`Eliminare la pagina “${p.title}”? L’operazione non si può annullare.`) && onDelete(p)}><Trash2 size={13} /></Button>}
          </li>
        ))}
      </ul>
      {dialog && (
        <Modal title={dialog.page ? 'Impostazioni pagina' : 'Nuova pagina'} onClose={() => setDialog(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); submit() }}>
            <Text label="Titolo" value={dialog.title} onChange={(title) => setDialog({ ...dialog, title })} />
            {dialog.page && !dialog.page.is_home && <Text label="Indirizzo della pagina" value={dialog.slug} hint="Se lo cambi, aggiorna anche le voci di menu." onChange={(slug) => setDialog({ ...dialog, slug })} />}
            <Button variant="primary" onClick={submit}>{dialog.page ? 'Salva' : 'Crea pagina'}</Button>
          </form>
        </Modal>
      )}
    </div>
  )
}

export function MenuPanel({ nav, pages, sections, onSave }: { nav: Nav[]; pages: Page[]; sections: Section[]; onSave: (location: string, items: NavItem[]) => void }) {
  const [location, setLocation] = useState('header')
  const items = nav.find((n) => n.location === location)?.items || []
  const targets: [string, string][] = [
    ['', 'Scegli una destinazione…'],
    ...pages.map((p): [string, string] => [p.path, `Pagina: ${p.title}`]),
    ...sections.filter((s) => !['header', 'footer'].includes(s.type)).map((s): [string, string] => [`#${s.settings.anchorId || s.type}`, `Sezione: ${label(s.type)}`]),
  ]
  return (
    <div className="space-y-3">
      <Select label="Menu" value={location} onChange={setLocation} options={[['header', 'Intestazione'], ['footer', 'Piè di pagina'], ['legal', 'Note legali (piè di pagina)']]} />
      {location === 'header' && !items.length && <p className="text-xs text-slate-500">Se lasci il menu vuoto, vengono mostrate automaticamente tutte le pagine.</p>}
      <ListEditor key={location} label="Voci" items={items} onChange={(next) => onSave(location, next)} create={() => ({ label: 'Nuova voce', href: '/' })} title={(i) => i.label}>
        {(item, set) => (
          <>
            <Text label="Testo" value={item.label} onChange={(v) => set({ ...item, label: v })} />
            <Select label="Destinazione" value={targets.some(([v]) => v === item.href) ? item.href : ''} options={targets} onChange={(v) => v && set({ ...item, href: v })} />
            <label className="block text-xs text-slate-400">Collegamento<input className={inputClass} value={item.href} onChange={(e) => set({ ...item, href: e.target.value })} /></label>
          </>
        )}
      </ListEditor>
    </div>
  )
}
