import type { ApiError } from '../api'

export function LoadingState({ label = 'Loading data' }: { label?: string }) {
  return <div className="state-card skeleton" role="status" aria-label={label}><span /><span /><span /><p>{label}…</p></div>
}
export function ErrorState({ error, retry }: { error: ApiError; retry: () => void }) {
  return <div className="state-card error" role="alert"><strong>{error.code}</strong><p>{error.message}</p>{error.runId && <p>Run: <code>{error.runId}</code></p>}<button className="button secondary" onClick={retry}>Retry local operation</button></div>
}
export function EmptyState({ filtered = false, candidate = false }: { filtered?: boolean; candidate?: boolean }) {
  const text = filtered ? 'Filters removed all records. Reset filters to inspect the fixture queue.' : candidate ? 'No candidate passed the fixture gates.' : 'No records in the loaded fixtures.'
  return <div className="state-card empty"><strong>{text}</strong><p>Missing fixture data is unknown, never rendered as zero.</p></div>
}
export function StatusBanner({ kind, children }: { kind: 'partial' | 'stale' | 'blocked' | 'info'; children: React.ReactNode }) {
  return <div className={`notice ${kind}`} role={kind === 'info' ? 'status' : 'alert'}>{children}</div>
}
