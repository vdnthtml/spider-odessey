import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { useFixture } from '../FixtureContext'
import { percent } from '../format'
import { useResource } from '../hooks'
import type { Signal } from '../types'
import { EmptyState, ErrorState, LoadingState, StatusBanner } from '../components/States'
import { ReasonCodes } from '../components/ReasonCodes'

export function SignalTopic() {
  const { topicId = '' } = useParams()
  const fixture = useFixture()
  const [horizon, setHorizon] = useState('30')
  const resource = useResource<Signal>(() => api.signal(topicId), Boolean(fixture.run && topicId), [fixture.run?.run_id, topicId])
  if (fixture.loading || resource.loading) return <Page><LoadingState label="Loading Sherlock topic" /></Page>
  if (fixture.error) return <Page><ErrorState error={fixture.error} retry={fixture.retry} /></Page>
  if (resource.error) return <Page><ErrorState error={resource.error} retry={resource.retry} /></Page>
  const signal = resource.data
  if (!signal) return <Page><EmptyState /></Page>
  const partial = Object.values(signal.native_series_refs).some(series => series.some(value => value === null))
  return <Page>
    <div className="breadcrumbs"><Link to="/radar">Radar</Link><span>/</span><span>Sherlock topic</span></div>
    <div className="page-heading"><div><span className="eyebrow">Sherlock movement assessment</span><h1>{signal.topic_label}</h1><p>{signal.topic_id} · {signal.scope}</p></div><div className="score-hero"><span>Trend strength</span><strong>{signal.trend_strength === null ? 'Unknown' : percent(signal.trend_strength)}</strong></div></div>
    {partial && <StatusBanner kind="partial"><strong>Partial timeline.</strong> Missing bins are unknown—not zero—and may indicate a fixture outage.</StatusBanner>}
    <section className="panel"><header className="panel-header"><div><span className="eyebrow">Source-local observations</span><h2>Movement timeline</h2></div><div className="segmented" aria-label="Timeline horizon">{['7', '30', '90'].map(value => <button key={value} aria-pressed={horizon === value} onClick={() => setHorizon(value)}>{value}d</button>)}</div></header>
      <p className="muted">Fixture bins are displayed exactly as returned by the backend. Horizon controls are review lenses; no score is recomputed.</p>
      <div className="series-list">{Object.entries(signal.native_series_refs).map(([family, values]) => <div className="series" key={family}><strong>{family}</strong><div className="bars" aria-label={`${family}, ${horizon} day timeline`}>{values.map((value, index) => <span key={index} className={value === null ? 'missing' : ''} style={{ '--bar-height': `${value === null ? 8 : Math.max(8, Math.min(100, value * 8))}%` } as React.CSSProperties}><i /><small>{value ?? '?'}</small></span>)}</div></div>)}</div>
      <div className="table-wrap mini"><table><caption>Accessible source-native timeline</caption><thead><tr><th>Family</th>{[1,2,3,4].map(bin => <th key={bin}>Bin {bin}</th>)}</tr></thead><tbody>{Object.entries(signal.native_series_refs).map(([family, values]) => <tr key={family}><th>{family}</th>{values.map((value, index) => <td key={index}>{value ?? 'Unknown'}</td>)}</tr>)}</tbody></table></div>
    </section>
    <div className="dashboard-grid"><section className="panel"><span className="eyebrow">Independent source families</span><h2>{signal.source_family_ids.length} families</h2><ul className="id-list">{signal.source_family_ids.map(id => <li key={id}>{id}</li>)}</ul></section><section className="panel"><span className="eyebrow">Assessment metadata</span><h2>Canonical backend output</h2><dl className="detail-list"><div><dt>Window</dt><dd>{signal.window}</dd></div><div><dt>Assessment</dt><dd>{signal.movement_assessment_id ?? 'Not emitted'}</dd></div><div><dt>Fixture</dt><dd>{signal.fixture_or_live}</dd></div><div><dt>Evidence</dt><dd>{signal.evidence_ids.length} records</dd></div></dl></section></div>
    <section className="panel"><h2>Reason codes & counterevidence</h2><ReasonCodes codes={signal.reason_codes} /><p className="muted">Signal v1 does not expose movement counterevidence IDs; inspect the linked bet for available counterevidence.</p></section>
  </Page>
}
function Page({ children }: { children: React.ReactNode }) { return <div className="page">{children}</div> }
