import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, ExternalLink, FileText, Globe, Inbox, Layers, Image, LayoutTemplate, Menu, Monitor,
  Palette, PanelRight, Redo2, Search, Settings, Smartphone, Sparkles, Tablet, Undo2, X, Eye,
} from 'lucide-react'
import { api, Json, Nav, NavItem, Page, Section, Website } from '../api/client'
import { setIt, setPath } from '../lib/content'
import { useDocument } from '../editor/useDocument'
import Preview, { Viewport } from '../editor/Preview'
import Inspector from '../editor/Inspector'
import { MenuPanel, PagesPanel, SectionsPanel } from '../editor/panels/Structure'
import { AiPanel, DesignPanel, MessagesPanel, SeoPanel, SettingsPanel, TemplatesPanel } from '../editor/panels/Site'
import { MediaLibrary } from '../ui/media'
import { Button } from '../ui/kit'

const TABS = [
  ['sections', 'Sezioni', Layers],
  ['pages', 'Pagine', FileText],
  ['design', 'Stile', Palette],
  ['menu', 'Menu', Menu],
  ['media', 'Foto', Image],
  ['templates', 'Modelli', LayoutTemplate],
  ['seo', 'SEO', Search],
  ['messages', 'Messaggi', Inbox],
  ['ai', 'AI', Sparkles],
  ['settings', 'Attività', Settings],
] as const

type Tab = (typeof TABS)[number][0]

