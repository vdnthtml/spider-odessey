import {
  ArrowRight, Bot, Check, Clock3, FileText, Flame, GitCommitHorizontal, PenLine,
  Send, Sparkles, TrendingUp, UserRound,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { Badge, formatNumber, formatPercent, Meter, PageHeader, Panel } from '../components/ui'
import { buildKnowledgeGraph } from '../domain/contentGraph'
import { aggregateLatestSnapshots, calculateGoalMetrics, followerDelta, qualifiedReactionRate } from '../domain/metrics'
import { portfolioGap } from '../domain/personalBrand'
import { buildSystemValuePath } from '../domain/valuePath'
import { useAppState } from '../state/AppStateContext'

const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'
const timeLabel = (value: string | null) => value ? new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : 'Pending'
const isoDay = (value: string) => new Date(value).toISOString().slice(0, 10)

const streaksFor = (days: string[]) => {
  const sorted = [...new Set(days)].sort()
  let longest = 0
  let run = 0
  let previous = ''
  sorted.forEach((day) => {
    const adjacent = previous && (new Date(day).getTime() - new Date(previous).getTime()) / 86_400_000 === 1
    run = adjacent ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = day
  })
  return { longest, current: run }
}

export function CommandCenter() {
  const { state } = useAppState()
  const aggregate = aggregateLatestSnapshots(state.measurements)
  const goal = calculateGoalMetrics({ target: state.goal.impressionTarget, actual: aggregate.impressions, startDate: state.goal.startDate, deadline: state.goal.deadline })
  const followerGain = followerDelta(state.goal.currentFollowerCount, state.goal.startingFollowerCount)
  const posted = state.contentPieces.filter((piece) => piece.publishedAt)
  const ready = state.contentPieces.filter((piece) => !piece.publishedAt && piece.approvalStatus === 'approved')
  const drafts = state.contentPieces.filter((piece) => !piece.publishedAt && piece.approvalStatus !== 'approved')
  const active = ready[0] ?? drafts[0] ?? posted.at(-1) ?? state.contentPieces[0]
  const activeLatest = aggregate.latestByPost.find((item) => item.postId === active?.id)
  const qualified = qualifiedReactionRate(state.audienceReactions)
  const latestEvents = posted.slice().sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime())
  const graph = buildKnowledgeGraph(state)
  const contributionEnd = new Date(`${state.goal.deadline}T00:00:00`)
  const contributionStart = new Date(contributionEnd)
  contributionStart.setDate(contributionStart.getDate() - 83)
  const contributionDays = Array.from({ length: 84 }, (_, index) => { const date = new Date(contributionStart); date.setDate(date.getDate() + index); return date.toISOString().slice(0, 10) })
  const postsByDay = new Map<string, typeof posted>()
  posted.forEach((piece) => { const day = isoDay(piece.publishedAt!); postsByDay.set(day, [...(postsByDay.get(day) ?? []), piece]) })
  const streaks = streaksFor([...postsByDay.keys()])
  const bestPost = posted.slice().sort((a, b) => (aggregate.latestByPost.find((item) => item.postId === b.id)?.impressions ?? 0) - (aggregate.latestByPost.find((item) => item.postId === a.id)?.impressions ?? 0))[0]
  const bestPostMetric = aggregate.latestByPost.find((item) => item.postId === bestPost?.id)
  const valuePath = buildSystemValuePath(state)
  const portfolio = portfolioGap(state)
  const awaitingChampion = state.candidateBatches.filter((batch) => !batch.championId).length
  const selectedChampions = state.contentPieces.filter((piece) => piece.candidateStatus === 'champion' && !piece.publishedAt)
  const championsAwaitingMeasurement = state.contentPieces.filter((piece) => piece.candidateStatus === 'champion' && piece.publishedAt && !state.measurements.some((measurement) => measurement.postId === piece.id && (measurement.checkpoint === '24h' || measurement.checkpoint === '72h')))

  const stages = [
    { label: 'Brief ready', time: active?.scheduledAt ? dateLabel(active.scheduledAt) : 'System', done: Boolean(active?.sourceMaterialIds.length), icon: Sparkles },
    { label: 'Human edit', time: active?.approvalStatus === 'approved' ? 'Approved' : 'Open', done: active?.approvalStatus === 'approved', icon: PenLine },
    { label: 'Posted', time: timeLabel(active?.publishedAt ?? null), done: Boolean(active?.publishedAt), icon: Send },
    { label: 'Measured', time: activeLatest ? activeLatest.checkpoint : 'Daily sync', done: Boolean(activeLatest), icon: TrendingUp },
  ]

  return <div className="page command-page command-page-v2">
    <PageHeader eyebrow="Today · LinkedIn operating system" title="Command Center" description="See what is ready to publish, what shipped, and what each post added to the system." actions={<><Badge tone={state.linkedinConnection.status === 'connected' ? 'positive' : 'warning'}>{state.linkedinConnection.status === 'connected' ? 'Daily sync active' : 'Analytics awaiting access'}</Badge><NavLink className="button primary" to="/content">Open next post <ArrowRight size={14} /></NavLink></>} />

    {state.goal.startingFollowerStatus === 'needs_input' && <NavLink to="/settings" className="baseline-task"><div className="baseline-icon"><UserRound size={18} /></div><div><strong>Enter baseline</strong><span>Add your follower count once. The system calculates every change after that.</span></div><ArrowRight size={17} /></NavLink>}

    <section className="command-metrics" aria-label="Sprint summary">
      <Panel className="metric-card primary-metric"><span>Connected impressions</span><strong>{formatNumber(aggregate.impressions)}</strong><small>{formatPercent(goal.progress)} of target · <b>{formatNumber(state.goal.impressionTarget)}</b></small><Meter value={goal.progress} /></Panel>
      <Panel className="metric-card"><span>Posts shipped</span><strong>{posted.length}</strong><small>{postsByDay.size} active days · {ready.length} ready</small></Panel>
      <Panel className="metric-card"><span>Knowledge retained</span><strong>{graph.edges.length}</strong><small>source → pattern → post → result edges</small></Panel>
      <Panel className="metric-card"><span>Follower change</span><strong>{followerGain === null ? '—' : `${followerGain >= 0 ? '+' : ''}${formatNumber(followerGain)}`}</strong><small>{Math.ceil(goal.daysRemaining)} days left in sprint</small></Panel>
    </section>

    <Panel className="value-path-panel"><div className="section-heading"><div><span className="eyebrow">Algorithm → source → value → result</span><h2>Shortest path to value</h2><p>Complete the first missing connection. More post volume does not repair a broken source or measurement path.</p></div><NavLink className="button primary" to={valuePath.nextAction.to}>{valuePath.nextAction.label} <ArrowRight size={14} /></NavLink></div><div className="value-path-steps">{valuePath.steps.map((step, index) => <NavLink to={step.to} className={`value-path-step ${step.complete ? 'complete' : ''}`} key={step.id}><span>{step.complete ? <Check size={14} /> : index + 1}</span><div><strong>{step.label}</strong><small>{step.detail}</small></div><Badge tone={step.complete ? 'positive' : 'neutral'}>{step.count}</Badge></NavLink>)}</div><div className="value-path-next"><strong>{valuePath.nextAction.label}</strong><span>{valuePath.nextAction.detail}</span></div></Panel>

    <Panel className="brand-portfolio-panel"><div className="section-heading"><div><span className="eyebrow">Personal brand before ICP</span><h2>Personal Brand Portfolio</h2><p>ICP is optional context. Pillar, funnel job and delivered value define the portfolio.</p></div><NavLink className="button primary" to="/content">Generate 3 routes <ArrowRight size={14} /></NavLink></div><div className="brand-funnel-grid">{(['tofu', 'mofu', 'bofu'] as const).map((stage) => <div key={stage}><span>{stage.toUpperCase()}</span><strong>{portfolio.counts[stage]} shipped</strong><small>{Math.round(portfolio.actual[stage])}% actual · {state.funnelTargets[stage]}% prior</small><Meter value={state.funnelTargets[stage] ? portfolio.actual[stage] / state.funnelTargets[stage] : 0} /></div>)}</div><div className="portfolio-queue"><div><span>Batches needing champion</span><strong>{awaitingChampion}</strong></div><div><span>Champions needing final edit</span><strong>{selectedChampions.length}</strong></div><div><span>Published champions awaiting 24h</span><strong>{championsAwaitingMeasurement.length}</strong></div><div><span>Analytics source</span><strong>{state.linkedinConnection.status === 'connected' ? 'Official API' : state.analyticsImportReceipts.length ? 'Owner import' : 'Unavailable'}</strong></div></div><div className="value-path-next"><strong>{portfolio.action}</strong><span>This is a portfolio-balance recommendation, not a LinkedIn ranking fact.</span></div></Panel>

    <Panel className="contribution-panel">
      <div className="contribution-heading"><div><span className="eyebrow">Publishing contributions</span><h2>Every post is a commit to the system</h2><p>The grid counts publishing. The attached graph shows what each contribution taught the next one.</p></div><div className="contribution-summary"><div><Flame size={15} /><span><strong>{streaks.current} days</strong><small>latest streak</small></span></div><div><GitCommitHorizontal size={15} /><span><strong>{posted.length} posts</strong><small>{postsByDay.size} active days</small></span></div><div><TrendingUp size={15} /><span><strong>{formatNumber(aggregate.impressions)}</strong><small>measured output</small></span></div></div></div>
      <div className="contribution-body"><div className="contribution-weekdays"><span>Mon</span><span>Wed</span><span>Fri</span></div><div className="contribution-grid" aria-label="Publishing contribution graph">{contributionDays.map((day) => { const dayPosts = postsByDay.get(day) ?? []; const planned = state.schedule.some((item) => item.date === day && item.contentPieceId && !item.checklist.published); const impressions = dayPosts.reduce((total, piece) => total + (aggregate.latestByPost.find((item) => item.postId === piece.id)?.impressions ?? 0), 0); const level = Math.min(4, dayPosts.length ? dayPosts.length + (impressions >= 80_000 ? 2 : impressions >= 40_000 ? 1 : 0) : 0); return <NavLink key={day} to={dayPosts[0] ? `/content?post=${dayPosts[0].id}` : '/schedule'} className={`contribution-cell level-${level} ${planned ? 'planned' : ''}`} title={`${new Date(`${day}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${dayPosts.length} post${dayPosts.length === 1 ? '' : 's'} · ${formatNumber(impressions)} impressions`}><span className="visually-hidden">{day}: {dayPosts.length} posts</span></NavLink> })}</div><div className="contribution-legend"><span>Less</span>{[0, 1, 2, 3, 4].map((level) => <i className={`level-${level}`} key={level} />)}<span>More</span></div></div>
      <div className="contribution-insights"><div><span>Longest streak</span><strong>{streaks.longest} days</strong><small>Consecutive publishing days</small></div><div><span>Best contribution</span><strong>{bestPost?.title ?? 'No post yet'}</strong><small>{formatNumber(bestPostMetric?.impressions ?? null)} impressions</small></div><div><span>Graph reuse</span><strong>{state.contentPieces.filter((piece) => piece.patternIds?.length).length}/{state.contentPieces.length} posts</strong><small>Posts that retained a reusable pattern</small></div><NavLink to="/working-content" className="contribution-graph-link"><NetworkIcon /><span><strong>Open the content graph</strong><small>Trace what every post added</small></span><ArrowRight size={15} /></NavLink></div>
    </Panel>

    <div className="command-layout command-layout-v2">
      <div className="command-main-column">
        <Panel className="active-tracker">
          <div className="section-heading"><div><span className="eyebrow">Current shipment</span><h2>{active?.title ?? 'No active post'}</h2></div><Badge tone={active?.publishedAt ? 'positive' : active?.approvalStatus === 'approved' ? 'accent' : 'warning'}>{active?.publishedAt ? 'Posted' : active?.approvalStatus ?? 'Draft'}</Badge></div>
          <p className="tracker-narrative">{active?.narrative || 'Choose the narrative and audience before publishing.'}</p>
          <div className="stage-track">{stages.map(({ label, time, done, icon: Icon }, index) => <div className={`stage-step ${done ? 'done' : ''}`} key={label}><span className="stage-node">{done ? <Check size={14} /> : <Icon size={14} />}</span><div><strong>{label}</strong><small>{time}</small></div>{index < stages.length - 1 && <i />}</div>)}</div>
          <div className="tracker-summary"><div><span>Persona</span><strong>{state.personas.find((persona) => persona.id === active?.personaId)?.name ?? 'Choose persona'}</strong></div><div><span>Audience</span><strong>{state.icps.find((icp) => icp.id === active?.icpId)?.name ?? 'Choose audience'}</strong></div><div><span>Connections</span><strong>{active?.patternIds?.length ?? 0} patterns</strong></div><div><span>Current reach</span><strong>{formatNumber(activeLatest?.membersReached ?? null)}</strong></div></div>
        </Panel>

        <Panel className="tracker-list-panel dense-ledger">
          <div className="section-heading"><div><span className="eyebrow">Content ledger</span><h2>Posts, contribution and next action</h2></div><NavLink className="button ghost small" to="/content">Manage posts</NavLink></div>
          <div className="tracker-list"><div className="tracker-list-head"><span>Post</span><span>Status</span><span>Contribution</span><span>Result</span><span>Next action</span></div>{state.contentPieces.map((piece) => { const metric = aggregate.latestByPost.find((item) => item.postId === piece.id); const status = piece.publishedAt ? (piece.lastTrackedAt ? 'Measured' : 'Posted') : piece.approvalStatus === 'approved' ? 'Ready' : 'Draft'; return <NavLink to={`/content?post=${piece.id}`} className="tracker-row" key={piece.id}><div><span className={`row-status status-${status.toLowerCase()}`} /> <strong>{piece.title}</strong><small>{state.icps.find((icp) => icp.id === piece.icpId)?.name}</small></div><Badge tone={status === 'Measured' ? 'positive' : status === 'Posted' || status === 'Ready' ? 'accent' : 'neutral'}>{status}</Badge><span>{piece.patternIds?.length ? `${piece.patternIds.length} patterns · ${piece.sourceMaterialIds.length} sources` : 'Unconnected draft'}</span><strong>{formatNumber(metric?.impressions ?? null, '—')}</strong><span>{piece.publishedAt ? piece.lastTrackedAt ? 'Review learning' : 'Await daily sync' : piece.approvalStatus === 'approved' ? 'Publish on LinkedIn' : 'Shape narrative'}</span></NavLink> })}</div>
        </Panel>
      </div>

      <aside className="command-side-column">
        <Panel className="responsibility-card compact-responsibility"><div className="section-heading"><div><span className="eyebrow">Responsibility map</span><h2>One clean boundary</h2></div></div><div className="responsibility-block system"><span className="responsibility-icon"><Bot size={16} /></span><div><strong>System</strong><p>Sources, patterns, drafts, checks, tracking and learning.</p></div></div><div className="responsibility-block human"><span className="responsibility-icon"><UserRound size={16} /></span><div><strong>You</strong><p>Audience, persona, narrative, final words, media and Posted.</p></div></div></Panel>
        <Panel className="activity-panel"><div className="section-heading"><div><span className="eyebrow">Post log</span><h2>Recent contributions</h2></div><Clock3 size={15} /></div><div className="activity-timeline">{latestEvents.slice(0, 5).map((piece) => <div key={piece.id}><time>{timeLabel(piece.publishedAt)}</time><span><i /></span><div><strong>{piece.title}</strong><small>{piece.patternIds?.length ?? 0} patterns retained · {dateLabel(piece.publishedAt)}</small></div></div>)}<div><time>Daily</time><span><i /></span><div><strong>LinkedIn performance sync</strong><small>{state.linkedinConnection.status === 'connected' ? 'Runs automatically' : 'Waiting for approved access'}</small></div></div></div></Panel>
        <Panel className="next-action-card"><span className="eyebrow">Best next action</span><div className="next-action-icon"><FileText size={20} /></div><h2>{valuePath.nextAction.label}</h2><p>{valuePath.nextAction.detail}</p><NavLink className="button primary" to={valuePath.nextAction.to}>Open next action <ArrowRight size={14} /></NavLink></Panel>
      </aside>
    </div>
  </div>
}

function NetworkIcon() {
  return <span className="contribution-link-icon"><GitCommitHorizontal size={16} /></span>
}
