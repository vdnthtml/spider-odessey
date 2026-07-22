import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'

const run = {
  contract_version: 'demand-intelligence.v1-draft', run_id: 'run:fixture', idempotency_key: 'run-key',
  fixture_pack: 'FX-ALL', state: 'partial', input_hash: 'input-abc', output_hash: 'output-xyz',
  result_count: 18, external_read_count: 0, external_write_count: 0, created_at: '2026-07-12T12:00:00Z',
}
const bet = {
  contract_version: 'demand-intelligence.v1-draft', bet_id: 'bet:fx-01',
  score_version: 'demand-intelligence-score.v1-provisional', threshold_version: 'threshold.v1',
  topic_id: 'topic:demand-workflow', persona: 'growth-operator', problem: 'Costly manual demand research',
  movement_assessment_id: 'move:1', pain_cluster_id: 'pain:fx-01', trend_strength: 82,
  opportunity_strength: 76, bet_strength: 79, evidence_confidence: .82, manipulation_risk: .08,
  freshness: 91, evidence_ids: ['evidence:fx-01:01'], counterevidence_ids: ['evidence:fx-01:counter'],
  assumptions: ['Founders can be reached'], reason_codes: ['MOVEMENT_VELOCITY_HIGH', 'PAIN_REPEATED'],
  recommended_experiment: 'Run five reversible interviews.', state: 'candidate',
  expires_at: '2026-08-12T12:00:00Z', created_at: '2026-07-12T12:00:00Z',
  entity_hash: 'entity-hash', fixture_id: 'FX-01', fixture_or_live: 'fixture',
}
const watchBet = { ...bet, bet_id: 'bet:fx-02', fixture_id: 'FX-02', state: 'watch', freshness: 38,
  persona: 'founder', evidence_ids: ['evidence:fx-02:01'], reason_codes: ['SINGLE_SOURCE_ONLY'] }
const source = {
  contract_version: 'demand-intelligence.v1-draft', source_id: 'fixture-source-1', source_family_id: 'family:1',
  display_name: 'Synthetic Fixture Source 1', base_url: 'https://example.invalid', documentation_url: 'https://example.invalid/docs',
  access_kind: 'fixture', terms_url: 'https://example.invalid/terms', license: 'synthetic', allowed_use: 'allow',
  requires_auth: false, rate_policy: 'no network', freshness_sla: 'fixed fixture clock', reliability_grade: 'A-fixture',
  bias_notes: 'Synthetic acceptance evidence only', connector_version: 'fixture.v1',
  terms_reviewed_at: '2026-07-12T12:00:00Z', enabled: true,
}
const receipt = {
  contract_version: 'demand-intelligence.v1-draft', receipt_id: 'receipt:decision:1', run_id: run.run_id,
  action_type: 'approve', entity_type: 'demand_bet', entity_id: bet.bet_id, actor_type: 'human', actor_ref: 'operator',
  input_hash: 'decision-input-hash', output_hash: 'decision-output-hash', idempotency_key: 'decision-key',
  started_at: '2026-07-12T12:01:00Z', finished_at: '2026-07-12T12:01:00Z', status: 'succeeded',
  fixture_or_live: 'fixture', external_read_count: 0, external_write_count: 0, error_code: null,
}
const decisionResponse = {
  contract_version: 'demand-intelligence.v1-draft',
  decision: { contract_version: 'demand-intelligence.v1-draft', decision_id: 'decision:1', bet_id: bet.bet_id,
    decision: 'approve', rationale: 'Strong corroborated evidence', requested_evidence: null, reviewer_ref: 'operator',
    idempotency_key: 'decision-key', created_at: '2026-07-12T12:01:00Z', prior_state: 'candidate', new_state: 'approved' },
  receipt,
}

function route(path: string) {
  window.history.pushState({}, '', path)
}

function respond(dataByPath: Record<string, unknown>, delay = false) {
  vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), window.location.origin)
    if (delay) return new Promise(() => undefined)
    const key = `${init?.method ?? 'GET'} ${url.pathname}`
    const data = dataByPath[key] ?? dataByPath[url.pathname] ?? (key === 'POST /api/v1/runs' ? run : undefined)
    if (data instanceof Error) return Promise.reject(data)
    if (data === undefined) return Promise.resolve(new Response(JSON.stringify({ error_code: 'NOT_FOUND', message: 'Missing' }), { status: 404 }))
    return Promise.resolve(new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  }))
}

