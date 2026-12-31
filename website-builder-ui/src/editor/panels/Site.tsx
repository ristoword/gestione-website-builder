import { useCallback, useEffect, useState } from 'react'
import { Check as CheckIcon, AlertCircle, Trash2, RefreshCw, Sparkles } from 'lucide-react'
import { api, Domain, Json, Message, Page, Section, Template, Version, Website } from '../../api/client'
import { it, label, newId } from '../../lib/content'
import { Button, Check, Color, inputClass, ListEditor, Select, Text } from '../../ui/kit'
import { ImageField } from '../../ui/media'

type SiteProps = { website: Website; onSite: (patch: Partial<Website>) => void }

const PALETTES: [string, string, string, string][] = [
  ['Oro classico', '#ffffff', '#1a1a1a', '#c9a227'],
  ['Trattoria', '#fdf6ec', '#3b2416', '#a63d2a'],
  ['Pizzeria', '#fff7ed', '#1a1a1a', '#d97706'],
  ['Oliveto', '#f6f5ee', '#27321f', '#6b7f3a'],
  ['Mare', '#f4f9fb', '#0f2b3d', '#0e7490'],
  ['Lavanda', '#faf7fc', '#2d2140', '#7c5cbf'],
  ['Notte elegante', '#121214', '#f2efe9', '#d4af6a'],
  ['Studio', '#ffffff', '#111827', '#2563eb'],
]
const HEADING_FONTS = ['Playfair Display', 'Cormorant Garamond', 'Lora', 'Fraunces', 'Libre Baskerville', 'Montserrat', 'Poppins', 'Oswald', 'Manrope', 'Pacifico']
const BODY_FONTS = ['DM Sans', 'Inter', 'Manrope', 'Lato', 'Poppins', 'Montserrat', 'Source Sans 3', 'Work Sans', 'Lora']

