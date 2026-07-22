import { Activity, ArrowDown, ArrowRight, ArrowUp, Clock3, MessageSquareText, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Badge, PageHeader, Panel, formatNumber, formatPercent } from '../components/ui'
import {
  aggregateLatestSnapshots, engagementRate, followConversion, rollupBy, sumKnown,
} from '../domain/metrics'
import type { Measurement } from '../domain/types'
import { nextActionDecision } from '../domain/personalBrand'
import { measurementsDue } from '../domain/linkedinTracking'
import { buildPerformanceLearning } from '../domain/valuePath'
import { useAppState } from '../state/AppStateContext'

export function Performance() {
  const { state } = useAppState()
  const [tab, setTab] = useState<'algorithm' | 'audience' | 'icp'>('algorithm')
  const learning = buildPerformanceLearning(state)
  const due = useMemo(() => measurementsDue(state), [state])
  const aggregate = aggregateLatestSnapshots(state.measurements)
  const latestProfile = state.profileAnalytics.at(-1)
  const headline = {
    impressions: latestProfile?.impressions ?? aggregate.impressions,
    membersReached: latestProfile?.membersReached ?? aggregate.membersReached,
    engagements: latestProfile
      ? sumKnown([latestProfile.reactions, latestProfile.comments, latestProfile.reposts])
      : sumKnown([aggregate.reactions, aggregate.comments, aggregate.reposts]),
    followersGained: latestProfile?.followersGained ?? aggregate.followersGainedFromContent,
  }

  const sortedLatest = useMemo(() => aggregate.latestByPost.sort((a, b) => (b.impressions ?? -1) - (a.impressions ?? -1)), [aggregate.latestByPost])
  const rollups = useMemo(() => rollupBy(sortedLatest.map((measurement) => {
    const content = state.contentPieces.find((piece) => piece.id === measurement.postId)
    const experiment = state.experiments.find((item) => item.id === measurement.experimentId)
    const key = tab === 'algorithm' ? (content?.format ?? 'unknown') : tab === 'audience' ? (experiment?.primaryVariable || 'Unclassified hook') : (state.icps.find((icp) => icp.id === content?.icpId)?.name ?? 'Unknown ICP')
    return { key, impressions: measurement.impressions, engagements: tab === 'algorithm' ? measurement.membersReached : tab === 'audience' ? sumKnown([measurement.saves, measurement.sends, measurement.comments]) : measurement.profileViewsFromContent }
  })), [sortedLatest, state.contentPieces, state.experiments, state.icps, tab])

  const breakdowns = useMemo(() => {
    const inputsFor = (dimension: 'day' | 'format' | 'icp' | 'value' | 'hook' | 'proof') => sortedLatest.map((measurement) => {
      const content = state.contentPieces.find((piece) => piece.id === measurement.postId)
      const experiment = state.experiments.find((item) => item.id === measurement.experimentId)
      const reference = state.workingContent.find((item) => experiment?.sourceReferenceIds.includes(item.id))
      const key = dimension === 'day' ? measurement.capturedAt.slice(0, 10)
        : dimension === 'format' ? (content?.format ?? 'Unknown format')
          : dimension === 'icp' ? (state.icps.find((icp) => icp.id === content?.icpId)?.name ?? 'Unknown ICP')
            : dimension === 'value' ? (state.valuePropositions.find((value) => value.id === content?.valuePropositionId)?.name ?? 'Unknown value')
            : dimension === 'hook' ? (reference?.hookPattern || experiment?.primaryVariable || 'Unclassified hook')
              : (reference?.proofType || 'Unclassified proof')
      const engagements = tab === 'algorithm' ? measurement.membersReached
        : tab === 'audience' ? sumKnown([measurement.comments, measurement.saves, measurement.sends])
          : measurement.profileViewsFromContent
      return { key, impressions: measurement.impressions, engagements }
    })
    return [
      { title: 'By day', rows: rollupBy(inputsFor('day')) },
      { title: 'By format', rows: rollupBy(inputsFor('format')) },
      { title: 'By ICP', rows: rollupBy(inputsFor('icp')) },
      { title: 'By promised value', rows: rollupBy(inputsFor('value')) },
      { title: 'By hook', rows: rollupBy(inputsFor('hook')) },
      { title: 'By proof type', rows: rollupBy(inputsFor('proof')) },
    ]
  }, [sortedLatest, state.contentPieces, state.experiments, state.icps, state.valuePropositions, state.workingContent, tab])

  const previousFor = (measurement: Measurement) => state.measurements
    .filter((item) => item.postId === measurement.postId && new Date(item.capturedAt).getTime() < new Date(measurement.capturedAt).getTime())
    .sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime())[0]

  return (
    <div className="page">
      <PageHeader eyebrow="Automatic LinkedIn analytics" title="Performance" description="Read-only LinkedIn results, refreshed daily when official analytics access is active." actions={<Badge tone={state.linkedinConnection.status === 'connected' ? 'positive' : 'warning'}><Activity size={13} /> {state.linkedinConnection.status === 'connected' ? 'Daily sync active' : 'LinkedIn connection required'}</Badge>} />
      <div className="stats-grid four">
        <Panel><span className="stat-label">Sprint impressions</span><strong className="stat-value" data-testid="sprint-impressions">{formatNumber(headline.impressions)}</strong><small>{latestProfile ? 'Latest automatic profile sync' : 'DEMO snapshots until LinkedIn connects'}</small></Panel>
        <Panel><span className="stat-label">Members reached</span><strong className="stat-value">{formatNumber(headline.membersReached)}</strong><small>{latestProfile ? `Synced ${new Date(latestProfile.capturedAt).toLocaleString()}` : 'Unknown values excluded'}</small></Panel>
        <Panel><span className="stat-label">Engagements</span><strong className="stat-value">{formatNumber(headline.engagements)}</strong><small>Reactions + comments + reposts</small></Panel>
        <Panel><span className="stat-label">Followers attributed</span><strong className="stat-value">{formatNumber(headline.followersGained)}</strong><small>Official LinkedIn attribution when available</small></Panel>
      </div>
      <Panel className="measurement-queue">
        <div className="section-heading"><div><span className="eyebrow">Measure today</span><h2>{due.length ? `${due.length} exact checkpoint${due.length === 1 ? '' : 's'} due` : 'No checkpoints due'}</h2><p>Capture the latest available checkpoint, review the post's human response, then make one bounded next decision.</p></div><Badge tone={due.length ? 'warning' : 'positive'}><Clock3 size={12} /> {due.length ? 'Action due' : 'Current'}</Badge></div>
        {due.length > 0 && <div className="measurement-task-list">{due.slice(0, 5).map(({ piece, checkpoint }) => { const reactions = state.audienceReactions.filter((reaction) => reaction.postId === piece.id); const unreviewed = reactions.filter((reaction) => !reaction.reviewedAt).length; return <article key={piece.id}><div><strong>{piece.title}</strong><small>{checkpoint} cumulative checkpoint · source-reported values · unknown stays null</small></div><div className="measurement-task-actions"><NavLink className="button ghost small" to="/settings#analytics-workbook">Import {checkpoint} metrics <ArrowRight size={12} /></NavLink><NavLink className="button ghost small" to={`/content?post=${piece.id}`}><MessageSquareText size={12} /> Review response{unreviewed ? ` (${unreviewed})` : ''}</NavLink></div></article> })}</div>}
        <small className="queue-boundary">Do not backfill a missed early checkpoint with a later value. Capture the current truthful checkpoint and preserve its timestamp and provenance.</small>
      </Panel>
      <div className="segmented-tabs" role="tablist" aria-label="Reaction layer">
        <button role="tab" aria-selected={tab === 'algorithm'} onClick={() => setTab('algorithm')}>Algorithm delivery</button>
        <button role="tab" aria-selected={tab === 'audience'} onClick={() => setTab('audience')}>Audience resonance</button>
        <button role="tab" aria-selected={tab === 'icp'} onClick={() => setTab('icp')}>ICP quality</button>
      </div>
      <Panel className="performance-learning"><div className="section-heading"><div><span className="eyebrow">Account-specific evidence</span><h2>What your LinkedIn data currently favors</h2><p>Three separate scoreboards prevent reach from impersonating value.</p></div><Badge tone={state.workspaceMode === 'real' ? 'positive' : 'warning'}>{state.workspaceMode === 'real' ? 'REAL data' : 'DEMO preview'}</Badge></div><div className="learning-scorecards"><div><span>Algorithm delivery</span><strong>{learning.delivery.label}</strong><b>{formatNumber(learning.delivery.value)}</b><small>{learning.delivery.caveat}</small></div><div><span>Useful resonance</span><strong>{learning.resonance.label}</strong><b>{formatPercent(learning.resonance.value)}</b><small>{learning.resonance.caveat}</small></div><div><span>ICP movement</span><strong>{learning.audienceQuality.label}</strong><b>{formatPercent(learning.audienceQuality.value)}</b><small>{learning.audienceQuality.caveat}</small></div></div><p className="learning-conclusion">{learning.conclusion}</p></Panel>
      <div className="two-column-grid performance-grid">
        <Panel>
          <div className="section-heading"><div><span className="eyebrow">Normalized comparison</span><h2>{tab === 'algorithm' ? 'By format' : tab === 'audience' ? 'By hook / variable' : 'By ICP'}</h2></div><Badge>Rates + n</Badge></div>
          <div className="bar-list">{rollups.map((row) => <div key={row.key}><div><strong>{row.key}</strong><span>{formatPercent(row.normalizedRate)} · n={row.sampleSize}{row.sampleSize < 3 ? ' · tiny sample' : ''}</span></div><div className="bar-track"><i style={{ width: `${Math.min(100, (row.normalizedRate ?? 0) * 1000)}%` }} /></div></div>)}</div>
          <div className="sample-warning">Leaderboards include sample size. Treat n&lt;3 as directional, never a winner claim.</div>
        </Panel>
        <div className="winner-stack">
          <Panel className="winner-card"><Trophy size={17} /><span className="eyebrow">Current delivery leader · {state.workspaceMode.toUpperCase()}</span><h3>{sortedLatest[0] ? state.contentPieces.find((piece) => piece.id === sortedLatest[0].postId)?.title : 'No data'}</h3><p>Highest current cumulative delivery. Confirm resonance and ICP quality before scaling.</p></Panel>
          <Panel className="failure-card"><Activity size={17} /><span className="eyebrow">Decision boundary</span><h3>Reach without the right audience is failure</h3><p>High delivery with low ICP match is a strategic failure, not a win.</p></Panel>
        </div>
      </div>
      <div className="breakdown-grid">
        {breakdowns.map((breakdown) => <Panel key={breakdown.title} className="breakdown-card"><div className="section-heading"><div><span className="eyebrow">Normalized rollup</span><h2>{breakdown.title}</h2></div></div><div>{breakdown.rows.slice(0, 4).map((row) => <div className="breakdown-row" key={row.key}><span>{row.key}</span><strong>{formatPercent(row.normalizedRate)}</strong><small>n={row.sampleSize}{row.sampleSize < 3 ? ' · tiny' : ''}</small></div>)}</div></Panel>)}
      </div>
      <Panel className="table-panel">
        <div className="section-heading"><div><span className="eyebrow">Post → response → decision</span><h2>Latest exact post outcomes</h2><p>Source-reported values remain separate: delivery, resonance, qualified movement and reviewed human response.</p></div></div>
        <div className="data-table-wrap"><table className="data-table outcome-table"><thead><tr><th>Post</th><th>Checkpoint</th><th>Delivery</th><th>Resonance</th><th>Movement</th><th>Human response</th><th>Next move</th><th>Source</th></tr></thead><tbody>{sortedLatest.map((measurement) => {
          const piece = state.contentPieces.find((item) => item.id === measurement.postId)
          const previous = previousFor(measurement)
          const delta = measurement.impressions === null || previous?.impressions == null ? null : measurement.impressions - previous.impressions
          const experimentId = state.experiments.find((experiment) => experiment.contentPieceId === measurement.postId)?.id ?? measurement.experimentId
          const reactions = state.audienceReactions.filter((reaction) => reaction.postId === measurement.postId || (!reaction.postId && experimentId && reaction.experimentId === experimentId))
          const reviewed = reactions.filter((reaction) => !reaction.ownerAuthored && reaction.icpMatch !== 'unknown')
          const qualifiedOutcomes = reactions.filter((reaction) => !reaction.ownerAuthored && reaction.conversionEvent).length
          const cohort = sortedLatest.filter((item) => item.checkpoint === measurement.checkpoint && state.contentPieces.find((content) => content.id === item.postId)?.format === piece?.format)
          const decision = nextActionDecision(measurement, cohort)
          return <tr key={measurement.id}><td><strong>{piece?.title ?? measurement.postId}</strong><small>{piece?.format ?? 'Unknown format'}</small></td><td><Badge>{measurement.checkpoint}</Badge><small>{new Date(measurement.capturedAt).toLocaleDateString()}</small></td><td><strong>{formatNumber(measurement.impressions)} impressions</strong><small>{formatNumber(measurement.membersReached)} reached · {formatNumber(measurement.nonFollowerReach)} out-of-network</small><small>{delta === null ? 'No prior checkpoint' : <>{delta >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />} {formatNumber(Math.abs(delta))} since prior</>}</small></td><td><strong>{formatNumber(measurement.saves)} saves · {formatNumber(measurement.sends)} sends</strong><small>{formatNumber(measurement.substantiveComments)} substantive comments · {formatPercent(engagementRate(measurement))} engagement</small></td><td><strong>{formatNumber(measurement.linkClicks)} clicks · {formatNumber(measurement.profileViewsFromContent)} profile views</strong><small>{formatNumber(measurement.followersGainedFromContent)} followers · {formatPercent(followConversion(measurement))} impression→follow</small></td><td><strong>{reviewed.length} reviewed · {qualifiedOutcomes} qualified</strong><small>{reactions.length - reviewed.length} unknown/owner replies excluded</small></td><td><strong>{decision.action}</strong><small>n={decision.sampleSize} · {decision.caveat}</small></td><td><Badge>{state.workspaceMode === 'demo' ? 'preview' : measurement.provenance}</Badge><small>{measurement.qualityFlag}</small></td></tr>
        })}</tbody></table></div>
      </Panel>
    </div>
  )
}
