export type Envelope<T> = {
  schema_version: string
  request_id?: string
  generated_at?: string
  mode: 'fixture'
  data_freshness?: string
  errors: { code: string; message: string }[]
  data: T
}

export type Evidence = { id: string; provenance_id: string; observation: string; target: string }
export type Provenance = { id: string; source_ref: string; source_kind: 'fixture'; observed_at: string; content_hash: string }
export type Freshness = 'fresh' | 'stale'
export type OpportunityFilters = { diagnosis?: string; freshness?: Freshness; risk?: string; status?: string }
export type Opportunity = {
  id: string; source_ref: string; run_id: string; diagnosis_type: string; reason_codes: string[]
  affected_target: string; target_snapshot_hash: string; evidence_refs?: string[]; counterevidence: string[]
  falsification_condition: string; score_inputs: Record<string, number>; score_version: string
  threshold_version: string; score: number; risk_hint: string; status: string; freshness: Freshness
  observed_at: string; fresh_until: string; evidence: Evidence[]; provenance: Provenance[]
}
export type Proposal = {
  id: string; opportunity_id: string; target_snapshot_hash: string; patch_type: string
  before: Record<string, unknown>; after: Record<string, unknown>; diff_hash: string
  preview_hash: string; proposal_hash: string; claims: string[]; evidence_refs?: string[]
  expected_metric: string; side_effects: string[]; rollback_plan: string; expires_at: string
  external_execution_available: false; approval_eligible?: boolean; evidence?: Evidence[]; provenance?: Provenance[]
  policy_version?: string; policy_hash?: string
}
export type PageData = {
  id: string; canonical_url: string
  search: { impressions: number; clicks: number; ctr: number }[]
  index: { observed: true; indexed: boolean; index_verdict: string; robots_allowed: boolean; rendered_noindex: boolean; http_status: number | null } | null
  entities: { subject: string; relation: string; object: string; relation_present: true }[]
  links: { valid_sources: number; total_sources: number }[]
  citations: { valid: number; owned: number; total: number }[]
  evidence: Evidence[]; provenance: Provenance[]
}
export type Receipt = { id: string; decision_id: string; proposal_id: string; proposal_hash: string; decision_hash: string; preview_hash: string; target_snapshot_hash: string; idempotency_key: string; before_hash: string; after_hash: string; network_calls: number; external_writes: number; status: string; verification: string }
export type DecisionRecord = { id: string; proposal_id: string; approver: string; decision: 'approve'|'reject'|'hold'; reason: string; decided_at: string; expires_at: string; proposal_hash: string; preview_hash: string; target_snapshot_hash: string }
export type Run = { id: string; fixture_id: string; reason_code: string; state: string; approval_enabled: boolean; network_calls: number; external_writes: number; opportunities: Opportunity[]; proposals: Proposal[]; citation_metric?: Record<string, unknown>; receipt?: Receipt }
export type Connector = { connector_name: string; mock_only: true; status?: string; blocked_reason: string; last_fixture_success?: string | null; last_fixture_error?: string | null; freshness?: string; required_gate?: string }
export type GraphData = { nodes: { id: string; kind: string }[]; edges: { source: string; target: string; relation: string }[]; table: { source: string; relation: string; target: string }[] }
