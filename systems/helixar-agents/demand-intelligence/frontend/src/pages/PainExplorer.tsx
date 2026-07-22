import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { useFixture } from '../FixtureContext'
import { freshnessLabel, percent } from '../format'
import { useResource } from '../hooks'
import type { PainCluster, SourceManifest } from '../types'
import { EvidenceDrawer } from '../components/EvidenceDrawer'
import { ReasonCodes } from '../components/ReasonCodes'
import { ScoreBreakdown } from '../components/ScoreBreakdown'
import { EmptyState, ErrorState, LoadingState, StatusBanner } from '../components/States'

type Data = { clusters: PainCluster[]; sources: SourceManifest[] }
export function PainExplorer() {
  const { clusterId } = useParams()
  const fixture = useFixture()
  const resource = useResource<Data>(async () => { const [clusters, sources] = await Promise.all([api.painClusters(), api.sources()]); return { clusters, sources } }, Boolean(fixture.run), [fixture.run?.run_id])
  const [query, setQuery] = useState('')
  const [freshness, setFreshness] = useState('all')
  const [persona, setPersona] = useState('all')
  const [evidence, setEvidence] = useState<string | null>(null)
  const selected = resource.data?.clusters.find(item => item.cluster_id === clusterId)
  const filtered = useMemo(() => (resource.data?.clusters ?? []).filter(item => `${item.problem} ${item.persona} ${item.topic_id}`.toLowerCase().includes(query.toLowerCase()) && (persona === 'all' || item.persona === persona) && (freshness === 'all' || (freshness === 'fresh' ? item.freshness >= 70 : item.freshness < 40))), [resource.data, query, freshness, persona])
  if (fixture.loading || resource.loading) return <Page><LoadingState label="Loading pain explorer" /></Page>
  if (fixture.error) return <Page><ErrorState error={fixture.error} retry={fixture.retry} /></Page>
  if (resource.error) return <Page><ErrorState error={resource.error} retry={resource.retry} /></Page>
  if (clusterId && !selected) return <Page><EmptyState /></Page>
  if (selected) return <Page>
    <div className="breadcrumbs"><Link to="/pain">Pain explorer</Link><span>/</span><span>{selected.cluster_id}</span></div>
    <div className="page-heading"><div><span className="eyebrow">Moriarty pain cluster</span><h1>{selected.problem}</h1><p>{selected.persona} · {selected.topic_id}</p></div><div className="score-hero"><span>Pain score</span><strong>{percent(selected.pain_score)}</strong></div></div>
    {selected.freshness < 40 && <StatusBanner kind="stale"><strong>Stale evidence.</strong> This cluster is outside the freshness gate. Do not treat missing recent evidence as zero pain.</StatusBanner>}
    <ScoreBreakdown scores={[{ label: 'Pain', value: selected.pain_score, help: 'Unique reporter severity and corroboration.' }, { label: 'Spend intent', value: selected.spend_intent, help: 'Visible spend evidence tiers.' }, { label: 'Headroom', value: selected.headroom, help: 'Observed mismatch and workarounds.' }, { label: 'Saturation', value: selected.saturation, help: 'Independent backend measure; not inverted into headroom.' }, { label: 'Freshness', value: selected.freshness, help: 'Backend recency component.' }]} />
    <div className="dashboard-grid"><section className="panel"><span className="eyebrow">Unique entities</span><h2>{selected.unique_actor_count} reporters</h2><div className="distribution"><div><span>Workaround observed</span><strong>{percent(selected.workaround_rate, true)}</strong></div><progress max="1" value={selected.workaround_rate} /><div><span>Blocker severity</span><strong>{percent(selected.blocker_rate, true)}</strong></div><progress max="1" value={selected.blocker_rate} /></div></section><section className="panel"><span className="eyebrow">Solution map</span><h2>Saturation / headroom</h2><p>Both backend dimensions remain separate. Dense supply can coexist with segment headroom.</p><dl className="detail-list"><div><dt>Saturation</dt><dd>{percent(selected.saturation)}</dd></div><div><dt>Headroom</dt><dd>{percent(selected.headroom)}</dd></div></dl></section></div>
    <section className="panel"><h2>Evidence</h2><div className="evidence-grid">{selected.evidence_ids.map(id => <button key={id} onClick={() => setEvidence(id)}>{id}<small>Open provenance</small></button>)}</div><h3>Counterevidence</h3>{selected.counterevidence_ids.length ? <div className="evidence-grid counter">{selected.counterevidence_ids.map(id => <button key={id} onClick={() => setEvidence(id)}>{id}</button>)}</div> : <p className="muted">No counterevidence IDs returned.</p>}</section>
    <section className="panel"><h2>Reason codes</h2><ReasonCodes codes={selected.reason_codes} /></section>
    {evidence && <EvidenceDrawer evidenceId={evidence} counterevidenceIds={selected.counterevidence_ids} sources={resource.data?.sources ?? []} onClose={() => setEvidence(null)} />}
  </Page>
  const records = resource.data?.clusters ?? []
  return <Page><div className="page-heading"><div><span className="eyebrow">Moriarty queue</span><h1>Pain explorer</h1><p>Repeated problems, unique reporters, workarounds, spend evidence, and solution gaps.</p></div><span className="result-count">{filtered.length} clusters</span></div>
    <section className="filters" aria-label="Pain filters"><label className="search-field">Search <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Problem, persona, topic…" /></label><label>Persona <select value={persona} onChange={e => setPersona(e.target.value)}><option value="all">All personas</option>{[...new Set(records.map(item => item.persona))].map(value => <option key={value}>{value}</option>)}</select></label><label>Freshness <select value={freshness} onChange={e => setFreshness(e.target.value)}><option value="all">All freshness</option><option value="fresh">Fresh</option><option value="stale">Stale / blocked</option></select></label></section>
    {!records.length ? <EmptyState /> : !filtered.length ? <EmptyState filtered /> : <div className="cluster-grid">{filtered.map(item => <Link className="cluster-card" to={`/pain/${encodeURIComponent(item.cluster_id)}`} key={item.cluster_id}><div><span className={`freshness ${freshnessLabel(item.freshness).toLowerCase()}`}>{freshnessLabel(item.freshness)}</span><small>{item.topic_id}</small></div><h2>{item.problem}</h2><p>{item.persona}</p><div className="mini-metrics"><span><strong>{percent(item.pain_score)}</strong>Pain</span><span><strong>{item.unique_actor_count}</strong>Actors</span><span><strong>{percent(item.workaround_rate, true)}</strong>Workaround</span></div></Link>)}</div>}
  </Page>
}
function Page({ children }: { children: React.ReactNode }) { return <div className="page">{children}</div> }
