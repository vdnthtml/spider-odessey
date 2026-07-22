import { useEffect, useRef } from 'react'
import type { SourceManifest } from '../types'

export function EvidenceDrawer({ evidenceId, counterevidenceIds, sources, onClose }: { evidenceId: string; counterevidenceIds: string[]; sources: SourceManifest[]; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const source = sources.find(item => evidenceId.includes(item.source_id)) ?? sources[0]
  useEffect(() => { closeRef.current?.focus() }, [])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])
  return <div className="drawer-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <aside className="evidence-drawer" role="dialog" aria-modal="true" aria-labelledby="evidence-title" data-testid="evidence-drawer">
      <header><div><span className="eyebrow">Evidence provenance</span><h2 id="evidence-title">Evidence details</h2></div><button ref={closeRef} className="icon-button" onClick={onClose} aria-label="Close evidence details">×</button></header>
      <div className="fixture-stamp">FIXTURE · no external read</div>
      <dl className="detail-list">
        <div><dt>Evidence ID</dt><dd><code>{evidenceId}</code></dd></div>
        <div><dt>Source</dt><dd>{source?.display_name ?? 'Source linkage unavailable'}</dd></div>
        <div><dt>Source family</dt><dd>{source?.source_family_id ?? 'Not exposed for this evidence ID'}</dd></div>
        <div><dt>Canonical URL</dt><dd>{source ? <a href={source.base_url}>{source.base_url}</a> : 'Not exposed by v1 read contract'}</dd></div>
        <div><dt>Published / retrieved</dt><dd>Not exposed by the current evidence read contract</dd></div>
        <div><dt>Permitted excerpt</dt><dd>No excerpt returned by the current API; content is not fabricated by this UI.</dd></div>
        <div><dt>Native measures</dt><dd>Not exposed · missing remains unknown</dd></div>
        <div><dt>Query / feed</dt><dd>Fixture pack FX-ALL</dd></div>
        <div><dt>Reliability / bias</dt><dd>{source ? `${source.reliability_grade} · ${source.bias_notes}` : 'Unavailable'}</dd></div>
        <div><dt>License / terms</dt><dd>{source ? `${source.license} · ${source.allowed_use}` : 'Unavailable'}</dd></div>
        <div><dt>Fingerprint / duplicates</dt><dd>Not exposed by the current evidence read contract</dd></div>
      </dl>
      <section><h3>Linked counterevidence</h3>{counterevidenceIds.length ? <ul className="id-list">{counterevidenceIds.map(id => <li key={id}><code>{id}</code></li>)}</ul> : <p className="muted">No linked counterevidence IDs.</p>}</section>
    </aside>
  </div>
}