describe('operator UI states and flows', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    route('/')
  })

  it('shows a labelled loading state and fixture safety banner', () => {
    respond({}, true)
    render(<App />)
    expect(screen.getByRole('status', { name: /loading overview/i })).toBeInTheDocument()
    expect(screen.getByText(/FIXTURE MODE/i)).toBeInTheDocument()
    expect(screen.getByText(/zero network.*zero external writes/i)).toBeInTheDocument()
  })

  it('distinguishes an empty fixture queue', async () => {
    route('/radar')
    respond({ '/api/v1/bets': [], '/api/v1/sources': [] })
    render(<App />)
    expect(await screen.findByText(/No records in the loaded fixtures/i)).toBeInTheDocument()
  })

  it('renders a safe error with retry', async () => {
    route('/radar')
    respond({ '/api/v1/bets': new Error('offline'), '/api/v1/sources': [] })
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/local API could not be reached/i)
    expect(screen.getByRole('button', { name: /retry/i })).toBeEnabled()
  })

  it('filters by status, freshness and source evidence', async () => {
    route('/radar')
    respond({ '/api/v1/bets': [bet, watchBet], '/api/v1/sources': [source] })
    render(<App />)
    expect(await screen.findByText('FX-01')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText(/status/i), 'watch')
    expect(screen.queryByText('FX-01')).not.toBeInTheDocument()
    expect(screen.getByText('FX-02')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText(/freshness/i), 'fresh')
    expect(screen.getByText(/Filters removed all records/i)).toBeInTheDocument()
  })

  it('opens and closes the accessible evidence drawer with provenance and counterevidence', async () => {
    route(`/bets/${encodeURIComponent(bet.bet_id)}`)
    respond({ [`/api/v1/bets/${encodeURIComponent(bet.bet_id)}`]: bet, '/api/v1/sources': [source] })
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: /evidence:fx-01:01/i }))
    const drawer = screen.getByRole('dialog', { name: /evidence details/i })
    expect(drawer).toHaveTextContent('FIXTURE')
    expect(drawer).toHaveTextContent('evidence:fx-01:01')
    expect(drawer).toHaveTextContent(/Synthetic Fixture Source 1/i)
    expect(drawer).toHaveTextContent(/linked counterevidence/i)
    await userEvent.click(within(drawer).getByRole('button', { name: /close/i }))
    expect(screen.queryByRole('dialog', { name: /evidence details/i })).not.toBeInTheDocument()
  })

  it('requires rationale, approves, and displays the immutable receipt', async () => {
    route(`/bets/${encodeURIComponent(bet.bet_id)}`)
    respond({
      [`/api/v1/bets/${encodeURIComponent(bet.bet_id)}`]: bet,
      '/api/v1/sources': [source],
      [`POST /api/v1/bets/${encodeURIComponent(bet.bet_id)}/decisions`]: decisionResponse,
    })
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: /^approve$/i }))
    const dialog = screen.getByRole('dialog', { name: /confirm approve/i })
    expect(within(dialog).getByRole('button', { name: /submit decision/i })).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText(/rationale/i), 'Strong corroborated evidence')
    await userEvent.click(within(dialog).getByRole('button', { name: /submit decision/i }))
    expect(await screen.findByText('receipt:decision:1')).toBeInTheDocument()
    expect(screen.getByText('decision-output-hash')).toBeInTheDocument()
    expect(screen.getByText(/immutable receipt/i)).toBeInTheDocument()
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/decisions'), expect.objectContaining({ method: 'POST' })))
  })

  it('requires requested evidence when holding a bet', async () => {
    route(`/bets/${encodeURIComponent(bet.bet_id)}`)
    respond({ [`/api/v1/bets/${encodeURIComponent(bet.bet_id)}`]: bet, '/api/v1/sources': [source] })
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: /^hold$/i }))
    const dialog = screen.getByRole('dialog', { name: /confirm hold/i })
    await userEvent.type(within(dialog).getByLabelText(/rationale/i), 'Coverage is not sufficient yet')
    expect(within(dialog).getByRole('button', { name: /submit decision/i })).toBeDisabled()
    expect(within(dialog).getByLabelText(/requested evidence/i)).toBeRequired()
  })
})