export default function EditorPage() {
  const { websiteId = '' } = useParams()
  const [website, setWebsite] = useState<Website | null>(null)
  const [pages, setPages] = useState<Page[]>([])
  const [nav, setNav] = useState<Nav[]>([])
  const [defaults, setDefaults] = useState<Record<string, Json>>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [scrollToken, setScrollToken] = useState(0)
  const [tab, setTab] = useState<Tab | null>(window.innerWidth >= 768 ? 'sections' : null)
  const [inspector, setInspector] = useState(window.innerWidth >= 1100)
  const [viewport, setViewport] = useState<Viewport>('desktop')
  const [html, setHtml] = useState('')
  const [revision, setRevision] = useState(0)
  const [changes, setChanges] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [previewOnly, setPreviewOnly] = useState(false)

  const doc = useDocument(websiteId, setError)
  const { sections, pageId } = doc
  const page = pages.find((p) => p.id === pageId)
  const selected = useMemo(() => sections.find((s) => s.id === selectedId) || null, [sections, selectedId])
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Operazione non riuscita')

  // ---- salvataggi del sito (tema, dati, menu, SEO) con un breve ritardo ----
  const jobs = useRef(new Map<string, { timer: number; run: () => Promise<unknown> }>())
  const [siteSaving, setSiteSaving] = useState(0)
  const flushJob = useCallback(async (key: string) => {
    const job = jobs.current.get(key)
    if (!job) return
    jobs.current.delete(key)
    window.clearTimeout(job.timer)
    try {
      await job.run()
      setRevision((n) => n + 1)
    } catch (e) {
      fail(e)
    }
    setSiteSaving(jobs.current.size)
  }, [])
  const later = (key: string, run: () => Promise<unknown>) => {
    window.clearTimeout(jobs.current.get(key)?.timer)
    jobs.current.set(key, { run, timer: window.setTimeout(() => flushJob(key), 600) })
    setSiteSaving(jobs.current.size)
  }
  const flushAll = async () => {
    const [ok] = await Promise.all([doc.flush(), ...[...jobs.current.keys()].map(flushJob)])
    return ok
  }

  const pendingSite = useRef<Partial<Website>>({})
  function patchSite(patch: Partial<Website>) {
    setWebsite((w) => (w ? { ...w, ...patch } : w))
    pendingSite.current = { ...pendingSite.current, ...patch }
    later('site', async () => {
      const body = pendingSite.current
      pendingSite.current = {}
      await api.patchWebsite(websiteId, body)
    })
  }
  function saveNav(location: string, items: NavItem[]) {
    setNav((n) => [...n.filter((x) => x.location !== location), { location, items }])
    later(`nav-${location}`, () => api.saveNavigation(websiteId, location, items))
  }
  function saveSeo(seo: Json) {
    const id = pageId
    setPages((list) => list.map((p) => (p.id === id ? { ...p, seo } : p)))
    later(`seo-${id}`, () => api.patchPage(websiteId, id, { seo }))
  }

  // ---- caricamento ----
  const openPage = useCallback(async (id: string) => {
    const full = await api.page(websiteId, id)
    doc.load(id, full.page.sections || [])
    setSelectedId(null)
  }, [websiteId, doc.load])

  const reload = useCallback(async (keepPage?: string) => {
    const [data, navigation] = await Promise.all([api.website(websiteId), api.navigation(websiteId)])
    const list = data.website.pages || []
    setWebsite(data.website)
    setPages(list)
    setNav(navigation.navigation)
    const target = list.find((p) => p.id === keepPage) || list.find((p) => p.is_home) || list[0]
    if (target) await openPage(target.id)
    setRevision((n) => n + 1)
  }, [websiteId, openPage])

  useEffect(() => {
    reload().catch(fail)
    api.sectionTypes().then((d) => setDefaults(Object.fromEntries(d.sections.map((s) => [s.type, s.defaultContent])))).catch(fail)
  }, [websiteId])

  // ---- anteprima ----
  useEffect(() => {
    if (!pageId || !website) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      api.previewHtml(websiteId, { pageId, sections, theme: website.theme, viewport }, controller.signal)
        .then(setHtml)
        .catch((e) => e.name !== 'AbortError' && fail(e))
    }, 200)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [pageId, sections, website?.theme, viewport, revision])

  // Stato di pubblicazione, aggiornato dopo ogni salvataggio.
  useEffect(() => {
    if (!website || doc.state !== 'saved' || siteSaving) return
    api.publishStatus(websiteId).then((s) => setChanges(s.hasUnpublishedChanges)).catch(() => {})
  }, [doc.state, siteSaving, revision, website?.status])

  // ---- messaggi dall'anteprima e scorciatoie ----
  const handlers = useRef({ message: (_: MessageEvent) => {}, key: (_: KeyboardEvent) => {} })
  const shortcut = (key: string, shift: boolean) => {
    if (key === 's') flushAll()
    else if (key === 'y' || (key === 'z' && shift)) doc.redo()
    else if (key === 'z') doc.undo()
  }
  handlers.current.message = (ev) => {
    if (ev.origin !== window.location.origin && ev.origin !== 'null') return
    const data = ev.data || {}
    if (data.type === 'wb:select') {
      setSelectedId(data.id)
      if (window.innerWidth >= 768) setTab('sections')
    } else if (data.type === 'wb:key') {
      shortcut(data.key, data.shift)
    } else if (data.type === 'wb:edit') {
      const list = doc.current.current.sections
      const section = list.find((s) => s.id === data.id)
      if (!section) return
      let changed = false
      const content = setPath(section.content, String(data.path).split('.'), (old) => {
        const before = typeof old === 'string' ? old : old?.it ?? ''
        changed = before !== data.value
        return data.raw ? data.value : setIt(old, data.value)
      })
      if (changed) doc.change(list.map((s) => (s.id === data.id ? { ...s, content } : s)))
    }
  }
  handlers.current.key = (e) => {
    const key = e.key.toLowerCase()
    if (!(e.ctrlKey || e.metaKey) || !['z', 'y', 's'].includes(key)) return
    const typing = (e.target as HTMLElement).matches('input, textarea')
    if (typing && key !== 's') return
    e.preventDefault()
    shortcut(key, e.shiftKey)
  }
  useEffect(() => {
    const message = (e: MessageEvent) => handlers.current.message(e)
    const key = (e: KeyboardEvent) => handlers.current.key(e)
    window.addEventListener('message', message)
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('message', message); window.removeEventListener('keydown', key) }
  }, [])

  /** Esegue un'operazione che cambia la struttura del sito, dopo aver salvato. */
  async function run(action: () => Promise<unknown>, done?: string) {
    setError('')
    setBusy(true)
    try {
      if (!(await flushAll())) return
      await action()
      if (done) {
        setNotice(done)
        window.setTimeout(() => setNotice(''), 4000)
      }
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }

  if (!website) {
    return <div className="flex h-screen items-center justify-center text-slate-400">{error || 'Caricamento editor…'}</div>
  }

  const select = (id: string) => { setSelectedId(id); setScrollToken((n) => n + 1) }
  const published = website.status === 'published'
  const saving = doc.state !== 'saved' || siteSaving > 0
  const saveLabel = doc.state === 'error' ? 'Non salvato' : saving ? 'Salvataggio…' : 'Salvato'

  const panel = tab && {
    sections: <SectionsPanel sections={sections} selectedId={selectedId} defaults={defaults} onSelect={select} onChange={(next) => doc.change(next)} />,
    pages: (
      <PagesPanel pages={pages} pageId={pageId}
        onSelect={(id) => run(() => openPage(id))}
        onCreate={(title) => run(async () => { const res = await api.createPage(websiteId, title); await reload(res.page.id) })}
        onRename={(p, title, slug) => run(async () => { await api.patchPage(websiteId, p.id, { title, slug: p.is_home ? undefined : slug }); await reload(p.id) })}
        onDuplicate={(id) => run(async () => { const res = await api.duplicatePage(websiteId, id); await reload(res.page.id) })}
        onDelete={(p) => run(async () => { await api.deletePage(websiteId, p.id); await reload(p.id === pageId ? undefined : pageId) }, 'Pagina eliminata')}
      />
    ),
    design: <DesignPanel website={website} onSite={patchSite} />,
    menu: <MenuPanel nav={nav} pages={pages} sections={sections} onSave={saveNav} />,
    media: <MediaLibrary websiteId={websiteId} />,
    templates: (
      <TemplatesPanel websiteId={websiteId} key={revision} published={published}
        onApply={(t) => window.confirm(`Applicare “${t.name}”? Pagine e testi attuali vengono sostituiti (ne salvo una copia nella cronologia).`) &&
          run(async () => { await api.applyTemplate(websiteId, t.id); await reload() }, 'Modello applicato')}
        onRestore={(v) => window.confirm(v.kind === 'publish' ? 'Ripristinare questa versione? Torna subito ONLINE.' : 'Ripristinare questa bozza?') &&
          run(async () => { await api.rollback(websiteId, v.id); await reload() }, 'Versione ripristinata')}
        onUnpublish={() => window.confirm('Mettere offline il sito?') && run(async () => { await api.unpublish(websiteId); await reload(pageId) }, 'Sito offline')}
      />
    ),
    seo: <SeoPanel website={website} onSite={patchSite} page={page} sections={sections} onSeo={saveSeo} />,
    messages: <MessagesPanel websiteId={websiteId} />,
    ai: <AiPanel websiteId={websiteId} onAdd={(list: Section[]) => {
      const footer = sections.findIndex((s) => s.type === 'footer')
      const at = footer >= 0 ? footer : sections.length
      doc.change([...sections.slice(0, at), ...list, ...sections.slice(at)])
    }} />,
    settings: <SettingsPanel website={website} onSite={patchSite} />,
  }[tab]

  return (
    <div className="flex h-screen flex-col bg-surface-950 text-slate-100">
      <header className="flex h-14 shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/10 px-3">
        <Link to="/" title="I miei siti" className="rounded-lg p-2 hover:bg-white/10"><ArrowLeft size={16} /></Link>
        <div className="mr-1 min-w-0">
          <strong className="block max-w-[180px] truncate text-sm">{website.name}</strong>
          <span className={`text-xs ${doc.state === 'error' ? 'text-red-300' : 'text-slate-500'}`}>{saveLabel}</span>
        </div>
        <select aria-label="Pagina" className="max-w-[170px] rounded-lg border border-white/10 bg-surface-900 px-2 py-1.5 text-sm" value={pageId} onChange={(e) => run(() => openPage(e.target.value))}>
          {pages.map((p) => <option key={p.id} value={p.id}>{p.title || p.slug}</option>)}
        </select>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" title="Annulla (Ctrl+Z)" disabled={!doc.canUndo} onClick={doc.undo}><Undo2 size={16} /></Button>
          <Button variant="ghost" title="Ripeti (Ctrl+Y)" disabled={!doc.canRedo} onClick={doc.redo}><Redo2 size={16} /></Button>
          <span className="mx-1 h-6 w-px bg-white/10" />
          {([['desktop', Monitor, 'Computer'], ['tablet', Tablet, 'Tablet'], ['mobile', Smartphone, 'Telefono']] as const).map(([id, Icon, name]) => (
            <Button key={id} variant={viewport === id ? 'primary' : 'ghost'} title={name} onClick={() => setViewport(id)}><Icon size={16} /></Button>
          ))}
          <Button variant={previewOnly ? 'primary' : 'ghost'} title="Nascondi pannelli" onClick={() => setPreviewOnly((v) => !v)}><Eye size={16} /></Button>
          <Button variant="ghost" title="Proprietà sezione" onClick={() => setInspector((v) => !v)}><PanelRight size={16} /></Button>
          {published && (
            <a href={website.publicPath} target="_blank" rel="noreferrer" className="flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm text-slate-300 hover:bg-white/10">
              <ExternalLink size={14} /> Vedi sito
            </a>
          )}
          <Button variant="primary" disabled={busy || (published && !changes && !saving)} onClick={() => run(async () => {
            const res = await api.publish(websiteId)
            setWebsite((w) => ({ ...w!, ...res.website, publicPath: w!.publicPath }))
            setChanges(false)
          }, 'Sito pubblicato')}>
            <Globe size={14} /> {!published ? 'Pubblica' : changes || saving ? 'Pubblica modifiche' : 'Online ✓'}
          </Button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-center justify-center gap-2 bg-red-500/15 py-1.5 text-sm text-red-200">
          {error}
          <button type="button" aria-label="Chiudi avviso" onClick={() => setError('')}><X size={14} /></button>
        </div>
      )}
      {notice && <div role="status" className="bg-emerald-500/15 py-1.5 text-center text-sm text-emerald-200">{notice}</div>}

      <div className="relative flex min-h-0 flex-1">
        {!previewOnly && (
          <>
            <nav className="flex w-16 shrink-0 flex-col gap-1 overflow-y-auto border-r border-white/10 bg-surface-900 p-1.5">
              {TABS.map(([id, name, Icon]) => (
                <button key={id} type="button" onClick={() => setTab(tab === id ? null : id)}
                  className={`flex flex-col items-center gap-1 rounded-lg py-2 text-[10px] font-medium ${tab === id ? 'bg-brand-600' : 'text-slate-400 hover:bg-white/10'}`}>
                  <Icon size={17} />{name}
                </button>
              ))}
            </nav>
            {tab && (
              <aside className="absolute bottom-0 left-16 top-0 z-20 w-72 overflow-auto border-r border-white/10 bg-surface-900 p-3 md:static">
                <h2 className="mb-3 text-sm font-semibold">{TABS.find((t) => t[0] === tab)![1]}</h2>
                {panel}
              </aside>
            )}
          </>
        )}

        <main className="min-w-0 flex-1 bg-slate-800/40 p-3">
          <Preview html={html} pageId={pageId} viewport={viewport} selectedId={previewOnly ? null : selectedId} scrollToken={scrollToken} />
        </main>

        {!previewOnly && inspector && (
          <aside className="absolute bottom-0 right-0 top-0 z-10 w-80 max-w-[85vw] overflow-auto border-l border-white/10 bg-surface-900 lg:static">
            <Inspector websiteId={websiteId} section={selected}
              onChange={(next) => doc.change(sections.map((s) => (s.id === next.id ? next : s)), next.id)} />
          </aside>
        )}
      </div>
    </div>
  )
}