export function DesignPanel({ website, onSite }: SiteProps) {
  const theme = website.theme || {}
  const colors = theme.colors || {}
  const fonts = theme.fonts || {}
  const set = (patch: Json) => onSite({ theme: { ...theme, ...patch } })
  const fontOptions = (list: string[], current: string): [string, string][] => [...new Set([current, ...list])].filter(Boolean).map((f) => [f, f])
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 text-xs font-semibold uppercase text-slate-500">Palette pronte</div>
        <div className="grid grid-cols-2 gap-2">
          {PALETTES.map(([name, background, text, accent]) => (
            <button key={name} type="button" onClick={() => set({ colors: { ...colors, background, text, accent, primary: text } })}
              className={`rounded-lg border p-2 text-left text-xs ${colors.accent === accent && colors.background === background ? 'border-brand-500' : 'border-white/10'}`}>
              <span className="mb-1 flex h-5 overflow-hidden rounded">{[background, text, accent].map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Color label="Sfondo" value={colors.background || ''} fallback="#ffffff" onChange={(v) => set({ colors: { ...colors, background: v } })} />
        <Color label="Testo" value={colors.text || ''} fallback="#1a1a1a" onChange={(v) => set({ colors: { ...colors, text: v } })} />
        <Color label="Accento" value={colors.accent || ''} fallback="#c9a227" onChange={(v) => set({ colors: { ...colors, accent: v } })} />
      </div>
      <Select label="Font dei titoli" value={fonts.heading || 'Playfair Display'} options={fontOptions(HEADING_FONTS, fonts.heading)} onChange={(v) => set({ fonts: { ...fonts, heading: v } })} />
      <Select label="Font del testo" value={fonts.body || 'DM Sans'} options={fontOptions(BODY_FONTS, fonts.body)} onChange={(v) => set({ fonts: { ...fonts, body: v } })} />
      <Select label="Angoli" value={theme.radius || '12px'} onChange={(v) => set({ radius: v })} options={[['0px', 'Netti'], ['12px', 'Arrotondati'], ['24px', 'Molto morbidi']]} />
      <Select label="Pulsanti" value={theme.buttonStyle || 'pill'} onChange={(v) => set({ buttonStyle: v })} options={[['pill', 'A pillola'], ['soft', 'Smussati'], ['square', 'Squadrati']]} />
    </div>
  )
}

export function SettingsPanel({ website, onSite }: SiteProps) {
  const s = website.settings || {}
  const socials = s.socials || {}
  const restaurant = s.restaurant || {}
  const set = (patch: Json) => onSite({ settings: { ...s, ...patch } })
  const hours = Array.isArray(s.openingHours) ? s.openingHours : []
  const [risto, setRisto] = useState('')
  useEffect(() => {
    api.ristosimply(website.id).then((d) => setRisto(d.ristosimply.note || '')).catch(() => setRisto('RistoSimply non collegato'))
  }, [website.id])
  return (
    <div className="space-y-3">
      <Text label="Nome del sito" value={website.name} onChange={(name) => onSite({ name })} />
      <Text label="Nome dell’attività" value={s.businessName || ''} onChange={(businessName) => set({ businessName })} />
      <Text label="Slogan / descrizione breve" value={s.tagline || ''} onChange={(tagline) => set({ tagline })} />
      <Text label="Telefono" value={s.phone || ''} onChange={(phone) => set({ phone })} />
      <Text label="WhatsApp (con prefisso, es. 39333…)" value={s.whatsapp || ''} hint="Aggiunge il pulsante WhatsApp al sito." onChange={(whatsapp) => set({ whatsapp })} />
      <Text label="Email" value={s.email || ''} onChange={(email) => set({ email })} />
      <Text label="Indirizzo" value={s.address || ''} onChange={(address) => set({ address })} />
      <ImageField websiteId={website.id} label="Logo" value={s.logoMediaId} onChange={(logoMediaId) => set({ logoMediaId })} />
      <ImageField websiteId={website.id} label="Icona del sito (favicon)" value={s.faviconMediaId} onChange={(faviconMediaId) => set({ faviconMediaId })} />
      <ListEditor label="Orari di apertura" items={hours as Json[]} onChange={(openingHours) => set({ openingHours })} create={() => ({ day: '', hours: '' })} title={(h) => `${h.day} ${h.hours}`.trim()}>
        {(h, update) => (
          <>
            <Text label="Giorni" value={h.day || ''} placeholder="Mar – Dom" onChange={(day) => update({ ...h, day })} />
            <Text label="Orario" value={h.hours || ''} placeholder="12:00–14:30, 19:00–23:00" onChange={(v) => update({ ...h, hours: v })} />
          </>
        )}
      </ListEditor>
      <div className="pt-2 text-xs font-semibold uppercase text-slate-500">Social</div>
      {['instagram', 'facebook', 'tripadvisor', 'google', 'tiktok', 'youtube'].map((key) => (
        <Text key={key} label={key[0].toUpperCase() + key.slice(1)} value={socials[key] || ''} placeholder="https://…" onChange={(v) => set({ socials: { ...socials, [key]: v } })} />
      ))}
      <div className="pt-2 text-xs font-semibold uppercase text-slate-500">Ristorazione (per Google)</div>
      <Text label="Tipo di cucina" value={restaurant.cuisine || ''} onChange={(cuisine) => set({ restaurant: { ...restaurant, cuisine } })} />
      <Text label="Fascia di prezzo (€, €€, €€€)" value={restaurant.priceRange || ''} onChange={(priceRange) => set({ restaurant: { ...restaurant, priceRange } })} />
      <p className="border-t border-white/10 pt-2 text-xs text-slate-500">RistoSimply: {risto}</p>
    </div>
  )
}

function Domains({ websiteId }: { websiteId: string }) {
  const [host, setHost] = useState('')
  const [rows, setRows] = useState<Domain[]>([])
  const [msg, setMsg] = useState('')
  const refresh = useCallback(() => api.domains(websiteId).then((d) => setRows(d.domains.filter((x) => x.type === 'custom'))), [websiteId])
  useEffect(() => { refresh().catch(() => {}) }, [refresh])
  const run = (p: Promise<unknown>, ok: string) => p.then(() => { setMsg(ok); setHost(''); return refresh() }).catch((e) => setMsg(e.message))
  return (
    <div className="space-y-2 border-t border-white/10 pt-3">
      <h4 className="text-sm font-semibold">Dominio personalizzato</h4>
      {rows.map((d) => {
        const dns = JSON.parse(d.dns_instructions_json || '{}')
        return (
          <div key={d.id} className="rounded-lg border border-white/10 p-2 text-xs">
            <div className="flex justify-between"><strong>{d.host}</strong><span>{d.status === 'verified' ? '✓ verificato' : 'da verificare'}</span></div>
            {d.status !== 'verified' && (
              <>
                <p className="mt-1 break-all text-slate-400">Record TXT<br />Nome: {dns.name}<br />Valore: {dns.value}</p>
                <Button onClick={() => run(api.verifyDomain(websiteId, d.id), 'Dominio verificato')}>Verifica</Button>
              </>
            )}
          </div>
        )
      })}
      <input className={inputClass} placeholder="www.tuodominio.it" value={host} onChange={(e) => setHost(e.target.value)} />
      <Button disabled={!host.trim()} onClick={() => run(api.addDomain(websiteId, host), 'Dominio aggiunto: crea il record TXT indicato.')}>Aggiungi dominio</Button>
      {msg && <p className="text-xs text-slate-400">{msg}</p>}
      <p className="text-xs text-slate-500">Dopo la verifica il dominio va anche collegato al server (DNS e certificato) da chi gestisce l’hosting.</p>
    </div>
  )
}

export function SeoPanel({ website, onSite, page, sections, onSeo }: SiteProps & { page?: Page; sections: Section[]; onSeo: (seo: Json) => void }) {
  const seo = page?.seo || {}
  const s = website.settings || {}
  const title = seo.title || ''
  const description = seo.description || ''
  const hero = sections.find((x) => x.type === 'hero')
  const checks: [boolean, string][] = [
    [title.length >= 10 && title.length <= 60, 'Titolo tra 10 e 60 caratteri'],
    [description.length >= 50 && description.length <= 160, 'Descrizione tra 50 e 160 caratteri'],
    [Boolean(hero && it(hero.content.heading)), 'La pagina ha un titolo principale (copertina)'],
    [Boolean(hero?.content.mediaId || hero?.design.backgroundImageMediaId), 'Copertina con immagine (anteprima social)'],
    [Boolean(s.phone && s.address), 'Telefono e indirizzo compilati (ricerche locali)'],
    [Boolean(s.faviconMediaId), 'Icona del sito caricata'],
  ]
  return (
    <div className="space-y-3">
      <Text label="Titolo per Google" value={title} placeholder={page?.title} hint={`${title.length}/60`} onChange={(v) => onSeo({ ...seo, title: v })} />
      <Text label="Descrizione per Google" rows={4} value={description} hint={`${description.length}/160`} onChange={(v) => onSeo({ ...seo, description: v })} />
      <div className="rounded-lg bg-white p-2.5 text-xs">
        <div className="truncate text-base text-blue-800">{title || page?.title}</div>
        <div className="line-clamp-2 text-slate-600">{description || s.tagline || 'Nessuna descrizione.'}</div>
      </div>
      <ul className="space-y-1.5 text-xs">
        {checks.map(([ok, text]) => (
          <li key={text} className="flex gap-2">
            {ok ? <CheckIcon size={14} className="shrink-0 text-emerald-400" /> : <AlertCircle size={14} className="shrink-0 text-amber-400" />}
            {text}
          </li>
        ))}
      </ul>
      <Text label="Google Analytics 4 (ID misurazione)" value={s.ga4MeasurementId || ''} placeholder="G-XXXXXXX" hint="Parte solo dopo il consenso del visitatore." onChange={(v) => onSite({ settings: { ...s, ga4MeasurementId: v.trim().toUpperCase() } })} />
      <Domains websiteId={website.id} />
    </div>
  )
}

export function MessagesPanel({ websiteId }: { websiteId: string }) {
  const [rows, setRows] = useState<Message[] | null>(null)
  const [error, setError] = useState('')
  const refresh = useCallback(() => api.messages(websiteId).then((d) => setRows(d.messages)).catch((e) => setError(e.message)), [websiteId])
  useEffect(() => { refresh() }, [refresh])
  return (
    <div className="space-y-2">
      <Button onClick={refresh}><RefreshCw size={14} /> Aggiorna</Button>
      {error && <p className="text-xs text-red-300">{error}</p>}
      <p className="text-xs text-slate-500">Arrivano dal modulo contatti del sito pubblicato. Controllali qui: non viene inviata un’email.</p>
      {rows?.length === 0 && <p className="text-sm text-slate-400">Nessun messaggio.</p>}
      {rows?.map((m) => (
        <article key={m.id} className="rounded-lg border border-white/10 p-2.5 text-xs">
          <div className="flex justify-between gap-2">
            <strong className="text-sm">{m.name}</strong>
            <Button variant="danger" title="Elimina" onClick={() => window.confirm('Eliminare il messaggio?') && api.deleteMessage(websiteId, m.id).then(refresh)}><Trash2 size={13} /></Button>
          </div>
          <div className="text-slate-500">{new Date(m.created_at).toLocaleString('it-IT')}</div>
          <a className="block text-brand-400" href={`mailto:${m.email}`}>{m.email}</a>
          {m.phone && <a className="block text-brand-400" href={`tel:${m.phone}`}>{m.phone}</a>}
          <p className="mt-1.5 whitespace-pre-wrap text-slate-300">{m.message}</p>
        </article>
      ))}
    </div>
  )
}

export function TemplatesPanel({ websiteId, onApply, onRestore, onUnpublish, published }: {
  websiteId: string
  published: boolean
  onApply: (t: Template) => void
  onRestore: (v: Version) => void
  onUnpublish: () => void
}) {
  const [templates, setTemplates] = useState<Template[]>([])
  const [versions, setVersions] = useState<Version[]>([])
  useEffect(() => {
    api.templates().then((d) => setTemplates(d.templates)).catch(() => {})
    api.versions(websiteId).then((d) => setVersions(d.versions)).catch(() => {})
  }, [websiteId])
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h4 className="text-sm font-semibold">Template</h4>
        {templates.map((t) => (
          <div key={t.id} className="rounded-lg border border-white/10 p-2.5">
            <div className="text-sm font-medium">{t.name}</div>
            <p className="mb-1.5 text-xs text-slate-400">{t.description}</p>
            <Button onClick={() => onApply(t)}>Applica</Button>
          </div>
        ))}
      </div>
      <div className="space-y-1.5 border-t border-white/10 pt-3">
        <h4 className="text-sm font-semibold">Cronologia</h4>
        {versions.slice(0, 12).map((v) => (
          <div key={v.id} className="flex items-center justify-between gap-2 text-xs">
            <span>{new Date(v.created_at).toLocaleString('it-IT')}<br /><span className="text-slate-500">{v.kind === 'publish' ? 'Pubblicazione' : v.note}</span></span>
            <Button onClick={() => onRestore(v)}>Ripristina</Button>
          </div>
        ))}
        {!versions.length && <p className="text-xs text-slate-500">Nessuna versione salvata.</p>}
      </div>
      {published && <Button variant="danger" onClick={onUnpublish}>Metti offline il sito</Button>}
    </div>
  )
}

export function AiPanel({ websiteId, onAdd }: { websiteId: string; onAdd: (sections: Section[]) => void }) {
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [draft, setDraft] = useState<Section[]>([])
  const [keep, setKeep] = useState<Record<number, boolean>>({})
  return (
    <div className="space-y-3">
      <Text label="Cosa ti serve?" rows={5} value={prompt} placeholder="Es. Siamo una trattoria a Lecce aperta dal 1982. Scrivi copertina, chi siamo e le domande frequenti." onChange={setPrompt} />
      <Button variant="primary" className="w-full" disabled={busy || !prompt.trim()} onClick={async () => {
        setBusy(true); setMsg(''); setDraft([])
        try {
          const { job } = await api.generateAi(websiteId, prompt)
          setDraft(job.patch.sections)
          setKeep(Object.fromEntries(job.patch.sections.map((_, i) => [i, true])))
          if (job.patch.source === 'offline') setMsg('Modalità offline: queste sono bozze predefinite, non testi scritti da un’AI.')
        } catch (e) { setMsg((e as Error).message) } finally { setBusy(false) }
      }}><Sparkles size={14} /> {busy ? 'Sto scrivendo…' : 'Genera bozza'}</Button>
      {msg && <p className="text-xs text-amber-300">{msg}</p>}
      {draft.map((s, i) => <Check key={i} label={`${label(s.type)} — ${it(s.content.heading)}`} checked={keep[i]} onChange={(v) => setKeep({ ...keep, [i]: v })} />)}
      {draft.length > 0 && <Button className="w-full" onClick={() => { onAdd(draft.filter((_, i) => keep[i]).map((s) => ({ ...s, id: newId() }))); setDraft([]); setMsg('Sezioni aggiunte. Rileggi i testi prima di pubblicare.') }}>Aggiungi alla pagina</Button>}
    </div>
  )
}
