import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import App from '../src/App'

const tenant = 'tenant-demo-001'
const proposal = {
  id: 'proposal-RL-001', tenant_id: tenant, created_at: '2026-01-15T12:00:00.000000Z', trace_id: 'trace-rapid-01',
  case_id: 'RL-001', connector: 'HubSpot SIMULATOR', operation: 'ASSIGN_OWNER', target: { object_id: 'hs-contact-2001', field: 'owner' },
  before: { owner: null }, after: { owner: 'AE-West' }, reason: 'WEST routes to AE-West', reversible: true, approval_ttl_seconds: 900,
  idempotency_key: 'rapid-01:tenant-demo-001:RL-001:assign-owner', proposal_hash: 'sha256:proposal', status: 'AWAITING_APPROVAL',
}
let activeProposal: Record<string, unknown> = proposal
const cases = [
  { id: 'RL-001', title: 'Qualified lead has no CRM owner', summary: 'Qualified WEST lead is unowned.', reason_code: 'INVALID_CRM_OWNER', subject_id: 'lead-001', exposure_min: '10000.00', exposure_max: '25000.00', currency: 'USD', status: 'AWAITING_APPROVAL', priority: 'CRITICAL', action_class: 'EXECUTABLE_REPAIR', boundary: 'Only stored owner assignment can execute.', counterevidence: [], evidence_ids: ['ev-1'], evidence: [{ id: 'ev-1', source_system: 'HubSpot SIMULATOR', source_object_type: 'contact', source_object_id: 'hs-contact-2001', observed_at: '2026-01-15T10:01:00.000000Z', predicate: 'owner', value: null, content_hash: 'sha256:evidence' }], proposal, receipt: null, outcome: null },
  { id: 'RL-002', title: 'Qualified form is missing from CRM', summary: 'No matching CRM record.', reason_code: 'FORM_MISSING_FROM_CRM', subject_id: 'lead-002', exposure_min: '5000.00', exposure_max: '15000.00', currency: 'USD', status: 'BLOCKED', priority: 'HIGH', action_class: 'ESCALATION_ONLY', boundary: 'CRM record creation is not available. Create an internal investigation task only.', counterevidence: ['Identity unproven'], evidence_ids: [], evidence: [], proposal: { ...proposal, id: 'proposal-RL-002', case_id: 'RL-002', connector: 'Internal Task SIMULATOR', operation: 'INTERNAL_INVESTIGATION_TASK' }, receipt: null, outcome: null },
  { id: 'RL-003', title: 'Qualified lead breached the sales SLA', summary: 'No activity in 60 minutes.', reason_code: 'QUALIFIED_LEAD_SLA_BREACH', subject_id: 'lead-003', exposure_min: '7500.00', exposure_max: '20000.00', currency: 'USD', status: 'BLOCKED', priority: 'HIGH', action_class: 'ESCALATION_ONLY', boundary: 'Internal task and Slack SIMULATOR escalation only. No email, call, or sequence action.', counterevidence: ['Outward outreach consent is unknown'], evidence_ids: [], evidence: [], proposal: { ...proposal, id: 'proposal-RL-003', case_id: 'RL-003', connector: 'Slack SIMULATOR', operation: 'INTERNAL_ESCALATION' }, receipt: null, outcome: null },
]
const connectors = ['Webflow', 'HubSpot', 'Slack', 'Google Calendar', 'Stripe'].map(name => ({ name, kind: 'SIMULATOR', status: 'HEALTHY', network: 'DISABLED', capabilities: [] }))

function json(data: unknown, status = 200) { return Promise.resolve(new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })) }

