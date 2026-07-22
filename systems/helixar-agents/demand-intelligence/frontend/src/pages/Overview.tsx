import { Link } from 'react-router-dom'
import { api } from '../api'
import { useFixture } from '../FixtureContext'
import { formatDate, percent, titleCase } from '../format'
import { useResource } from '../hooks'
import type { DemandBet, PainCluster, Receipt, Signal, SourceManifest } from '../types'
import { AuditTimeline } from '../components/ReceiptTimeline'
import { EmptyState, ErrorState, LoadingState, StatusBanner } from '../components/States'

type OverviewData = { bets: DemandBet[]; signals: Signal[]; pain: PainCluster[]; receipts: Receipt[]; sources: SourceManifest[] }
export function Overview() {
  const fixture = useFixture()
  const resource = useResource<OverviewData>(async () => {
    const [bets, signals, pain, receipts, sources] = await Promise.all([api.bets(), api.signals(), api.painClusters(), api.receipts(), api.sources()])
    return { bets, signals, pain, receipts, sources }
  }, Boolean(fixture.run), [fixture.run?.run_id])
  if (fixture.loading || resource.loading) return <Page><LoadingState label="Loading overview" /></Page>
  if (fixture.error) return <Page><ErrorState error={fixture.error} retry={fixture.retry} /></Page>
  if (resource.error) return <Page><ErrorState error={resource.error} retry={resource.retry} /></Page>
  const data = resource.data
  if (!data || !fixture.run) return <Page><EmptyState /></Page>
  const counts = data.bets.reduce<Record<string, number>>((result, bet) => ({ ...result, [bet.state]: (result[bet.state] ?? 0) + 1 }), {})
  const fresh = data.bets.filter(bet => bet.freshness >= 70).length
  const warningBets = data.bets.filter(bet => bet.reason_codes.some(code => ['SOURCE_OUTAGE_PARTIAL', 'STALE_EVIDENCE', 'TERMS_RESTRICTED', 'MANIPULATION_RISK_HIGH'].includes(code)))
  return <Page>
    <div className="page-heading"><div><span className="eyebrow">Operator overview</span><h1>Demand intelligence control room</h1><p>Deterministic fixture acceptance surface—not a claim of predictive accuracy.</p></div><Link className="button primary" to="/radar">Review ranked queue</Link></div>
    {fixture.run.state === 'partial' && <StatusBanner kind="partial"><strong>Partial fixture run.</strong> Missing source bins remain unknown. Inspect SOURCE_OUTAGE_PARTIAL on affected records.</StatusBanner>}
    <section className="kpi-grid" aria-label="Queue summary">
      <Kpi label="Candidates" value={counts.candidate ?? 0} note="Machine gate only" />
      <Kpi label="Hold" value={(counts.hold ?? 0) + (counts.held ?? 0)} note="Needs operator evidence" />
      <Kpi label="Watch" value={counts.watch ?? 0} note="Below one or more gates" />
      <Kpi label="Fresh coverage" value={`${fresh}/${data.bets.length}`} note="Backend freshness ≥ 70" />
    </section>
    <div className="dashboard-grid">
      <section className="panel"><header className="panel-header"><div><span className="eyebrow">Latest fixture replay</span><h2>{fixture.run.run_id}</h2></div><span className={`status-pill ${fixture.run.state}`}>{fixture.run.state}</span></header>
        <dl className="detail-list"><div><dt>Results</dt><dd>{fixture.run.result_count}</dd></div><div><dt>Started</dt><dd>{formatDate(fixture.run.created_at)}</dd></div><div><dt>Output hash</dt><dd><code data-testid="overview-output-hash">{fixture.run.output_hash}</code></dd></div><div><dt>External I/O</dt><dd>{fixture.run.external_read_count} reads · {fixture.run.external_write_count} writes</dd></div></dl>
        <Link to={`/runs/${encodeURIComponent(fixture.run.run_id)}`}>Inspect run, metrics & receipts →</Link>
      </section>
      <section className="panel"><header className="panel-header"><div><span className="eyebrow">Coverage</span><h2>Source governance</h2></div><strong>{data.sources.filter(source => source.enabled).length}/{data.sources.length}</strong></header>
        <ul className="coverage-list">{(['allow', 'gated', 'deny'] as const).map(kind => <li key={kind}><span>{titleCase(kind)}</span><strong>{data.sources.filter(source => source.allowed_use === kind).length}</strong></li>)}</ul><Link to="/sources">Inspect manifests →</Link>
      </section>
    </div>
    <section className="panel"><header className="panel-header"><div><span className="eyebrow">Safety and freshness</span><h2>Attention required</h2></div><span>{warningBets.length} records</span></header>
      {warningBets.length ? <div className="warning-list">{warningBets.slice(0, 6).map(bet => <Link key={bet.bet_id} to={`/bets/${encodeURIComponent(bet.bet_id)}`}><span className={`status-pill ${bet.state}`}>{bet.state}</span><strong>{bet.fixture_id}</strong><span>{bet.reason_codes.find(code => code.includes('OUTAGE') || code.includes('STALE') || code.includes('TERMS') || code.includes('MANIPULATION'))}</span><small>{percent(bet.freshness)} fresh</small></Link>)}</div> : <EmptyState />}
    </section>
    <section className="panel"><header className="panel-header"><div><span className="eyebrow">Append-only audit</span><h2>Receipt timeline</h2></div><span>{data.receipts.length} receipts</span></header>{data.receipts.length ? <AuditTimeline receipts={data.receipts.slice(0, 8)} /> : <EmptyState />}</section>
  </Page>
}
function Kpi({ label, value, note }: { label: string; value: number | string; note: string }) { return <article className="kpi"><span>{label}</span><strong>{value}</strong><small>{note}</small></article> }
function Page({ children }: { children: React.ReactNode }) { return <div className="page">{children}</div> }
