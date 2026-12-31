import { useCallback, useEffect, useState } from 'react'
import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { api, Media } from '../api/client'
import { Button, Modal } from './kit'

export const mediaUrl = (id: string) => `/media/${id}`

export function MediaLibrary({ websiteId, onPick, selected = [] }: { websiteId: string; onPick?: (id: string) => void; selected?: string[] }) {
  const [items, setItems] = useState<Media[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(
    () => api.media(websiteId).then((d) => setItems(d.media)).catch((e) => setError(e.message)),
    [websiteId]
  )
  useEffect(() => { refresh() }, [refresh])

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    setError('')
    try {
      for (const file of Array.from(files)) {
        if (file.size > 8 * 1024 * 1024) throw new Error(`${file.name}: supera 8 MB`)
        const res = await api.uploadMedia(websiteId, file)
        onPick?.(res.media.id)
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
      refresh()
    }
  }

  return (
    <div className="space-y-3">
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files) }}
        className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed border-white/20 p-4 text-center text-sm text-slate-300 hover:border-brand-500"
      >
        <Upload size={18} />
        {busy ? 'Caricamento…' : 'Trascina qui le foto o clicca'}
        <span className="text-xs text-slate-500">JPEG, PNG, GIF, WebP · max 8 MB</span>
        <input type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp" className="hidden"
          onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
      </label>
      {error && <p className="text-xs text-red-300">{error}</p>}
      <div className="grid grid-cols-3 gap-2">
        {items.map((m) => (
          <div key={m.id} className={`group relative overflow-hidden rounded-lg border-2 ${selected.includes(m.id) ? 'border-brand-500' : 'border-transparent'}`}>
            <button type="button" className="block w-full" onClick={() => onPick?.(m.id)} title={m.filename}>
              <img src={mediaUrl(m.id)} alt={m.filename} className="aspect-square w-full object-cover" loading="lazy" />
            </button>
            <button type="button" title="Elimina" aria-label={`Elimina ${m.filename}`}
              className="absolute right-1 top-1 rounded bg-black/70 p-1 text-red-300 opacity-0 focus:opacity-100 group-hover:opacity-100"
              onClick={() => {
                if (!window.confirm('Eliminare la foto? Sparirà anche dal sito pubblicato se la usa.')) return
                api.deleteMedia(websiteId, m.id).then(refresh).catch((e) => setError(e.message))
              }}>
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export function ImageField({ websiteId, label, value, onChange }: { websiteId: string; label: string; value?: string | null; onChange: (id: string | null) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="text-xs font-medium text-slate-400">
      {label}
      <div className="mt-1 flex items-center gap-2">
        {value && <img src={mediaUrl(value)} alt="" className="h-14 w-20 rounded-lg object-cover" />}
        <Button onClick={() => setOpen(true)}><ImagePlus size={14} /> {value ? 'Cambia' : 'Scegli foto'}</Button>
        {value && <Button variant="danger" title="Rimuovi foto" onClick={() => onChange(null)}><Trash2 size={14} /></Button>}
      </div>
      {open && (
        <Modal title={label} onClose={() => setOpen(false)}>
          <MediaLibrary websiteId={websiteId} onPick={(id) => { onChange(id); setOpen(false) }} />
        </Modal>
      )}
    </div>
  )
}
