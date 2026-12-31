import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ExternalLink, Trash2 } from 'lucide-react'
import { api, Template, Website } from '../api/client'
import { Button, inputClass } from '../ui/kit'

export default function SitesList() {
  const navigate = useNavigate()
  const [sites, setSites] = useState<Website[] | null>(null)
  const [templates, setTemplates] = useState<Template[]>([])
  const [templateId, setTemplateId] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Errore')

  const load = () => api.websites().then((d) => setSites(d.websites)).catch(fail)
  useEffect(() => {
    load()
    api.templates().then((d) => setTemplates(d.templates)).catch(fail)
  }, [])

  async function create() {
    setBusy(true)
    setError('')
    try {
      const { website } = await api.createWebsite(name.trim() || 'Il mio sito')
      if (templateId) await api.applyTemplate(website.id, templateId)
      navigate(`/${website.id}`)
    } catch (e) {
      fail(e)
      load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-4xl p-6 sm:p-10">
      <h1 className="font-serif text-3xl">I miei siti</h1>
      <p className="mb-8 text-slate-400">Crea, modifica e pubblica i tuoi siti web.</p>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-500/15 p-3 text-sm text-red-200">{error}</p>}

      <section className="mb-10 space-y-3">
        {sites?.map((s) => (
          <div key={s.id} className="glass flex flex-wrap items-center gap-3 rounded-2xl p-4">
            <Link to={`/${s.id}`} className="min-w-0 flex-1">
              <div className="truncate font-semibold">{s.name}</div>
              <div className="text-sm text-slate-400">{s.slug} · {s.status === 'published' ? '🟢 Online' : 'Bozza'}</div>
            </Link>
            {s.status === 'published' && <a className="flex items-center gap-1 text-sm text-slate-300" href={s.publicPath} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Vedi</a>}
            <Link to={`/${s.id}`} className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium hover:bg-brand-500">Modifica</Link>
            <Button variant="danger" title="Elimina sito" onClick={() => window.confirm(`Eliminare “${s.name}”? Il sito va offline e non sarà più disponibile.`) && api.deleteWebsite(s.id).then(load).catch(fail)}><Trash2 size={15} /></Button>
          </div>
        ))}
        {sites?.length === 0 && <p className="text-slate-500">Nessun sito. Creane uno qui sotto.</p>}
      </section>

      <section className="glass space-y-4 rounded-2xl p-5">
        <h2 className="font-semibold">Nuovo sito</h2>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome della tua attività" aria-label="Nome del sito" />
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
          {[{ id: '', name: 'Pagina base', description: 'Parti da una struttura semplice.' }, ...templates].map((t) => (
            <button key={t.id} type="button" onClick={() => setTemplateId(t.id)} aria-pressed={templateId === t.id}
              className={`rounded-xl border p-3 text-left ${templateId === t.id ? 'border-brand-500 bg-brand-600/20' : 'border-white/10 hover:border-white/30'}`}>
              <span className="block text-sm font-semibold">{t.name}</span>
              <span className="text-xs text-slate-400">{t.description}</span>
            </button>
          ))}
        </div>
        <Button variant="primary" disabled={busy} onClick={create}>{busy ? 'Creazione…' : 'Crea sito'}</Button>
      </section>
      <p className="mt-8 text-sm"><a className="text-slate-400 hover:text-white" href="/website">← Torna all’hub</a></p>
    </div>
  )
}
