const API = '/api/website-builder'

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const form = body instanceof FormData
  const res = await fetch(`${API}${path}`, {
    method,
    credentials: 'include',
    headers: { Accept: 'application/json', ...(body && !form ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  })
  if (res.status === 401) {
    window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname)
    throw new Error('Autenticazione richiesta')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Errore ${res.status}`)
  return data as T
}

const site = (id: string) => `/websites/${id}`
const page = (id: string, pageId: string) => `${site(id)}/pages/${pageId}`

export const api = {
  websites: () => request<{ websites: Website[] }>('/websites'),
  createWebsite: (name: string) => request<{ website: Website }>('/websites', 'POST', { name }),
  website: (id: string) => request<{ website: Website }>(site(id)),
  patchWebsite: (id: string, body: unknown) => request<{ website: Website }>(site(id), 'PATCH', body),
  deleteWebsite: (id: string) => request(site(id), 'DELETE'),

  page: (id: string, pageId: string) => request<{ page: Page }>(page(id, pageId)),
  createPage: (id: string, title: string) => request<{ page: Page }>(`${site(id)}/pages`, 'POST', { title }),
  patchPage: (id: string, pageId: string, body: unknown) => request<{ page: Page }>(page(id, pageId), 'PATCH', body),
  duplicatePage: (id: string, pageId: string) => request<{ page: Page }>(`${page(id, pageId)}/duplicate`, 'POST', {}),
  deletePage: (id: string, pageId: string) => request(page(id, pageId), 'DELETE'),
  saveSections: (id: string, pageId: string, sections: Section[]) =>
    request<{ sections: Section[] }>(`${page(id, pageId)}/content`, 'PUT', { sections }),
  sectionTypes: () => request<{ sections: { type: string; defaultContent: Record<string, unknown> }[] }>('/sections'),

  navigation: (id: string) => request<{ navigation: Nav[] }>(`${site(id)}/navigation`),
  saveNavigation: (id: string, location: string, items: NavItem[]) =>
    request<{ navigation: Nav }>(`${site(id)}/navigation`, 'PUT', { location, items }),

  templates: () => request<{ templates: Template[] }>('/templates'),
  applyTemplate: (id: string, templateId: string) =>
    request<{ website: Website }>(`${site(id)}/apply-template`, 'POST', { templateId, confirm: true }),

  media: (id: string) => request<{ media: Media[] }>(`${site(id)}/media`),
  uploadMedia: (id: string, file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    return request<{ media: Media }>(`${site(id)}/media`, 'POST', fd)
  },
  deleteMedia: (id: string, mediaId: string) => request(`${site(id)}/media/${mediaId}`, 'DELETE'),

  publish: (id: string) => request<{ website: Website }>(`${site(id)}/publish`, 'POST', {}),
  unpublish: (id: string) => request<{ website: Website }>(`${site(id)}/unpublish`, 'POST', {}),
  publishStatus: (id: string) => request<{ published: boolean; hasUnpublishedChanges: boolean }>(`${site(id)}/publish-status`),
  versions: (id: string) => request<{ versions: Version[] }>(`${site(id)}/versions`),
  rollback: (id: string, versionId: string) => request(`${site(id)}/versions/${versionId}/rollback`, 'POST', {}),

  domains: (id: string) => request<{ domains: Domain[] }>(`${site(id)}/domains`),
  addDomain: (id: string, host: string) => request<{ domain: Domain }>(`${site(id)}/domains`, 'POST', { host, type: 'custom' }),
  verifyDomain: (id: string, domainId: string) => request<{ domain: Domain }>(`${site(id)}/domains/${domainId}/verify`, 'POST', {}),

  messages: (id: string) => request<{ messages: Message[] }>(`${site(id)}/messages`),
  deleteMessage: (id: string, messageId: string) => request(`${site(id)}/messages/${messageId}`, 'DELETE'),

  ristosimply: (id: string) => request<{ ristosimply: { note?: string } }>(`${site(id)}/ristosimply`),

  generateAi: (id: string, prompt: string) =>
    request<{ job: { id: string; patch: { source?: string; sections: Section[] } } }>(`${site(id)}/ai/generate`, 'POST', { prompt }),

  previewHtml: async (id: string, body: unknown, signal?: AbortSignal) => {
    const res = await fetch(`${API}${site(id)}/preview`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'text/html' },
      body: JSON.stringify(body),
      signal,
    })
    if (!res.ok) throw new Error('Anteprima non disponibile')
    return res.text()
  },
}

export type Json = Record<string, any>

export interface Website {
  id: string
  name: string
  slug: string
  status: string
  theme: Json
  settings: Json
  pages?: Page[]
  publicPath: string
}

export interface Page {
  id: string
  title: string
  slug: string
  path: string
  is_home: boolean
  seo?: { title?: string; description?: string }
  sections?: Section[]
}

export interface Section {
  id: string
  type: string
  content: Json
  design: Json
  layout: Json
  settings: Json
}

export interface NavItem { label: string; href: string; pageId?: string | null }
export interface Nav { location: string; items: NavItem[] }
export interface Media { id: string; filename: string; size_bytes: number }
export interface Template { id: string; name: string; category: string; description: string; pageCount: number }
export interface Version { id: string; kind: string; note: string; created_at: string }
export interface Domain { id: string; host: string; type: string; status: string; dns_instructions_json?: string }
export interface Message { id: string; created_at: string; name: string; email: string; phone: string; message: string }
