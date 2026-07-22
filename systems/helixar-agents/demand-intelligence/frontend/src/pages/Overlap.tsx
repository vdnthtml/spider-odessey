import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useFixture } from '../FixtureContext'
import { percent, titleCase } from '../format'
import { useResource } from '../hooks'
import type { OverlapCell } from '../types'
import { EmptyState, ErrorState, LoadingState } from '../components/States'
import { ReasonCodes } from '../components/ReasonCodes'

export function Overlap() {
  const fixture = useFixture()
  const resource = useResource<OverlapCell[]>(api.overlap, Boolean(fixture.run), [fixture.run?.run_id])
  const [selected, setSelected] = useState<OverlapCell | null>(null)
  if (fixture.loading || resource.loading) return <Page><LoadingState label="Loading overlap matrix" /></Page>
  if (fixture.error) return <Page><ErrorState error={fixture.error} retry={fixture.retry} /></Page>
  if (resource.error) return <Page><ErrorState error={resource.error} retry={resource.retry} /></Page>
  const cells = resource.data ?? []
  return <Page>
    <div className="page-heading"><div><span className="eyebrow">Sherlock × Moriarty</span><h1>Overlap matrix</h1><p>Keyboard-operable compatibility cells. Enter or Space opens the backend explanation.</p></div><span className="result-count">{cells.length} overlaps</span></div>
    {!cells.length ? <EmptyState candidate /> : <div className="matrix-layout"><div className="matrix" role="grid" aria-label="Movement topics by pain clusters"><div className="matrix-head" role="row"><span role="columnheader">Fixture</span><span role="columnheader">Topic × pain cluster</span><span role="columnheader">Overlap</span></div>{cells.map(cell => <div className="matrix-row" role="row" key={cell.bet_id}><strong role="rowheader">{cell.fixture_id}</strong><div><span>{cell.topic_id}</span><small>{cell.cluster_id ?? 'No pain cluster'}</small></div><button role="gridcell" className={`matrix-cell ${cell.compatible ? 'compatible' : 'review'}`} aria-label={`${cell.fixture_id} ${cell.compatible ? 'compatible candidate' : 'review required'}, confidence ${percent(cell.evidence_confidence, true)}`} onClick={() => setSelected(cell)} data-testid={`overlap-cell-${cell.fixture_id}`}><strong>{cell.compatible ? 'MATCH' : 'REVIEW'}</strong><span>{cell.independent_family_count} fam · {percent(cell.evidence_confidence, true)} conf</span></button></div>)}</div>
      <aside className="panel matrix-detail" aria-live="polite">{selected ? <><span className="eyebrow">Compatibility explanation</span><h2>{selected.fixture_id}</h2><dl className="detail-list"><div><dt>Compatible</dt><dd>{selected.compatible ? 'Yes' : 'No / held'}</dd></div><div><dt>Families</dt><dd>{selected.independent_family_count}</dd></div><div><dt>Confidence</dt><dd>{percent(selected.evidence_confidence, true)}</dd></div><div><dt>Freshness</dt><dd>{percent(selected.freshness)}</dd></div></dl><ReasonCodes codes={selected.reason_codes} /><Link className="button primary full" to={`/bets/${encodeURIComponent(selected.bet_id)}`} data-testid="open-overlap-bet">Open bet & evidence</Link></> : <><span className="eyebrow">How to inspect</span><h2>Select a cell</h2><p>Compatibility, source-family count, confidence, freshness and stable reason codes will appear here.</p><p className="muted">Color is supplementary; each cell includes MATCH or REVIEW text.</p></>}</aside></div>}
    <section className="legend" aria-label="Matrix legend"><span><i className="compatible" />Match: candidate gate</span><span><i className="review" />Review: watch, hold, blocked, stale, or rejected</span></section>
  </Page>
}
function Page({ children }: { children: React.ReactNode }) { return <div className="page">{children}</div> }
