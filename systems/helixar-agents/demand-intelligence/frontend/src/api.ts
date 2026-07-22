import type { ApiErrorBody, DecisionResponse, DemandBet, Health, MetricEvent, OverlapCell, PainCluster, Receipt, RunRecord, Signal, SourceManifest } from './types'

export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

export class ApiError extends Error {
  constructor(message: string, public readonly code = 'LOCAL_API_ERROR', public readonly runId?: string, public readonly receiptId?: string) { super(message) }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    })
    const body = await response.json().catch(() => ({})) as T | ApiErrorBody
    if (!response.ok) {
      const error = body as ApiErrorBody
      throw new ApiError(error.message || 'The local API rejected this request.', error.error_code, error.run_id, error.receipt_id)
    }
    return body as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError('The local API could not be reached. Confirm the fixture backend is running on localhost:8000.')
  }
}

export const api = {
  health: () => request<Health>('/health'),
  startRun: (idempotencyKey: string) => request<RunRecord>('/runs', { method: 'POST', body: JSON.stringify({ fixture_pack: 'FX-ALL', idempotency_key: idempotencyKey }) }),
  run: (id: string) => request<RunRecord>(`/runs/${encodeURIComponent(id)}`),
  signals: () => request<Signal[]>('/signals'),
  signal: (id: string) => request<Signal>(`/signals/${encodeURIComponent(id)}`),
  painClusters: () => request<PainCluster[]>('/pain-clusters'),
  painCluster: (id: string) => request<PainCluster>(`/pain-clusters/${encodeURIComponent(id)}`),
  overlap: () => request<OverlapCell[]>('/overlap'),
  bets: () => request<DemandBet[]>('/bets'),
  bet: (id: string) => request<DemandBet>(`/bets/${encodeURIComponent(id)}`),
  sources: () => request<SourceManifest[]>('/sources'),
  receipts: () => request<Receipt[]>('/receipts'),
  metrics: () => request<MetricEvent[]>('/metrics'),
  decide: (betId: string, body: { decision: 'approve' | 'reject' | 'hold'; rationale: string; requested_evidence?: string; reviewer_ref: string; idempotency_key: string }) => request<DecisionResponse>(`/bets/${encodeURIComponent(betId)}/decisions`, { method: 'POST', body: JSON.stringify(body) }),
}
