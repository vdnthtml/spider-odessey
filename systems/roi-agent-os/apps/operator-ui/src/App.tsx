import { useEffect, useMemo, useState } from 'react'
import './styles.css'

const TENANT = 'tenant-demo-001'
type Screen = 'command' | 'queue' | 'detail' | 'approval' | 'receipt'
type Connector = { name: string; kind: string; status: string; network: string }
type Evidence = { id: string; source_system: string; source_object_type: string; source_object_id: string; observed_at: string; predicate: string; value: unknown; content_hash: string }
type Proposal = { id: string; tenant_id: string; connector: string; operation: string; target: Record<string, unknown>; before: Record<string, unknown>; after: Record<string, unknown>; reason: string; reversible: boolean; approval_ttl_seconds: number; idempotency_key: string; proposal_hash: string; status: string }
type Receipt = { provider_request_id: string; pre_state: Record<string, unknown>; requested_change: Record<string, unknown>; post_state: Record<string, unknown>; proposal_hash: string; receipt_hash: string; status: string; verified_at?: string }
type Outcome = { metric: string; value: boolean; observed_at: string; source_system: string }
type Case = { id: string; title: string; summary: string; reason_code: string; subject_id: string; exposure_min: string; exposure_max: string; currency: string; status: string; priority: string; action_class: string; boundary: string; counterevidence: string[]; evidence_ids: string[]; evidence: Evidence[]; proposal: Proposal; receipt: Receipt | null; outcome: Outcome | null }
type Summary = { exposure_min: string; exposure_max: string; currency: string; verified_workflow_recovery: boolean; pipeline_observed: boolean; attributed_revenue: string | null; attributed_revenue_status: string; explanation: string }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init)
  const data = await response.json()
  if (!response.ok) throw new Error(data.detail?.message || `Request failed (${response.status})`)
  return data
}
function post<T>(path: string, body: object): Promise<T> { return request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }
const money = (value: string) => `$${Number(value).toLocaleString('en-US', { maximumFractionDigits: 0 })}`
const shortMoney = (value: number) => `$${value / 1000}k`
const valueText = (value: unknown) => value === undefined ? '∅' : value === null ? 'null' : typeof value === 'object' ? JSON.stringify(value) : String(value)
const fieldLabel = (value: string) => value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, character => character.toUpperCase())
const stateText = (state: Record<string, unknown>) => Object.entries(state).map(([key, value]) => `${key}: ${valueText(value)}`).join(' · ') || 'none'

