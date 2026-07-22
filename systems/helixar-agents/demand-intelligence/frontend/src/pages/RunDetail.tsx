import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { useFixture } from '../FixtureContext'
import { formatDate, titleCase } from '../format'
import { useResource } from '../hooks'
import type { MetricEvent, Receipt, RunRecord } from '../types'
import { AuditTimeline } from '../components/ReceiptTimeline'
import { EmptyState, ErrorState, LoadingState, StatusBanner } from '../components/States'

type Data = { run: RunRecord; receipts: Receipt[]; metrics: MetricEvent[] }

export function RunDetail() {
  const { runId = '' } = useParams()
  const fixture = useFixture()
  const resource = useResource<Data>(async () => {
    const [run, receipts, metrics] = await Promise.all([api.run(runId), api.receipts(), api.metrics()])
    return { run, receipts: receipts.filter(item => item.run_id === runId), metrics: metrics.filter(item => item.run_id === runId) }
  }, Boolean(fixture.run && runId), [fixture.run?.run_id, runId])

  if (fixture.loading || resource.loading) return <Page><LoadingState label="Loading run detail" /></Page>
  if (fixture.error) return <Page><ErrorState error={fixture.error} retry={fixture.retry} /></Page>
  if (resource.error) return <Page><ErrorState error={resource.error} retry={resource.retry} /></Page>
  const data = resource.data
  if (!data) return <Page><EmptyState /></Page>

  return <Page>
    <div className="breadcrumbs"><Link to="/">Overview</Link><span>/</span><span>{data.run.run_id}</span></div>
    <div className="page-heading"><div><span className="eyebrow">Deterministic fixture execution</span><h1>Run detail</h1><p>{data.run.run_id}</p></div><span className={`status-pill ${data.run.state}`}>{titleCase(data.run.state)}</span></div>
    {data.run.state === 'partial' && <StatusBanner kind="partial"><strong>Partial fixture run.</strong> Missing source intervals remain unknown, not zero.</StatusBanner>}
    {fixture.replayUnchanged === true && <StatusBanner kind="info"><strong>Replay verified.</strong> Run, input, and output hashes were unchanged.</StatusBanner>}
    {fixture.replayUnchanged === false && <StatusBanner kind="blocked"><strong>Replay mismatch.</strong> Inspect the returned hashes before relying on this run.</StatusBanner>}
    <div className="dashboard-grid"><section className="panel"><header className="panel-header"><div><span className="eyebrow">Run record</span><h2>{data.run.fixture_pack}</h2></div><button className="button primary" disabled={fixture.replaying || fixture.run?.run_id !== data.run.run_id} onClick={() => void fixture.replay()}>{fixture.replaying ? 'Replaying…' : 'Replay idempotently'}</button></header>
      <dl className="detail-list"><div><dt>Created</dt><dd>{formatDate(data.run.created_at)}</dd></div><div><dt>Results</dt><dd>{data.run.result_count}</dd></div><div><dt>Idempotency key</dt><dd><code>{data.run.idempotency_key}</code></dd></div><div><dt>External I/O</dt><dd>{data.run.external_read_count} reads · {data.run.external_write_count} writes</dd></div></dl>
    </section><section className="panel"><span className="eyebrow">Reproducibility</span><h2>Canonical hashes</h2><dl className="detail-list"><div><dt>Input hash</dt><dd><code data-testid="run-input-hash">{data.run.input_hash}</code></dd></div><div><dt>Output hash</dt><dd><code data-testid="run-output-hash">{data.run.output_hash}</code></dd></div></dl></section></div>
    <section className="panel"><header className="panel-header"><div><span className="eyebrow">Acceptance telemetry</span><h2>Metrics</h2></div><span>{data.metrics.length} events</span></header>
      {!data.metrics.length ? <EmptyState /> : <div className="metric-grid">{data.metrics.map(metric => <article key={metric.metric_event_id}><span>{titleCase(metric.metric_name)}</span><strong>{metric.value} <small>{metric.unit}</small></strong><p>{metric.window} · {metric.scope}</p><code>{metric.formula_version}</code></article>)}</div>}
    </section>
    <section className="panel"><header className="panel-header"><div><span className="eyebrow">Append-only audit</span><h2>Metrics & receipts timeline</h2></div><span>{data.receipts.length} receipts</span></header>
      {data.receipts.length || data.metrics.length ? <AuditTimeline receipts={data.receipts} metrics={data.metrics} /> : <EmptyState />}
    </section>
  </Page>
}

function Page({ children }: { children: React.ReactNode }) { return <div className="page">{children}</div> }
