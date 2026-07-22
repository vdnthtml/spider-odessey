import type { ReactNode } from 'react'
import type { Opportunity, Receipt } from '../api/types'

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return <header className="page-header"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{actions && <div className="header-actions">{actions}</div>}</header>
}
export function State({ kind, title, children }: { kind: 'loading'|'empty'|'stale'|'blocked'|'error'; title?: string; children?: ReactNode }) {
  return <div className={`state ${kind}`} role={kind === 'error' || kind === 'blocked' ? 'alert' : 'status'}><strong>{title ?? (kind === 'loading' ? 'Loading fixture data…' : kind)}</strong>{children && <p>{children}</p>}</div>
}
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'good'|'warn'|'bad'|'neutral' }) { return <span className={`badge ${tone}`}>{children}</span> }
export function FreshnessBadge({ value = 'fresh' }: { value?: string }) { const stale=value.toLowerCase()==='stale'; return <Badge tone={stale?'bad':'good'}>{stale?'▲ Stale':'● Fresh'}</Badge> }
export function KeyValue({ items }: { items: [string, ReactNode][] }) { return <dl className="key-values">{items.map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> }
export function ScoreBreakdown({ opportunity }: { opportunity: Opportunity }) {
 return <section className="card"><div className="card-head"><div><span className="eyebrow">VERSIONED MODEL</span><h2>Priority score breakdown</h2></div><span className="score">{opportunity.score}</span></div>
  <p className="muted">{opportunity.score_version} · {opportunity.threshold_version}</p>
  <div className="score-list">{Object.entries(opportunity.score_inputs).map(([name,value]) => <div key={name}><span>{name.replaceAll('_',' ')}</span><progress max="1" value={value} aria-label={name}/><strong>{Math.round(value*100)}</strong></div>)}</div></section>
}
export function EvidencePanel({ opportunity }: { opportunity: Opportunity }) {
 const source=opportunity.provenance?.[0]; const observed=source?.observed_at||opportunity.observed_at
 const date=observed?new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(observed)):'Unavailable'
 return <aside className="evidence-panel" aria-labelledby="evidence-title"><div className="card-head"><div><span className="eyebrow">PROVENANCE</span><h2 id="evidence-title">Evidence</h2></div><FreshnessBadge value={opportunity.freshness}/></div>
  <KeyValue items={[["Source", source?.source_ref??opportunity.source_ref],["Source date",date],["Fresh until",opportunity.fresh_until],["Target",opportunity.affected_target]]}/>
  <h3>Observations</h3>{opportunity.evidence?.length?<ul>{opportunity.evidence.map(x=><li key={x.id}><strong>{x.observation}</strong><br/><code>{x.id}</code> · {x.target}</li>)}</ul>:<State kind="empty" title="No evidence observations">Evidence is empty, not unavailable.</State>}
  <h3>Counterevidence</h3><ul>{opportunity.counterevidence.map(x=><li key={x}>{x}</li>)}</ul>
  <h3>Falsification condition</h3><p>{opportunity.falsification_condition}</p></aside>
}
export function ReceiptCard({ receipt, duplicate }: { receipt: Receipt; duplicate?: boolean }) { return <article className="receipt-card" data-testid="receipt-card"><div className="card-head"><div><span className="eyebrow">IMMUTABLE DRY-RUN RECEIPT</span><h2>{receipt.id}</h2></div><Badge tone="good">Verified safe</Badge></div>{duplicate && <p className="callout" role="status">Same original receipt returned — duplicate receipt count: 0</p>}<div className="zero-grid"><div><strong>{receipt.network_calls}</strong><span>Network calls</span></div><div><strong>{receipt.external_writes}</strong><span>External writes</span></div></div><KeyValue items={[["Status", receipt.status],["Verification",receipt.verification],["Idempotency key",<code>{receipt.idempotency_key}</code>],["Before hash",<code>{receipt.before_hash}</code>],["After hash",<code>{receipt.after_hash}</code>]]}/></article> }
export function JsonDiff({ before, after }: { before: Record<string, unknown>; after: Record<string, unknown> }) { const keys=[...new Set([...Object.keys(before),...Object.keys(after)])].sort(); return <div className="diff-scroll"><table className="diff"><caption className="sr-only">Metadata before and after</caption><thead><tr><th scope="col">Field</th><th scope="col">Before (removed)</th><th scope="col">After (added)</th></tr></thead><tbody>{keys.map(k=><tr key={k}><th scope="row">{k}</th><td className="removed"><span className="sr-only">Removed: </span>{JSON.stringify(before[k]) ?? '—'}</td><td className="added"><span className="sr-only">Added: </span>{JSON.stringify(after[k]) ?? '—'}</td></tr>)}</tbody></table></div> }
