import { ReactNode, useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Trash2, X, Plus } from 'lucide-react'
import { move } from '../lib/content'

export const inputClass =
  'mt-1 w-full rounded-lg border border-white/10 bg-surface-950 px-2.5 py-1.5 text-sm text-white outline-none focus:border-brand-500'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-medium text-slate-400">
      {label}
      {children}
      {hint && <span className="mt-1 block font-normal text-slate-500">{hint}</span>}
    </label>
  )
}

type TextProps = {
  label: string
  value: string
  onChange: (v: string) => void
  rows?: number
  placeholder?: string
  hint?: string
  type?: string
}

export function Text({ label, value, onChange, rows, placeholder, hint, type }: TextProps) {
  return (
    <Field label={label} hint={hint}>
      {rows ? (
        <textarea className={inputClass} rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className={inputClass} type={type || 'text'} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  )
}

export function Select({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </Field>
  )
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-300">
      <input type="checkbox" className="accent-indigo-500" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

export function Color({ label, value, fallback, onChange }: { label: string; value: string; fallback: string; onChange: (v: string) => void }) {
  return (
    <div className="text-xs font-medium text-slate-400">
      <div className="flex justify-between">
        {label}
        {value && (
          <button type="button" className="text-slate-500 hover:text-white" onClick={() => onChange('')}>
            reimposta
          </button>
        )}
      </div>
      <input type="color" aria-label={label} className="mt-1 h-9 w-full cursor-pointer rounded-lg bg-transparent" value={value || fallback} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function Button({ children, onClick, variant = 'soft', disabled, title, className = '' }: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'soft' | 'ghost' | 'danger'
  disabled?: boolean
  title?: string
  className?: string
}) {
  const styles = {
    primary: 'bg-brand-600 hover:bg-brand-500 text-white',
    soft: 'bg-white/10 hover:bg-white/20 text-white',
    ghost: 'hover:bg-white/10 text-slate-300',
    danger: 'text-red-300 hover:bg-red-500/15',
  }[variant]
  return (
    <button type="button" title={title} aria-label={title} disabled={disabled} onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition disabled:opacity-40 ${styles} ${className}`}>
      {children}
    </button>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={title} className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-white/10 bg-surface-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h2 className="font-semibold">{title}</h2>
          <Button variant="ghost" title="Chiudi" onClick={onClose}><X size={16} /></Button>
        </div>
        <div className="overflow-auto p-4">{children}</div>
      </div>
    </div>
  )
}

/** Elenco di elementi modificabili: aggiungi, riordina, elimina, apri. */
export function ListEditor<T>({ label, items, onChange, create, title, children }: {
  label: string
  items: T[]
  onChange: (next: T[]) => void
  create: () => T
  title: (item: T, i: number) => string
  children: (item: T, set: (next: T) => void) => ReactNode
}) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      {items.map((item, i) => (
        <div key={i} className="rounded-lg border border-white/10 bg-white/[0.03]">
          <div className="flex items-center gap-0.5 pl-2">
            <button type="button" className="flex-1 truncate py-2 text-left text-sm" onClick={() => setOpen(open === i ? null : i)}>
              {title(item, i) || `Elemento ${i + 1}`}
            </button>
            <Button variant="ghost" title="Sposta su" disabled={i === 0} onClick={() => { onChange(move(items, i, i - 1)); setOpen(null) }}><ChevronUp size={14} /></Button>
            <Button variant="ghost" title="Sposta giù" disabled={i === items.length - 1} onClick={() => { onChange(move(items, i, i + 1)); setOpen(null) }}><ChevronDown size={14} /></Button>
            <Button variant="danger" title="Elimina" onClick={() => { onChange(items.filter((_, x) => x !== i)); setOpen(null) }}><Trash2 size={14} /></Button>
          </div>
          {open === i && (
            <div className="space-y-2.5 border-t border-white/10 p-2.5">
              {children(item, (next) => onChange(items.map((it, x) => (x === i ? next : it))))}
            </div>
          )}
        </div>
      ))}
      <Button className="w-full" onClick={() => { onChange([...items, create()]); setOpen(items.length) }}>
        <Plus size={14} /> Aggiungi
      </Button>
    </div>
  )
}