export default function App() {
  const [screen, setScreen] = useState<Screen>('command')
  const [cases, setCases] = useState<Case[]>([])
  const [connectors, setConnectors] = useState<Connector[]>([])
  const [selected, setSelected] = useState<Case | null>(null)
  const [approved, setApproved] = useState(false)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [escalation, setEscalation] = useState('')
  const [killSwitch, setKillSwitch] = useState(false)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true); setError('')
    try {
      const [loadedCases, loadedConnectors, health] = await Promise.all([
        request<Case[]>(`/api/cases?tenant_id=${TENANT}`), request<Connector[]>('/api/connectors'), request<{ kill_switch: boolean }>('/api/health'),
      ])
      setCases(loadedCases); setConnectors(loadedConnectors); setKillSwitch(health.kill_switch)
      const receiptRoute = window.location.hash.match(/^#receipt\/([^/]+)$/)
      if (receiptRoute) {
        const caseId = decodeURIComponent(receiptRoute[1])
        const fresh = await request<Case>(`/api/cases/${caseId}?tenant_id=${TENANT}`)
        if (fresh.receipt) {
          const value = await request<Summary>(`/api/cases/${caseId}/value-summary?tenant_id=${TENANT}`)
          setSelected(fresh); setApproved(false); setReceipt(fresh.receipt); setSummary(value); setOutcome(fresh.outcome); setScreen('receipt')
        }
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load fixture API') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  const exposure = useMemo(() => cases.reduce((acc, item) => [acc[0] + Number(item.exposure_min), acc[1] + Number(item.exposure_max)], [0, 0]), [cases])
  const verified = cases.filter(item => item.status === 'OBSERVING' || item.status === 'MEASURED').length

  async function openCase(item: Case) {
    setError(''); setApproved(false); setReceipt(null); setSummary(null); setOutcome(null); setEscalation('')
    try {
      const fresh = await request<Case>(`/api/cases/${item.id}?tenant_id=${TENANT}`)
      setSelected(fresh)
      if (fresh.receipt) {
        const value = await request<Summary>(`/api/cases/${item.id}/value-summary?tenant_id=${TENANT}`)
        setReceipt(fresh.receipt); setSummary(value); setOutcome(fresh.outcome); setScreen('receipt')
        window.history.replaceState(null, '', `#receipt/${encodeURIComponent(item.id)}`)
      } else {
        setScreen('detail')
      }
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load case') }
  }
  async function approve() {
    if (!selected) return
    setWorking(true); setError('')
    try { await post(`/api/cases/${selected.id}/approve`, { tenant_id: TENANT, expected_proposal_hash: selected.proposal.proposal_hash }); setApproved(true) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Approval failed') }
    finally { setWorking(false) }
  }
  async function execute() {
    if (!selected) return
    setWorking(true); setError('')
    try {
      const result = await post<Receipt>(`/api/cases/${selected.id}/execute`, { tenant_id: TENANT })
      const value = await request<Summary>(`/api/cases/${selected.id}/value-summary?tenant_id=${TENANT}`)
      setReceipt(result); setSummary(value); setScreen('receipt')
      window.history.replaceState(null, '', `#receipt/${encodeURIComponent(selected.id)}`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Execution failed') }
    finally { setWorking(false) }
  }
  async function advanceOutcome() {
    setWorking(true); setError('')
    try {
      const observed = await post<Outcome>('/api/demo/advance-outcome', { tenant_id: TENANT, transition: 'RL-001_MEETING_HELD' })
      const value = await request<Summary>('/api/cases/RL-001/value-summary?tenant_id=tenant-demo-001')
      setOutcome(observed); setSummary(value); setSelected(current => current ? { ...current, outcome: observed } : current)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Outcome unavailable') }
    finally { setWorking(false) }
  }
  async function simulateEscalation() {
    if (!selected) return
    setWorking(true); setError('')
    try {
      await post(`/api/cases/${selected.id}/escalate`, { tenant_id: TENANT })
      setEscalation(selected.id === 'RL-003' ? 'Internal task and Slack alert simulated. No outward contact occurred.' : 'Internal investigation task simulated. No CRM record was created.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Internal simulation failed') }
    finally { setWorking(false) }
  }
  async function toggleKillSwitch() {
    const next = !killSwitch; setWorking(true); setError('')
    try { await post('/api/system/kill-switch', { tenant_id: TENANT, enabled: next }); setKillSwitch(next) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Kill switch failed') }
    finally { setWorking(false) }
  }

  return <div className="app-shell">
    <div className="fixture-banner"><span className="pulse" /> FIXTURE DEMO — NO LIVE SYSTEMS <span>All providers are simulators · Network disabled</span></div>
    <header className="topbar">
      <button className="brand" onClick={() => setScreen('command')} aria-label="Revenue Leak Recovery home"><span className="brand-mark">H</span><span><b>Revenue Leak Recovery</b><small>Operator workspace</small></span></button>
      <nav aria-label="Product screens">
        <button className={screen === 'command' ? 'active' : ''} onClick={() => setScreen('command')}>Command center</button>
        <button className={screen === 'queue' ? 'active' : ''} onClick={() => setScreen('queue')}>Leak queue <span className="nav-count">{cases.length}</span></button>
      </nav>
      <button className={`kill-switch ${killSwitch ? 'engaged' : ''}`} onClick={toggleKillSwitch} disabled={working}><span>Kill switch</span><b>{killSwitch ? 'ACTIVE' : 'OFF'}</b></button>
    </header>
    <main>
      {error && <div className="error" role="alert"><b>Action stopped</b><span>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}
      {loading ? <div className="loading"><span /><p>Loading deterministic fixture…</p></div> : <>
        {screen === 'command' && <CommandCenter cases={cases} connectors={connectors} exposure={exposure} verified={verified} openQueue={() => setScreen('queue')} openCase={openCase} killSwitch={killSwitch} />}
        {screen === 'queue' && <Queue cases={cases} openCase={openCase} />}
        {screen === 'detail' && selected && <Detail item={selected} escalation={escalation} working={working} onBack={() => setScreen('queue')} onReview={() => setScreen('approval')} onEscalate={simulateEscalation} />}
        {screen === 'approval' && selected && <Approval item={selected} approved={approved} working={working} onBack={() => setScreen('detail')} onApprove={approve} onExecute={execute} />}
        {screen === 'receipt' && selected && receipt && summary && <ReceiptView item={selected} receipt={receipt} summary={summary} outcome={outcome} working={working} onAdvance={advanceOutcome} onQueue={() => { window.history.replaceState(null, '', '#queue'); setScreen('queue'); void load() }} />}
      </>}
    </main>
    <footer><span>RAPID-01 · tenant-demo-001 · FIXTURE</span><span>External reads 0 · writes 0 · sends 0 · spend $0</span></footer>
  </div>
}

function CommandCenter({ cases, connectors, exposure, verified, openQueue, openCase, killSwitch }: { cases: Case[]; connectors: Connector[]; exposure: number[]; verified: number; openQueue: () => void; openCase: (item: Case) => void; killSwitch: boolean }) {
  const primary = cases[0]
  return <div className="page command-page">
    <section className="hero">
      <div><div className="eyebrow">Revenue workflow integrity</div><h1>3 leaks detected</h1><p>Deterministic checks found silent failures between form capture, CRM routing, and sales follow-up.</p></div>
      <button className="primary" onClick={openQueue}>Review leak queue <span>→</span></button>
    </section>
    <section className="metric-grid">
      <Metric label="Estimated exposure" value={`${shortMoney(exposure[0])}–${shortMoney(exposure[1])}`} note="Potential importance · not booked value" tone="amber" />
      <Metric label="Action boundary" value="1 executable repair" note="Exact approval required" tone="blue" />
      <Metric label="Escalations" value="2 escalation-only" note="No unsafe outward action" tone="slate" />
      <Metric label="Verified recovery" value={String(verified)} note="Independent post-state receipts" tone="green" />
    </section>
    <div className="content-grid">
      <section className="panel priority-panel"><div className="section-heading"><div><span className="eyebrow">Priority defect</span><h2>Repairable now</h2></div><span className="risk-badge">CRITICAL</span></div>
        {primary && <><div className="case-hero"><span className="case-id">RL-001</span><h3>{primary.title}</h3><p>{primary.summary}</p></div><div className="repair-preview"><span>HubSpot owner</span><div><code>null</code><b>→</b><code className="after">AE-West</code></div></div><div className="panel-meta"><span>Exposure <b>{money(primary.exposure_min)}–{money(primary.exposure_max)}</b></span><span>Evidence <b>3 source facts</b></span></div><button className="secondary wide" onClick={() => openCase(primary)}>Inspect evidence and repair →</button></>}
      </section>
      <section className="panel connector-panel"><div className="section-heading"><div><span className="eyebrow">Fixture systems</span><h2>Connector health</h2></div><span className="status-dot">{killSwitch ? 'Effects paused' : 'All healthy'}</span></div><div className="connectors">{connectors.map((connector, index) => <div className="connector" key={connector.name}><span className={`connector-icon c${index}`}>{connector.name[0]}</span><div><b>{connector.name}</b><small>SIMULATOR / HEALTHY</small></div><span className="healthy">●</span></div>)}</div></section>
    </div>
  </div>
}
function Metric({ label, value, note, tone }: { label: string; value: string; note: string; tone: string }) { return <article className={`metric ${tone}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></article> }

function Queue({ cases, openCase }: { cases: Case[]; openCase: (item: Case) => void }) { return <div className="page"><div className="page-heading"><div><span className="eyebrow">Deterministic triage</span><h1>Leak queue</h1><p>Three fixture defects, ordered by actionability and exposure.</p></div><div className="legend"><span><i className="dot executable" /> Executable</span><span><i className="dot escalation" /> Escalation-only</span></div></div><section className="queue">{cases.map((item, index) => <article className={`queue-row ${index === 0 ? 'primary-row' : ''}`} key={item.id}><div className="queue-index"><b>{item.id}</b><span>{item.priority}</span></div><div className="queue-main"><h2>{item.title}</h2><p>{item.reason_code.replaceAll('_', ' ')} · {item.subject_id}</p></div><div className="queue-data"><span>Estimated exposure</span><b>{money(item.exposure_min)}–{money(item.exposure_max)}</b></div><div className="queue-data"><span>Evidence</span><b>{item.evidence_ids.length || 2} source facts</b></div><div className={`action-class ${item.action_class === 'EXECUTABLE_REPAIR' ? 'executable' : 'escalation'}`}>{item.action_class === 'EXECUTABLE_REPAIR' ? 'Repair available' : 'Escalation only'}</div><button className="row-action" aria-label={`Open ${item.id}`} onClick={() => openCase(item)}>→</button></article>)}</section></div> }

function Detail({ item, escalation, working, onBack, onReview, onEscalate }: { item: Case; escalation: string; working: boolean; onBack: () => void; onReview: () => void; onEscalate: () => void }) { return <div className="page detail-page"><button className="back" onClick={onBack}>← Back to leak queue</button><div className="detail-header"><div><span className="case-id">{item.id} · {item.priority}</span><h1>{item.title}</h1><p>{item.summary}</p></div><div className="exposure-box"><span>Estimated exposure</span><b>{money(item.exposure_min)}–{money(item.exposure_max)}</b><small>Estimate, not attributed revenue</small></div></div><div className="detail-grid"><section className="panel timeline"><div className="section-heading"><div><span className="eyebrow">Screen 3</span><h2>Evidence & rule</h2></div><span className="source-pill">{item.evidence.length} source facts</span></div><h3 className="known-heading">Known from source evidence</h3>{item.evidence.length ? item.evidence.map((evidence, index) => <div className="evidence" key={evidence.id}><div className="timeline-line"><span>{index + 1}</span></div><div><div className="evidence-top"><b>{evidence.source_system}</b><time>{evidence.observed_at.slice(11, 16)} UTC</time></div><p>{evidence.source_object_type} · {evidence.source_object_id}</p><div className="predicate"><span>{evidence.predicate}</span><code>{valueText(evidence.value)}</code></div><small>{evidence.content_hash}</small></div></div>) : <div className="empty-evidence">Evidence is summarized in the deterministic case packet.</div>}</section><aside><section className="panel rule-panel"><span className="eyebrow">Deterministic rule</span><h2>{item.reason_code.replaceAll('_', ' ')}</h2><p>{item.proposal.reason}</p><div className="rule-code">IF qualified lead<br/>AND workflow state is inconsistent<br/>THEN {item.action_class === 'EXECUTABLE_REPAIR' ? 'propose exact owner repair' : 'escalate internally'}</div></section>{item.counterevidence.length > 0 && <section className="panel counter"><span className="eyebrow">Counterevidence / unknown</span>{item.counterevidence.map(note => <p key={note}>⚠ {note}</p>)}</section>}<section className="boundary"><b>Action boundary</b><p>{item.boundary}</p></section>{item.action_class === 'EXECUTABLE_REPAIR' && <button className="primary wide" onClick={onReview}>Review exact repair →</button>}{item.action_class === 'ESCALATION_ONLY' && (escalation ? <section className="approved-state"><div><b>✓ {escalation.split('.')[0]}</b><span>{escalation.split('.').slice(1).join('.').trim()}</span></div></section> : <button className="secondary wide" onClick={onEscalate} disabled={working}>{working ? 'Simulating internal action…' : item.id === 'RL-003' ? 'Simulate internal escalation' : 'Simulate investigation task'}</button>)}</aside></div></div> }

function Approval({ item, approved, working, onBack, onApprove, onExecute }: { item: Case; approved: boolean; working: boolean; onBack: () => void; onApprove: () => void; onExecute: () => void }) {
  const proposal = item.proposal
  const changeKeys = Array.from(new Set([...Object.keys(proposal.before), ...Object.keys(proposal.after)]))
  const target = Object.entries(proposal.target).map(([key, value]) => `${fieldLabel(key)}: ${valueText(value)}`).join(' · ')
  const ttlMinutes = proposal.approval_ttl_seconds / 60
  return <div className="page approval-page"><button className="back" onClick={onBack}>← Back to evidence</button><div className="approval-layout"><section><span className="eyebrow">Screen 4 · Exact repair approval</span><h1>Approve the change,<br/>not a conversation.</h1><p className="lead">This server-issued fixture grant binds the exact tenant, operation, target, payload hash, fixture principal, and expiry below.</p><div className="checks"><span>✓ Fixture mode locked</span><span>✓ Tenant scope: {proposal.tenant_id}</span><span>✓ Operation: {fieldLabel(proposal.operation)}</span><span>✓ {proposal.reversible ? 'Reversible change' : 'Non-reversible change'}</span></div></section><section className="approval-card"><div className="approval-card-head"><span>PROPOSED CHANGE</span><b>{proposal.connector}</b></div><div className="diff-center">{changeKeys.map(changeKey => { const beforeValue = valueText(proposal.before[changeKey]); const afterValue = valueText(proposal.after[changeKey]); return <div className="diff-row" key={changeKey}><small>{fieldLabel(changeKey)}</small><div><code>{beforeValue}</code><span>→</span><code>{afterValue}</code></div><p>{changeKey}: {beforeValue} → {afterValue}</p></div> })}</div><dl><div><dt>Tenant</dt><dd>{proposal.tenant_id}</dd></div><div><dt>Operation</dt><dd>{fieldLabel(proposal.operation)}</dd></div><div><dt>Target</dt><dd>{target}</dd></div><div><dt>Reason</dt><dd>{proposal.reason}</dd></div><div><dt>Proposal hash</dt><dd><code>{proposal.proposal_hash}</code></dd></div><div><dt>Idempotency key</dt><dd><code>{proposal.idempotency_key}</code></dd></div><div><dt>Reversible</dt><dd>{proposal.reversible ? 'Yes' : 'No'}</dd></div><div><dt>Approval TTL</dt><dd>{ttlMinutes} fixture minutes · hash-bound</dd></div></dl>{approved ? <div className="approved-state"><div><b>✓ Approval active</b><span>Server fixture principal · exact proposal · expires in {ttlMinutes}m</span></div><button className="execute" onClick={onExecute} disabled={working}>{working ? 'Verifying…' : 'Execute repair'}</button></div> : <button className="primary wide approval-button" onClick={onApprove} disabled={working}>{working ? 'Binding approval…' : 'Approve exact repair'}</button>}<p className="separation">Approval and execution are separate controls.</p></section></div></div>
}

function ReceiptView({ item, receipt, summary, outcome, working, onAdvance, onQueue }: { item: Case; receipt: Receipt; summary: Summary; outcome: Outcome | null; working: boolean; onAdvance: () => void; onQueue: () => void }) { return <div className="page receipt-page"><div className="receipt-success"><span className="success-mark">✓</span><div><span className="eyebrow">Screen 5 · Verified receipt</span><h1>Workflow repair verified.</h1><p>HubSpot SIMULATOR independently read the requested post-state.</p></div><button className="secondary" onClick={onQueue}>Return to queue</button></div><div className="receipt-grid"><section className="panel audit-receipt"><div className="section-heading"><div><span className="eyebrow">Immutable fixture evidence</span><h2>Execution receipt</h2></div><span className="verified-badge">VERIFIED</span></div><div className="state-flow"><div><span>Pre-state</span><code>{stateText(receipt.pre_state)}</code></div><b>→</b><div><span>Requested</span><code>{stateText(receipt.requested_change)}</code></div><b>→</b><div className="verified-state"><span>Verified post-state</span><code>{stateText(receipt.post_state)}</code></div></div><dl className="receipt-data"><div><dt>Provider request ID</dt><dd>{receipt.provider_request_id}</dd></div><div><dt>Proposal hash</dt><dd><code>{receipt.proposal_hash}</code></dd></div><div><dt>Receipt hash</dt><dd><code>{receipt.receipt_hash}</code></dd></div><div><dt>Idempotency</dt><dd>{item.proposal.idempotency_key}</dd></div></dl><div className="timeline-strip"><span className="done">Proposed</span><span className="done">Approved</span><span className="done">Executed once</span><span className="done">Independently verified</span><span className={outcome ? 'done' : ''}>Outcome observed</span></div></section><aside className="panel value-card"><span className="eyebrow">Honest value summary</span><h2>What is known now</h2><div className="value-line"><span>Estimated exposure<small>Potential importance</small></span><b>{money(summary.exposure_min)}–{money(summary.exposure_max)}</b></div><div className="value-line"><span>Verified workflow recovery<small>Independent post-state</small></span><b className="yes">Yes ✓</b></div><div className="value-line"><span>Meeting held observation<small>Google Calendar SIMULATOR</small></span><b>{outcome || summary.pipeline_observed ? 'Observed ✓' : 'Not observed'}</b></div><div className="value-line revenue"><span>Attributed revenue<small>Causal claim / booked value</small></span><b>Pending — not claimed</b></div>{!outcome && <button className="secondary wide" onClick={onAdvance} disabled={working}>{working ? 'Advancing fixture…' : 'Advance 7 days → meeting held'}</button>}<p className="truth-note">A repair receipt proves workflow state. It does not prove revenue attribution.</p></aside></div></div> }
