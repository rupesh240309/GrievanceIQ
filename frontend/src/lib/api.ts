/** Typed API client. All requests are same-origin so the FastAPI backend can
 * serve the built SPA without CORS friction. */

const TOKEN_KEY = 'giq-token'

export type Role = 'administrator' | 'officer'

export interface User {
  id: number
  email: string
  full_name: string
  role: Role
  department: string | null
  is_active: boolean
  created_at: string
  last_login_at: string | null
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface Complaint {
  id: number
  reference: string
  title: string
  description: string
  language: string
  category: string
  department: string
  district: string
  locality: string | null
  status: string
  priority: string
  is_synthetic: boolean
  reopen_count: number
  complained_at: string
  resolved_at: string | null
  created_at: string
  updated_at: string
}

export interface HistoryEntry {
  id: number
  action: string
  from_status: string | null
  to_status: string | null
  note: string | null
  actor_name: string | null
  created_at: string
}

export interface Analysis {
  id?: number
  predicted_category: string
  category_confidence: number
  category_scores?: Record<string, number>
  suggested_department: string
  suggested_priority: string
  priority_score: number
  priority_reasons?: string[]
  summary: string
  keywords: string[]
  language_detected?: string
  similar?: SimilarComplaint[]
  similar_complaints?: SimilarComplaint[]
  engine: string
  created_at?: string
}

export interface SimilarComplaint {
  id: number
  reference: string
  title: string
  district: string
  category: string
  status: string
  similarity: number
}

export interface ComplaintDetail extends Complaint {
  history: HistoryEntry[]
  latest_analysis: Analysis | null
}

export interface ComplaintPage {
  items: Complaint[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface Overview {
  total_complaints: number
  open_complaints: number
  resolved_complaints: number
  reopened_complaints: number
  in_progress_complaints: number
  under_review_complaints: number
  repeat_rate: number
  recurring_patterns: number
  avg_resolution_days: number | null
  high_priority_open: number
  synthetic_share: number
}

export interface Bucket {
  label: string
  value: number
  extra?: Record<string, number | string | null> | null
}

export interface SeriesPoint {
  label: string
  values: Record<string, number>
}

export interface AnalyticsResponse {
  buckets: Bucket[]
  series: SeriesPoint[]
  meta: Record<string, unknown>
}

export interface SimilarityPair {
  complaint_a_id: number
  complaint_a_reference: string
  complaint_a_title: string
  complaint_b_id: number
  complaint_b_reference: string
  complaint_b_title: string
  similarity: number
  district: string
  category: string
  status_a: string
  status_b: string
  review_decision: 'duplicate' | 'distinct' | null
}

export interface SimilarityCluster {
  cluster_id: string
  size: number
  category: string
  district: string
  keywords: string[]
  max_similarity: number
  mean_similarity: number
  reopened: number
  statuses: string[]
  member_ids: number[]
}

export interface SimilarityResponse {
  pairs: SimilarityPair[]
  threshold: number
  duplicate_threshold: number
  clusters: SimilarityCluster[]
  engine: string
}

export interface Hypothesis {
  cause: string
  detail: string
  investigation: string
  confidence: number
  type: string
  labels: string
}

export interface GraphNode {
  id: string
  type: string
  label: string
  confidence?: number
  title?: string
}

export interface GraphEdge {
  source: string
  target: string
  label: string
}

export interface RootCause {
  issue_key: string
  title: string
  category: string
  district: string
  locality: string | null
  complaint_count: number
  reopened_count: number
  similarity_cluster_size: number
  window_days: number
  trend: string
  trend_delta: number
  evidence_strength: number
  evidence: Array<{ label: string; value: number | string | null; weight: string }>
  hypotheses: Hypothesis[]
  department: string
  recommended_investigation: string
  supporting_complaints: Array<{
    id: number
    reference: string
    title: string
    status: string
    district: string
    locality: string | null
    complained_at: string
    reopen_count: number
  }>
  graph: { nodes: GraphNode[]; edges: GraphEdge[] }
  statuses: Record<string, number>
}

export interface Recommendation {
  id: number
  complaint_id: number | null
  district: string
  category: string
  issue_key: string
  title: string
  preventive_action: string
  department: string
  investigation_priority: string
  evidence_strength: number
  expected_outcome: string
  status: string
  review_note: string | null
  created_at: string
  updated_at: string
  evidence: Array<{ label: string; value: number | string | null; weight: string }>
}

export interface AuditEntry {
  id: number
  actor_email: string | null
  action: string
  entity: string
  entity_id: string | null
  detail: string | null
  created_at: string
}

export interface MetaOptions {
  categories: string[]
  districts: string[]
  statuses: string[]
  priorities: string[]
  departments: string[]
  localities: string[]
  open_statuses: string[]
  total: number
}

export class ApiError extends Error {
  status: number
  errors?: Array<{ field: string; message: string }>

  constructor(message: string, status: number, errors?: Array<{ field: string; message: string }>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export const tokenStore = {
  get: (): string | null => {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set: (token: string) => {
    try {
      localStorage.setItem(TOKEN_KEY, token)
    } catch {
      /* storage may be unavailable in private mode */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* ignore */
    }
  },
}

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

type Query = Record<string, string | number | boolean | null | undefined>

function buildQuery(params?: Query): string {
  if (!params) return ''
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = tokenStore.get()
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type') && init.body) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`https://grievanceiq-hal8.onrender.com${path}`, { ...init, headers })
  } catch {
    throw new ApiError('Cannot reach the GrievanceIQ API. Is the backend running?', 0)
  }

  if (response.status === 401) {
    tokenStore.clear()
    onUnauthorized?.()
  }

  const contentType = response.headers.get('Content-Type') || ''
  const isJson = contentType.includes('application/json')
  const payload = isJson ? await response.json().catch(() => null) : null

  if (!response.ok) {
    const message =
      (payload && (payload.detail || payload.message)) || `Request failed with status ${response.status}`
    throw new ApiError(
      typeof message === 'string' ? message : 'Request failed',
      response.status,
      payload?.errors,
    )
  }
  return payload as T
}

export const api = {
  /* ---------------------------------------------------------------- auth */
  login: (email: string, password: string) =>
    request<TokenResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (body: { email: string; full_name: string; password: string; role: Role; department?: string }) =>
    request<TokenResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request<User>('/api/auth/me'),
  demoAccounts: () =>
    request<{
      enabled: boolean
      accounts: Array<{ role: Role; email: string; password: string; name: string }>
      note?: string
    }>('/api/auth/demo-accounts'),

  /* ---------------------------------------------------------- complaints */
  complaints: (params?: Query) => request<ComplaintPage>(`/api/complaints${buildQuery(params)}`),
  complaint: (id: number) => request<ComplaintDetail>(`/api/complaints/${id}`),
  createComplaint: (body: Record<string, unknown>) =>
    request<Complaint>('/api/complaints', { method: 'POST', body: JSON.stringify(body) }),
  updateComplaint: (id: number, body: Record<string, unknown>) =>
    request<ComplaintDetail>(`/api/complaints/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteComplaint: (id: number) =>
    request<{ message: string }>(`/api/complaints/${id}`, { method: 'DELETE' }),
  addNote: (id: number, note: string) =>
    request<ComplaintDetail>(`/api/complaints/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  meta: () => request<MetaOptions>('/api/complaints/meta/options'),

  /* ----------------------------------------------------------- analytics */
  overview: (params?: Query) => request<Overview>(`/api/analytics/overview${buildQuery(params)}`),
  districts: () => request<AnalyticsResponse>('/api/analytics/districts'),
  departments: () => request<AnalyticsResponse>('/api/analytics/departments'),
  categories: () => request<AnalyticsResponse>('/api/analytics/categories'),
  statusBreakdown: () => request<AnalyticsResponse>('/api/analytics/status'),
  trends: (params?: Query) => request<AnalyticsResponse>(`/api/analytics/trends${buildQuery(params)}`),
  reopened: () => request<AnalyticsResponse>('/api/analytics/reopened'),
  priorityMix: () => request<AnalyticsResponse>('/api/analytics/priority'),
  recurringLocations: () => request<AnalyticsResponse>('/api/analytics/recurring-locations'),
  heatmap: () =>
    request<{
      meta: {
        matrix: Array<{ district: string; cells: Array<{ count: number; reopen_share: number }> }>
        categories: string[]
        districts: string[]
        peak: number
        note: string
      }
    }>('/api/analytics/heatmap'),
  district: (name: string) => request<Record<string, any>>(`/api/analytics/district/${encodeURIComponent(name)}`),
  patterns: (params?: Query) =>
    request<{ clusters: SimilarityCluster[]; issues: RootCause[]; engine: string; analysed_complaints: number }>(
      `/api/analytics/patterns${buildQuery(params)}`,
    ),

  /* ------------------------------------------------------------------ ai */
  analyze: (body: { text: string; title?: string; district?: string; complaint_id?: number }) =>
    request<Analysis>('/api/ai/analyze', { method: 'POST', body: JSON.stringify(body) }),
  similarity: (params?: Query) => request<SimilarityResponse>(`/api/ai/similarity${buildQuery(params)}`),
  compareText: (body: { text_a: string; text_b: string; district?: string }) =>
    request<SimilarityResponse>('/api/ai/similarity', { method: 'POST', body: JSON.stringify(body) }),
  reviewPair: (body: {
    complaint_a_id: number
    complaint_b_id: number
    similarity: number
    decision: 'duplicate' | 'distinct'
    note?: string
  }) => request<{ message: string }>('/api/ai/similarity/review', { method: 'POST', body: JSON.stringify(body) }),
  rootCauses: (params?: Query) => request<RootCause[]>(`/api/ai/root-causes${buildQuery(params)}`),
  engine: () => request<Record<string, any>>('/api/ai/engine'),

  /* ----------------------------------------------------- recommendations */
  recommendations: (params?: Query) => request<Recommendation[]>(`/api/recommendations${buildQuery(params)}`),
  generateRecommendations: (params?: Query) =>
    request<Recommendation[]>(`/api/recommendations/generate${buildQuery(params)}`, { method: 'POST' }),
  createRecommendation: (body: Record<string, unknown>) =>
    request<Recommendation>('/api/recommendations', { method: 'POST', body: JSON.stringify(body) }),
  reviewRecommendation: (id: number, body: { status: string; review_note?: string }) =>
    request<Recommendation>(`/api/recommendations/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  recommendationStats: () =>
    request<{
      total: number
      by_status: Record<string, number>
      accepted: number
      completed: number
      proposed: number
      rejected: number
      avg_evidence_strength: number
    }>('/api/recommendations/stats'),

  /* -------------------------------------------------------------- reports */
  audit: (limit = 60) => request<AuditEntry[]>(`/api/audit${buildQuery({ limit })}`),
  users: () => request<Array<Record<string, any>>>('/api/users'),
  exportUrl: (params?: Query) => `/api/reports/export${buildQuery(params)}`,
  health: () => request<Record<string, any>>('/api/health'),
}
