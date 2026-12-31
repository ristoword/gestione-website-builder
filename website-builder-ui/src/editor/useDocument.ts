import { useCallback, useEffect, useRef, useState } from 'react'
import { api, Section } from '../api/client'

export type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

/** Sezioni della pagina aperta: salvataggio automatico e annulla/ripeti. */
export function useDocument(websiteId: string, onError: (msg: string) => void) {
  const [pageId, setPageId] = useState('')
  const [sections, setSections] = useState<Section[]>([])
  const [state, setState] = useState<SaveState>('saved')
  const [, setTick] = useState(0)

  const current = useRef<{ pageId: string; sections: Section[] }>({ pageId: '', sections: [] })
  const past = useRef<Section[][]>([])
  const future = useRef<Section[][]>([])
  const last = useRef({ key: '', time: 0 })
  const timer = useRef<number>()
  const pending = useRef<{ pageId: string; sections: Section[] } | null>(null)
  const queue = useRef<Promise<boolean>>(Promise.resolve(true))

  /** Salva subito le modifiche in attesa. Restituisce false se il salvataggio fallisce. */
  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    queue.current = queue.current.then(async () => {
      const job = pending.current
      if (!job) return true
      pending.current = null
      setState('saving')
      try {
        await api.saveSections(websiteId, job.pageId, job.sections)
        if (!pending.current) setState('saved')
        return true
      } catch (e) {
        pending.current = pending.current || job
        setState('error')
        onError(`Salvataggio non riuscito: ${(e as Error).message}`)
        return false
      }
    })
    return queue.current
  }, [websiteId, onError])

  const apply = useCallback((next: Section[]) => {
    current.current = { ...current.current, sections: next }
    pending.current = { pageId: current.current.pageId, sections: next }
    setSections(next)
    setState('dirty')
    setTick((n) => n + 1)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, 700)
  }, [flush])

  /** Modifiche ravvicinate con la stessa chiave contano come un solo passo di annullamento. */
  const change = useCallback((next: Section[], key = '') => {
    const now = Date.now()
    if (!key || key !== last.current.key || now - last.current.time > 1200) {
      past.current = [...past.current.slice(-49), current.current.sections]
    }
    last.current = { key, time: now }
    future.current = []
    apply(next)
  }, [apply])

  const undo = useCallback(() => {
    const prev = past.current.pop()
    if (!prev) return
    future.current.push(current.current.sections)
    last.current.key = ''
    apply(prev)
  }, [apply])

  const redo = useCallback(() => {
    const next = future.current.pop()
    if (!next) return
    past.current.push(current.current.sections)
    last.current.key = ''
    apply(next)
  }, [apply])

  const load = useCallback((id: string, list: Section[]) => {
    current.current = { pageId: id, sections: list }
    past.current = []
    future.current = []
    pending.current = null
    setPageId(id)
    setSections(list)
    setState('saved')
  }, [])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  return {
    pageId, sections, state, change, undo, redo, load, flush, current,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  }
}