describe('Revenue Leak Recovery buyer journey', () => {
  afterEach(() => cleanup())
  beforeEach(() => {
    activeProposal = proposal
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/health')) return json({ mode: 'FIXTURE', kill_switch: false })
      if (url.includes('/api/connectors')) return json(connectors)
      if (url.includes('/api/cases?')) return json(cases)
      if (url.includes('/api/cases/RL-001?')) return json({ ...cases[0], proposal: activeProposal })
      if (url.includes('/api/cases/RL-002?')) return json(cases[1])
      if (url.includes('/api/cases/RL-003?')) return json(cases[2])
      if (url.endsWith('/approve')) return json({ status: 'ACTIVE', expires_at: '2026-01-15T12:15:00.000000Z' })
      if (url.endsWith('/execute')) return json({ provider_request_id: 'hubspot-sim-request-001', pre_state: { owner: null }, requested_change: { owner: 'AE-West' }, post_state: { owner: 'AE-West' }, proposal_hash: 'sha256:proposal', receipt_hash: 'sha256:receipt', status: 'VERIFIED' })
      if (url.endsWith('/escalate')) return json({ internal_task: true, slack_simulator_alert: true, outward_contact: false, status: 'SIMULATED_INTERNAL_ONLY' })
      if (url.includes('value-summary')) return json({ exposure_min: '10000.00', exposure_max: '25000.00', currency: 'USD', verified_workflow_recovery: true, pipeline_observed: false, attributed_revenue: null, attributed_revenue_status: 'PENDING', explanation: 'Revenue is not attributed.' })
      return json({})
    }))
  })

  it('shows fixture truth, command center totals, and five simulator cards', async () => {
    render(<App />)
    expect(screen.getByText('FIXTURE DEMO — NO LIVE SYSTEMS')).toBeVisible()
    expect(await screen.findByText('3 leaks detected')).toBeVisible()
    expect(screen.getByText('$22.5k–$60k')).toBeVisible()
    expect(screen.getByText('1 executable repair')).toBeVisible()
    expect(screen.getByText('2 escalation-only')).toBeVisible()
    expect(screen.getAllByText('SIMULATOR / HEALTHY')).toHaveLength(5)
  })

  it('moves queue to evidence to separate approval and execution controls', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: /leak queue/i }))
    await user.click(screen.getByRole('button', { name: /open RL-001/i }))
    expect(screen.getByRole('heading', { name: 'Evidence & rule' })).toBeVisible()
    expect(screen.getByText('Known from source evidence')).toBeVisible()
    await user.click(screen.getByRole('button', { name: /review exact repair/i }))
    expect(screen.getByText('owner: null → AE-West')).toBeVisible()
    expect(screen.getByText('sha256:proposal')).toBeVisible()
    expect(screen.queryByRole('button', { name: /^execute repair$/i })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /approve exact repair/i }))
    expect(await screen.findByText(/Approval active/)).toBeVisible()
    const approveCall = vi.mocked(fetch).mock.calls.find(([input]) => String(input).endsWith('/approve'))
    expect(JSON.parse(String(approveCall?.[1]?.body))).toEqual({
      tenant_id: tenant,
      expected_proposal_hash: 'sha256:proposal',
    })
    expect(screen.getByRole('button', { name: /^execute repair$/i })).toBeVisible()
  })

  it('renders every meaning-bearing approval field from the API proposal', async () => {
    activeProposal = {
      ...proposal,
      tenant_id: 'tenant-demo-001',
      operation: 'REASSIGN_OWNER',
      target: { object_id: 'hs-contact-adversarial', field: 'owner' },
      before: { owner: 'AE-Old', legacy_region: 'SOUTH' },
      after: { owner: 'AE-North', territory: 'NORTH' },
      reason: 'Adversarial proposal supplied by API',
      reversible: false,
      approval_ttl_seconds: 600,
      proposal_hash: 'sha256:adversarial',
      idempotency_key: 'rapid-01:adversarial',
    }
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: /leak queue/i }))
    await user.click(screen.getByRole('button', { name: /open RL-001/i }))
    await user.click(screen.getByRole('button', { name: /review exact repair/i }))
    expect(screen.getByText('owner: AE-Old → AE-North')).toBeVisible()
    expect(screen.getByText('legacy_region: SOUTH → ∅')).toBeVisible()
    expect(screen.getByText('territory: ∅ → NORTH')).toBeVisible()
    expect(screen.getByText(/hs-contact-adversarial/)).toBeVisible()
    expect(screen.getByText('Reassign Owner')).toBeVisible()
    expect(screen.getByText('Adversarial proposal supplied by API')).toBeVisible()
    expect(screen.getByText('No')).toBeVisible()
    expect(screen.getByText(/10 fixture minutes/)).toBeVisible()
    expect(screen.getByText('sha256:adversarial')).toBeVisible()
    expect(screen.queryByText('HubSpot owner: null → AE-West')).not.toBeInTheDocument()
  })

  it('explains escalation-only boundaries and unknown consent', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: /leak queue/i }))
    await user.click(screen.getByRole('button', { name: /open RL-003/i }))
    expect(screen.getByText(/Outward outreach consent is unknown/)).toBeVisible()
    expect(screen.getByText(/No email, call, or sequence action/)).toBeVisible()
    expect(screen.queryByRole('button', { name: /approve exact repair/i })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /simulate internal escalation/i }))
    expect(await screen.findByText(/Internal task and Slack alert simulated/)).toBeVisible()
    expect(screen.getByText(/No outward contact occurred/)).toBeVisible()
  })
})
