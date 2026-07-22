import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { useFixture } from '../FixtureContext'
import { formatDate, percent, titleCase } from '../format'
import { useResource } from '../hooks'
import type { DecisionResponse, DemandBet, SourceManifest } from '../types'
import { DecisionDialog } from '../components/DecisionDialog'
import { EvidenceDrawer } from '../components/EvidenceDrawer'
import { ReasonCodes } from '../components/ReasonCodes'
import { ReceiptCard } from '../components/ReceiptTimeline'
import { ScoreBreakdown } from '../components/ScoreBreakdown'
import { EmptyState, ErrorState, LoadingState, StatusBanner } from '../components/States'

type Data = { bet: DemandBet; sources: SourceManifest[] }
export function BetDetail() {
  const { betId = '' } = useParams()
  const fixture = useFixture()
  const resource = useResource<Data>(async () => { const [bet, sources] = await Promise.all([api.bet(betId), api.sources()]); return { bet, sources } }, Boolean(fixture.run && betId), [fixture.run?.run_id, betId])
  const [evidence, setEvidence] = useState<string | null>(null)
  const [decisionKind, setDecisionKind] = useState<'approve' | 'reject' | 'hold' | null>(null)
  const [result, setResult] = useState<DecisionResponse | null>(null)
  if (fixture.loading || resource.loading) return <Page><LoadingState label="Loading bet detail" /></Page>
  if (fixture.error) return <Page><ErrorState error={fixture.error} retry={fixture.retry} /></Page>
  if (resource.error) return <Page><ErrorState error={resource.error} retry={resource.retry} /></Page>
  const bet = resource.data?.bet
  if (!bet) return <Page><EmptyState /></Page>
  const counterReasons = bet.reason_codes.filter(code => ['CONFLICTING_EVIDENCE', 'SOURCE_OUTAGE_PARTIAL', 'SATURATION_UNRESOLVED', 'STALE_EVIDENCE', 'TERMS_RESTRICTED', 'MANIPULATION_RISK_HIGH', 'HUMAN_REJECTED'].includes(code))
  const blocked = bet.state === 'quarantined' || bet.reason_codes.includes('TERMS_RESTRICTED')
  return <Page>
    <div className="breadcrumbs"><Link to="/radar">Radar</Link><span>/</span><span>{bet.fixture_id}</span></div>
    <div className="page-heading bet-heading"><div><div className="heading-meta"><span className={`status-pill ${result?.decision.new_state ?? bet.state}`}>{titleCase(result?.decision.new_state ?? bet.state)}</span><span className="fixture-stamp">{bet.fixture_id} · FIXTURE</span></div><h1>{bet.problem}</h1><p>For <strong>{bet.persona}</strong> · {bet.topic_id}</p></div><div className="score-hero"><span>Bet strength</span><strong>{percent(bet.bet_strength)}</strong></div></div>
    {bet.freshness < 40 && <StatusBanner kind="stale"><strong>Stale or expired.</strong> Evidence freshness is {percent(bet.freshness)}; the displayed score remains immutable backend output.</StatusBanner>}
    {blocked && <StatusBanner kind="blocked"><strong>Policy blocked.</strong> {bet.reason_codes.find(code => code.includes('TERMS') || code.includes('MANIPULATION'))}. No retry is offered for denied evidence.</StatusBanner>}
    {bet.reason_codes.includes('SOURCE_OUTAGE_PARTIAL') && <StatusBanner kind="partial"><strong>Partial source coverage.</strong> Missing intervals remain unknown and this bet cannot be safely treated as complete.</StatusBanner>}
    <ScoreBreakdown scores={[{ label: 'Trend strength', value: bet.trend_strength, help: 'Sherlock backend component.' }, { label: 'Opportunity strength', value: bet.opportunity_strength, help: 'Moriarty backend component.' }, { label: 'Bet strength', value: bet.bet_strength, help: 'Canonical overlap strength returned by API.' }, { label: 'Evidence confidence', value: bet.evidence_confidence, ratio: true, help: 'Uncalibrated evidence confidence—not probability.' }, { label: 'Manipulation risk', value: bet.manipulation_risk, ratio: true, help: 'Kept separate from semantic strength.' }, { label: 'Freshness', value: bet.freshness, help: 'Backend freshness value.' }]} />
    <div className="dashboard-grid"><section className="panel"><span className="eyebrow">Claim & experiment</span><h2>{bet.problem}</h2><p><strong>Buyer:</strong> {bet.persona}</p><h3>Recommended reversible experiment</h3><p>{bet.recommended_experiment}</p></section><section className="panel"><span className="eyebrow">Version & expiry</span><h2>Reproducibility</h2><dl className="detail-list"><div><dt>Created</dt><dd>{formatDate(bet.created_at)}</dd></div><div><dt>Expires</dt><dd>{formatDate(bet.expires_at)}</dd></div><div><dt>Score</dt><dd><code>{bet.score_version}</code></dd></div><div><dt>Threshold</dt><dd><code>{bet.threshold_version}</code></dd></div><div><dt>Entity hash</dt><dd><code>{bet.entity_hash}</code></dd></div></dl></section></div>
    <div className="dashboard-grid"><section className="panel"><h2>Reason codes</h2><ReasonCodes codes={bet.reason_codes.filter(code => !counterReasons.includes(code))} /></section><section className="panel counter-panel"><h2>Counterevidence & caution codes</h2><ReasonCodes codes={counterReasons} counter /></section></div>
    <section className="panel"><header className="panel-header"><div><span className="eyebrow">Traceability</span><h2>Evidence</h2></div><span>{bet.evidence_ids.length} evidence · {bet.counterevidence_ids.length} counter</span></header><div className="evidence-grid">{bet.evidence_ids.map(id => <button key={id} onClick={() => setEvidence(id)} aria-label={`Open evidence ${id}`}>{id}<small>Open evidence drawer</small></button>)}</div><h3>Counterevidence</h3>{bet.counterevidence_ids.length ? <div className="evidence-grid counter">{bet.counterevidence_ids.map(id => <button key={id} onClick={() => setEvidence(id)} aria-label={`Open counterevidence ${id}`}>{id}</button>)}</div> : <p className="muted">No linked counterevidence IDs.</p>}</section>
    <section className="panel"><h2>Assumptions</h2>{bet.assumptions.length ? <ul>{bet.assumptions.map(item => <li key={item}>{item}</li>)}</ul> : <p className="muted">No assumptions returned.</p>}</section>
    {!result && <section className="decision-bar" aria-label="Human decision actions"><div><strong>Human approval boundary</strong><span>Rationale required · no external action authorized</span></div><div><button className="button success" onClick={() => setDecisionKind('approve')} disabled={blocked}>Approve</button><button className="button danger" onClick={() => setDecisionKind('reject')}>Reject</button><button className="button secondary" onClick={() => setDecisionKind('hold')}>Hold</button></div></section>}
    {result && <section className="decision-result"><div className="notice info"><strong>Decision recorded:</strong> {titleCase(result.decision.prior_state)} → {titleCase(result.decision.new_state)}. Replaying the same idempotency key returns this receipt.</div><ReceiptCard receipt={result.receipt} /></section>}
    {evidence && <EvidenceDrawer evidenceId={evidence} counterevidenceIds={bet.counterevidence_ids} sources={resource.data?.sources ?? []} onClose={() => setEvidence(null)} />}
    {decisionKind && <DecisionDialog bet={bet} kind={decisionKind} onClose={() => setDecisionKind(null)} onComplete={value => { setResult(value); setDecisionKind(null) }} />}
  </Page>
}
function Page({ children }: { children: React.ReactNode }) { return <div className="page">{children}</div> }
