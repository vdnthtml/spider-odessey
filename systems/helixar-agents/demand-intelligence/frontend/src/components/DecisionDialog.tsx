import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../api'
import type { DecisionResponse, DemandBet } from '../types'
import { ErrorState } from './States'

export function DecisionDialog({ bet, kind, onClose, onComplete }: { bet: DemandBet; kind: 'approve' | 'reject' | 'hold'; onClose: () => void; onComplete: (value: DecisionResponse) => void }) {
  const [rationale, setRationale] = useState('')
  const [requested, setRequested] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const valid = rationale.trim().length >= 8 && (kind !== 'hold' || requested.trim().length > 0)
  useEffect(() => { cancelRef.current?.focus() }, [])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => { if (event.key === 'Escape' && !submitting) onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose, submitting])
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!valid) return
    setSubmitting(true); setError(null)
    try {
      const value = await api.decide(bet.bet_id, { decision: kind, rationale: rationale.trim(), requested_evidence: requested.trim() || undefined, reviewer_ref: 'operator', idempotency_key: `operator-ui:${bet.bet_id}:${kind}` })
      onComplete(value)
    } catch (value) { setError(value as ApiError) } finally { setSubmitting(false) }
  }
  return <div className="modal-backdrop"><section className="decision-dialog" role="dialog" aria-modal="true" aria-labelledby="decision-title">
    <span className="eyebrow">Human judgment boundary</span><h2 id="decision-title">Confirm {kind}</h2>
    <p>This records an immutable fixture decision. It authorizes no publishing, outreach, spend, or production action.</p>
    <div className="version-box"><span>Contract <code>{bet.contract_version}</code></span><span>Score <code>{bet.score_version}</code></span></div>
    {error && <ErrorState error={error} retry={() => setError(null)} />}
    <form onSubmit={submit}>
      <label>Rationale <textarea value={rationale} onChange={e => setRationale(e.target.value)} required minLength={8} rows={4} /></label>
      {kind === 'hold' && <label>Requested evidence <textarea value={requested} onChange={e => setRequested(e.target.value)} required rows={3} placeholder="Name the evidence needed to resume review" /></label>}
      <div className="dialog-actions"><button ref={cancelRef} type="button" className="button secondary" onClick={onClose} disabled={submitting}>Cancel</button><button type="submit" className={`button ${kind === 'reject' ? 'danger' : 'primary'}`} disabled={!valid || submitting}>{submitting ? 'Recording…' : 'Submit decision'}</button></div>
    </form>
  </section></div>
}
