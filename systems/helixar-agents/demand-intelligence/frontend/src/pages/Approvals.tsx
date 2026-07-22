import { Link } from 'react-router-dom'
import { api } from '../api'
import { useFixture } from '../FixtureContext'
import { formatDate, percent, titleCase } from '../format'
import { useResource } from '../hooks'
import type { DemandBet, Receipt } from '../types'
import { AuditTimeline } from '../components/ReceiptTimeline'
import { EmptyState, ErrorState, LoadingState } from '../components/States'

type Data = { bets: DemandBet[]; receipts: Receipt[] }

export function Approvals() {
  const fixture = useFixture()
  const resource = useResource<Data>(async () => {
    const [bets, receipts] = await Promise.all([api.bets(), api.receipts()])
    return { bets, receipts }
  }, Boolean(fixture.run), [fixture.run?.run_id])

  if (fixture.loading || resource.loading) return <Page><LoadingState label="Loading approvals" /></Page>
  if (fixture.error) return <Page><ErrorState error={fixture.error} retry={fixture.retry} /></Page>
  if (resource.error) return <Page><ErrorState error={resource.error} retry={resource.retry} /></Page>

  const bets = resource.data?.bets ?? []
  const queue = bets.filter(bet => ['candidate', 'in_review', 'hold', 'held'].includes(bet.state))
  const decisions = (resource.data?.receipts ?? []).filter(receipt => ['approve', 'reject', 'hold'].includes(receipt.action_type))

  return <Page>
    <div className="page-heading"><div><span className="eyebrow">Human judgment boundary</span><h1>Approvals</h1><p>Review backend-ranked fixture bets. A machine candidate is never an automatic approval.</p></div><span className="result-count">{queue.length} awaiting review</span></div>
    <section className="notice info" role="status"><strong>No external action is authorized.</strong> Decisions are append-only fixture records with rationale and an immutable receipt.</section>
    <section className="panel"><header className="panel-header"><div><span className="eyebrow">Review queue</span><h2>Candidate and held bets</h2></div><Link to="/radar">Open full radar →</Link></header>
      {!queue.length ? <EmptyState candidate /> : <div className="approval-list">{queue.map(bet => <article key={bet.bet_id}>
        <div><span className={`status-pill ${bet.state}`}>{titleCase(bet.state)}</span><span className="fixture-stamp">{bet.fixture_id}</span></div>
        <h3>{bet.problem}</h3><p>{bet.persona} · {bet.topic_id}</p>
        <dl className="inline-metrics"><div><dt>Bet</dt><dd>{percent(bet.bet_strength)}</dd></div><div><dt>Confidence</dt><dd>{percent(bet.evidence_confidence, true)}</dd></div><div><dt>Freshness</dt><dd>{percent(bet.freshness)}</dd></div></dl>
        <Link className="button primary" to={`/bets/${encodeURIComponent(bet.bet_id)}`}>Review evidence & decide</Link>
      </article>)}</div>}
    </section>
    <section className="panel"><header className="panel-header"><div><span className="eyebrow">Append-only decisions</span><h2>Decision receipts</h2></div><span>{decisions.length} recorded</span></header>
      {decisions.length ? <><AuditTimeline receipts={decisions} /><p className="muted">Latest receipt: {formatDate(decisions[0].finished_at)}</p></> : <EmptyState />}
    </section>
  </Page>
}

function Page({ children }: { children: React.ReactNode }) { return <div className="page">{children}</div> }
