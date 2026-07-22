import type { Connector, DecisionRecord, Envelope, GraphData, Opportunity, OpportunityFilters, PageData, Proposal, Receipt, Run } from './types'

const BASE = import.meta.env.VITE_API_BASE ?? ''
export class ApiError extends Error { constructor(public errors: { code: string; message: string }[], public status: number) { super(errors[0]?.message ?? `Request failed (${status})`) } }
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}/api/v1${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } })
  const body = await response.json().catch(() => ({ errors: [{ code: 'INVALID_RESPONSE', message: `Request failed (${response.status})` }] })) as Envelope<T>
  if (!response.ok || body.errors.length) throw new ApiError(body.errors, response.status)
  return body.data
}
export const api = {
  health: () => request<{ fixture_mode: boolean; network_guard: { policy: string; installed: boolean; blocked_attempts: number; allowed_attempts: number }; database: string; external_execution_available: false }>('/health'),
  sites: () => request<{ id: string; canonical_origin: string; fixture_banner: string }[]>('/sites'),
  connectors: () => request<Connector[]>('/connectors'),
  opportunities: (filters: OpportunityFilters = {}) => {
    const query = new URLSearchParams(Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])))
    return request<Opportunity[]>(`/opportunities${query.size ? `?${query}` : ''}`)
  },
  opportunity: (id: string) => request<Opportunity>(`/opportunities/${id}`),
  run: (fixture_id: string) => request<Run>('/runs', { method: 'POST', body: JSON.stringify({ fixture_id }) }),
  runs: () => request<Run[]>('/runs'),
  reset: () => request<{ reset: true; deterministic: true }>('/demo/reset', { method: 'POST' }),
  graph: () => request<GraphData>('/graph'),
  page: (id: string) => request<PageData>(`/pages/${encodeURIComponent(id)}`),
  proposal: (opportunity_id: string) => request<Proposal>('/proposals', { method: 'POST', body: JSON.stringify({ opportunity_id }) }),
  diff: (id: string) => request<Proposal>(`/proposals/${id}/diff`),
  decide: (proposal: Proposal, approver: string, decision: 'approve' | 'reject' | 'hold') => request<{ decision: { id: string; decision: 'approve' | 'reject' | 'hold'; reason: string }; receipt: Receipt | null; external_execution_available: false }>(`/proposals/${proposal.id}/decisions`, { method: 'POST', body: JSON.stringify({ approver, decision, reason: 'Fixture-only operator review', proposal_hash: proposal.proposal_hash, preview_hash: proposal.diff_hash, target_snapshot_hash: proposal.target_snapshot_hash }) }),
  receipts: () => request<Receipt[]>('/receipts'),
  decisions: () => request<DecisionRecord[]>('/decisions'),
  metrics: () => request<Record<string, unknown>[]>('/metrics'),
}
export const fixtureIds = Array.from({ length: 18 }, (_, i) => `OA-F${String(i + 1).padStart(2, '0')}`)
