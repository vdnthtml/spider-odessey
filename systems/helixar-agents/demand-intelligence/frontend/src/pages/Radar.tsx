import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useFixture } from '../FixtureContext'
import { freshnessLabel, percent, titleCase } from '../format'
import { useResource } from '../hooks'
import type { DemandBet, SourceManifest } from '../types'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

type Data = { bets: DemandBet[]; sources: SourceManifest[] }
export function Radar() {
  const fixture = useFixture()
  const resource = useResource<Data>(async () => { const [bets, sources] = await Promise.all([api.bets(), api.sources()]); return { bets, sources } }, Boolean(fixture.run), [fixture.run?.run_id])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [freshness, setFreshness] = useState('all')
  const [source, setSource] = useState('all')
  const [sort, setSort] = useState('rank')
  const filtered = useMemo(() => {
    const records = resource.data?.bets ?? []
    return records.filter(bet => {
      const text = `${bet.fixture_id} ${bet.topic_id} ${bet.problem} ${bet.persona}`.toLowerCase()
      const freshMatch = freshness === 'all' || (freshness === 'fresh' ? bet.freshness >= 70 : freshness === 'aging' ? bet.freshness >= 40 && bet.freshness < 70 : bet.freshness < 40)
      const sourceMatch = source === 'all' || (source === 'multi' ? bet.evidence_ids.length >= 3 : bet.evidence_ids.some(id => id.includes(source)))
      return text.includes(query.toLowerCase()) && (status === 'all' || bet.state === status) && freshMatch && sourceMatch
    }).sort((a, b) => sort === 'freshness' ? b.freshness - a.freshness : sort === 'confidence' ? b.evidence_confidence - a.evidence_confidence : b.bet_strength - a.bet_strength)
  }, [resource.data, query, status, freshness, source, sort])
  if (fixture.loading || resource.loading) return <Page><LoadingState label="Loading demand radar" /></Page>
  if (fixture.error) return <Page><ErrorState error={fixture.error} retry={fixture.retry} /></Page>
  if (resource.error) return <Page><ErrorState error={resource.error} retry={resource.retry} /></Page>
  const records = resource.data?.bets ?? []
  return <Page>
    <div className="page-heading"><div><span className="eyebrow">Ranked operator queue</span><h1>Demand radar</h1><p>State gate, then backend BetStrength. Confidence and manipulation remain separate.</p></div><span className="result-count">{filtered.length} / {records.length} bets</span></div>
    <section className="filters" aria-label="Radar filters">
      <label className="search-field">Search <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Topic, problem, persona…" /></label>
      <label>Status <select value={status} onChange={e => setStatus(e.target.value)}><option value="all">All states</option>{['candidate', 'hold', 'watch', 'expired', 'quarantined', 'rejected', 'approved'].map(value => <option key={value} value={value}>{titleCase(value)}</option>)}</select></label>
      <label>Freshness <select value={freshness} onChange={e => setFreshness(e.target.value)}><option value="all">All freshness</option><option value="fresh">Fresh (70+)</option><option value="aging">Aging (40–69)</option><option value="stale">Stale (&lt;40)</option></select></label>
      <label>Source evidence <select value={source} onChange={e => setSource(e.target.value)}><option value="all">All sources</option><option value="multi">3+ evidence records</option>{resource.data?.sources.map(item => <option key={item.source_id} value={item.source_id}>{item.display_name}</option>)}</select></label>
      <label>Sort <select value={sort} onChange={e => setSort(e.target.value)}><option value="rank">Bet strength</option><option value="confidence">Confidence</option><option value="freshness">Freshness</option></select></label>
    </section>
    {!records.length ? <EmptyState /> : !filtered.length ? <EmptyState filtered /> : <div className="table-wrap"><table><caption className="sr-only">Ranked demand bets</caption><thead><tr><th>Bet</th><th>Status</th><th>Buyer & problem</th><th>Trend</th><th>Opportunity</th><th>Bet</th><th>Confidence</th><th>Risk</th><th>Freshness</th></tr></thead><tbody>{filtered.map(bet => <tr key={bet.bet_id} data-testid={`radar-row-${bet.fixture_id}`}><th scope="row"><Link to={`/bets/${encodeURIComponent(bet.bet_id)}`}>{bet.fixture_id}</Link><small>{bet.topic_id}</small></th><td><span className={`status-pill ${bet.state}`}>{titleCase(bet.state)}</span></td><td><strong>{bet.persona}</strong><small>{bet.problem}</small></td><td>{percent(bet.trend_strength)}</td><td>{percent(bet.opportunity_strength)}</td><td><strong>{percent(bet.bet_strength)}</strong></td><td>{percent(bet.evidence_confidence, true)}</td><td>{percent(bet.manipulation_risk, true)}</td><td><span className={`freshness ${freshnessLabel(bet.freshness).toLowerCase()}`}>{freshnessLabel(bet.freshness)} · {percent(bet.freshness)}</span></td></tr>)}</tbody></table></div>}
  </Page>
}
function Page({ children }: { children: React.ReactNode }) { return <div className="page">{children}</div> }
