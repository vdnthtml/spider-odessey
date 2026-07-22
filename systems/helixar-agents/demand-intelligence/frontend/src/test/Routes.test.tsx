import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'

const run = {
  contract_version: 'demand-intelligence.v1-draft', run_id: 'run:fixture', idempotency_key: 'run-key', fixture_pack: 'FX-ALL', state: 'succeeded',
  input_hash: 'input-abc', output_hash: 'output-xyz', result_count: 18, external_read_count: 0, external_write_count: 0, created_at: '2026-07-12T12:00:00Z',
}
const source = {
  contract_version: 'demand-intelligence.v1-draft', source_id: 'fixture-source-1', source_family_id: 'family:1', display_name: 'Synthetic Fixture Source 1',
  base_url: 'https://example.invalid', documentation_url: 'https://example.invalid/docs', access_kind: 'fixture', terms_url: 'https://example.invalid/terms',
  license: 'synthetic', allowed_use: 'allow', requires_auth: false, rate_policy: 'no network', freshness_sla: 'fixed fixture clock', reliability_grade: 'A-fixture',
  bias_notes: 'Synthetic acceptance evidence only', connector_version: 'fixture.v1', terms_reviewed_at: '2026-07-12T12:00:00Z', enabled: true,
}

function mockApi(values: Record<string, unknown>) {
  vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), window.location.origin)
    const key = `${init?.method ?? 'GET'} ${url.pathname}`
    const value = values[key] ?? values[url.pathname] ?? (key === 'POST /api/v1/runs' ? run : undefined)
    return Promise.resolve(new Response(JSON.stringify(value ?? []), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  }))
}

function visit(path: string) { window.history.pushState({}, '', path) }

describe('top-level operator routes', () => {
  beforeEach(() => { vi.restoreAllMocks(); visit('/') })

  it('renders the approvals queue route', async () => {
    visit('/approvals')
    mockApi({ '/api/v1/bets': [], '/api/v1/receipts': [] })
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Approvals' })).toBeInTheDocument()
    expect(screen.getByText(/machine candidate is never an automatic approval/i)).toBeInTheDocument()
  })

  it('renders governed source manifests', async () => {
    visit('/sources')
    mockApi({ '/api/v1/sources': [source] })
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Sources' })).toBeInTheDocument()
    expect(screen.getByText('Synthetic Fixture Source 1')).toBeInTheDocument()
  })

  it('renders run hashes and telemetry', async () => {
    visit(`/runs/${encodeURIComponent(run.run_id)}`)
    mockApi({ [`/api/v1/runs/${encodeURIComponent(run.run_id)}`]: run, '/api/v1/receipts': [], '/api/v1/metrics': [] })
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Run detail' })).toBeInTheDocument()
    expect(screen.getByText('output-xyz')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /replay idempotently/i })).toBeEnabled()
  })
})
