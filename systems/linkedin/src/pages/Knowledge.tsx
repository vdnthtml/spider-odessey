import { BrainCircuit, Check, Download, FileCheck2, MessageSquareText, Pencil, Plus, RefreshCw, ShieldAlert, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Badge, DemoLabel, Field, Meter, Modal, PageHeader, Panel } from '../components/ui'
import { answerInterview } from '../domain/personalBrand'
import { importOwnerDecisionPacketIntoState } from '../domain/ownerDecisionImport'
import { importOwnerVoicePacket, importOwnerVoicePacketIntoState } from '../domain/ownerVoiceImport'
import { isKnowledgeSourceApproved, isKnowledgeSourceContentEligible, removeKnowledgeSource, saveKnowledgeSource, setKnowledgeSourceApproval } from '../domain/sourceApproval'
import type { KnowledgeItem, KnowledgeKind } from '../domain/types'
import { createId, useAppState } from '../state/AppStateContext'

const kinds: Array<{ kind: KnowledgeKind; label: string; icon: typeof BrainCircuit }> = [
  { kind: 'raw_thought', label: 'Raw thoughts', icon: BrainCircuit }, { kind: 'voice_principle', label: 'Voice', icon: MessageSquareText },
  { kind: 'proof', label: 'Proof & scars', icon: FileCheck2 }, { kind: 'claim_allowed', label: 'Safe claims', icon: Sparkles },
  { kind: 'claim_banned', label: 'Banned / proof-gated', icon: ShieldAlert }, { kind: 'feedback_decision', label: 'Feedback memory', icon: MessageSquareText },
]

const blankKnowledge = (label: 'demo' | 'real'): KnowledgeItem => ({ id: '', kind: 'raw_thought', title: '', body: '', sourceUrl: '', proofStatus: 'not_applicable', label, sourceOrigin: 'manual', contentApproved: true, contentApprovedAt: new Date().toISOString() })

export function Knowledge() {
  const { state, setState } = useAppState()
  const [filter, setFilter] = useState<'all' | KnowledgeKind>('all')
  const [editing, setEditing] = useState<KnowledgeItem | null>(null)
  const firstOpen = state.interviewQuestions.find((item) => !item.answer)?.id ?? state.interviewQuestions[0]?.id ?? ''
  const [questionId, setQuestionId] = useState(firstOpen)
  const question = state.interviewQuestions.find((item) => item.id === questionId)
  const [answer, setAnswer] = useState(question?.answer ?? '')
  const [importMessage, setImportMessage] = useState('')
  const [importing, setImporting] = useState(false)
  const [decisionImportMessage, setDecisionImportMessage] = useState('')
  const [importingDecisions, setImportingDecisions] = useState(false)
  const answered = state.interviewQuestions.filter((item) => item.answer).length
  const ownerAnswers = state.knowledge.filter((item) => item.sourceOrigin === 'owner_voice_packet')
  const approvedOwnerAnswers = ownerAnswers.filter(isKnowledgeSourceApproved).length
  const answeredDecisions = state.ownerDecisions.filter((item) => item.answer !== null).length

  const dimensions = useMemo(() => [...new Set(state.interviewQuestions.map((item) => item.dimension))], [state.interviewQuestions])
  const visible = state.knowledge.filter((item) => filter === 'all' || item.kind === filter)

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editing) return
    const form = new FormData(event.currentTarget)
    const next: KnowledgeItem = { ...editing, id: editing.id || createId('knowledge'), kind: String(form.get('kind')) as KnowledgeKind, title: String(form.get('title')), body: String(form.get('body')), sourceUrl: String(form.get('sourceUrl')), proofStatus: String(form.get('proofStatus')) as KnowledgeItem['proofStatus'] }
    setState((current) => saveKnowledgeSource(current, next))
    setEditing(null)
  }

  const saveAnswer = () => {
    if (!question || !answer.trim()) return
    setState((current) => answerInterview(current, question.id, answer))
    const next = state.interviewQuestions.find((item) => !item.answer && item.id !== question.id)
    if (next) { setQuestionId(next.id); setAnswer(next.answer ?? '') }
  }

  const chooseQuestion = (id: string) => { const next = state.interviewQuestions.find((item) => item.id === id); setQuestionId(id); setAnswer(next?.answer ?? '') }
  const remove = (id: string) => { if (window.confirm('Delete this source record? Linked unpublished posts will require approval again.')) setState((current) => removeKnowledgeSource(current, id)) }
  const importOwnerAnswers = async () => {
    setImporting(true)
    setImportMessage('')
    try {
      const response = await fetch('/api/owner-voice/latest')
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || `Owner voice import failed with ${response.status}.`)
      const validation = importOwnerVoicePacket([], payload)
      if (!validation.ok) throw new Error(validation.errors.join(' '))
      setState((current) => {
        const result = importOwnerVoicePacketIntoState(current, payload)
        return result.ok ? { ...result.state, workspaceMode: 'real' } : current
      })
      setImportMessage('Imported the canonical 44-answer bank against the latest workspace state. Nothing was approved automatically.')
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : 'Owner voice packet could not be imported.')
    } finally {
      setImporting(false)
    }
  }
  const importOwnerDecisions = async () => {
    setImportingDecisions(true)
    setDecisionImportMessage('')
    try {
      const response = await fetch('/api/owner-decisions/latest')
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || `Owner decision import failed with ${response.status}.`)
      let message = ''
      setState((current) => {
        const result = importOwnerDecisionPacketIntoState(current, payload)
        if (!result.ok) { message = result.errors.join(' '); return current }
        message = `Synced ${result.decisions.filter((item) => item.answer !== null).length} explicit answers and preserved ${result.decisions.filter((item) => item.answer === null).length} unresolved questions.`
        return { ...result.state, workspaceMode: 'real' }
      })
      setDecisionImportMessage(message || 'Owner decision packet could not be imported.')
    } catch (error) {
      setDecisionImportMessage(error instanceof Error ? error.message : 'Owner decision packet could not be imported.')
    } finally {
      setImportingDecisions(false)
    }
  }
  const setContentApproval = (id: string, approved: boolean) => setState((current) => setKnowledgeSourceApproval(current, id, approved))

  return <div className="page">
    <PageHeader eyebrow="Explicit source memory" title="Sources" description="Your answered owner bank, stories, beliefs and proof. Importing makes them visible; approval makes selected answers eligible for content." actions={<button className="button primary" onClick={() => setEditing(blankKnowledge(state.workspaceMode))}><Plus size={16} /> Add source</button>} />
    <Panel className="owner-answer-bank">
      <div className="section-heading"><div><span className="eyebrow">Dystopia → website handoff</span><h2>Your answered 44</h2><p>This is the owner bank you already completed. It remains separate from the different in-app interview below, so no answer is falsely mapped.</p></div><div className="owner-answer-counts"><Badge tone={ownerAnswers.length === 44 ? 'positive' : 'warning'}>{ownerAnswers.length}/44 imported</Badge><Badge tone={approvedOwnerAnswers ? 'accent' : 'neutral'}>{approvedOwnerAnswers} approved for content</Badge></div></div>
      <div className="owner-answer-actions"><button className="button primary" disabled={importing} onClick={importOwnerAnswers}><Download size={15} /> {importing ? 'Importing…' : 'Import my 44 answers'}</button><span>Every imported answer requires an explicit owner yes/no decision before content use. Approval allows route generation only; publication still requires separate final approval.</span></div>
      {importMessage && <div className="brain-boundary"><Check size={18} /><div><strong>Source-bank receipt</strong><span>{importMessage}</span></div></div>}
    </Panel>
    <Panel className="owner-decision-bank">
      <div className="section-heading"><div><span className="eyebrow">Owner-maintained workbook → website</span><h2>Yes / no decision ledger</h2><p>Only explicit answers are treated as decisions. Unanswered rows stay visible and unresolved; they never become permission by inference.</p></div><div className="owner-answer-counts"><Badge tone={state.ownerDecisions.length === 27 ? 'positive' : 'warning'}>{state.ownerDecisions.length ? `${answeredDecisions}/27 answered` : '0/27 decisions synced'}</Badge>{state.ownerDecisions.length > 0 && <Badge tone={state.ownerDecisions.length - answeredDecisions ? 'warning' : 'positive'}>{state.ownerDecisions.length - answeredDecisions} unresolved</Badge>}</div></div>
      <div className="owner-answer-actions"><button className="button primary" disabled={importingDecisions} onClick={importOwnerDecisions}><RefreshCw size={15} /> {importingDecisions ? 'Syncing…' : 'Sync yes/no ledger'}</button><span>Sync the canonical owner ledger. Answer values are explicit permissions or operating decisions; they do not replace per-post final approval.</span></div>
      {decisionImportMessage && <div className="brain-boundary"><Check size={18} /><div><strong>Decision-ledger receipt</strong><span>{decisionImportMessage}</span></div></div>}
      {state.ownerDecisions.length > 0 && <div className="owner-decision-list">{state.ownerDecisions.map((item) => <div className={`owner-decision-row ${item.answer ? 'answered' : 'unresolved'}`} key={item.id}><div className="owner-decision-id"><strong>{item.questionId}</strong><small>{item.category}</small></div><div><strong>{item.question}</strong><small>{item.answer ? item.consequence : item.whyNeeded} · {item.policyEnforcement === 'executable' ? 'machine-enforced P02' : item.policyEnforcement === 'informational' ? 'informational only' : 'unresolved; no policy effect'}</small></div><Badge tone={item.answer === 'YES' ? 'positive' : item.answer === 'NO' ? 'danger' : 'neutral'}>{item.answer ?? 'UNRESOLVED'}</Badge></div>)}</div>}
    </Panel>
    <Panel className="interview-lab">
      <div className="section-heading"><div><span className="eyebrow">Thinking and voice model</span><h2>Interview Vedant</h2><p>Stories, decisions, worldview, ambition, proof and language—not a content-template questionnaire.</p></div><Badge tone={answered === state.interviewQuestions.length ? 'positive' : 'accent'}>{answered}/{state.interviewQuestions.length} answered</Badge></div>
      <Meter value={state.interviewQuestions.length ? answered / state.interviewQuestions.length : 0} />
      <div className="interview-layout">
        <div className="interview-question-list">{state.interviewQuestions.map((item) => <button key={item.id} className={item.id === questionId ? 'active' : ''} onClick={() => chooseQuestion(item.id)}><span>{item.answer ? <Check size={13} /> : item.id.replace('interview-', '')}</span><div><strong>{item.dimension}</strong><small>{item.prompt}</small></div></button>)}</div>
        {question && <div className="interview-answer"><span className="eyebrow">{question.dimension}</span><h3>{question.prompt}</h3><textarea aria-label="Interview answer" rows={12} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Answer as a voice note in text. Use specifics, contradictions and real details." /><div className="interview-actions"><small>{dimensions.length} dimensions · answer remains editable</small><button className="button primary" disabled={!answer.trim()} onClick={saveAnswer}>Save to Vedant Brain</button></div></div>}
      </div>
    </Panel>
    <div className="brain-boundary"><BrainCircuit size={18} /><div><strong>User-entered thinking only</strong><span>Generated drafts never become your beliefs. Interview answers and explicit records are the source of truth.</span></div></div>
    <div className="knowledge-tabs"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All <Badge>{state.knowledge.length}</Badge></button>{kinds.map(({ kind, label, icon: Icon }) => <button key={kind} className={filter === kind ? 'active' : ''} onClick={() => setFilter(kind)}><Icon size={14} /> {label} <Badge>{state.knowledge.filter((item) => item.kind === kind).length}</Badge></button>)}</div>
    <div className="knowledge-grid">{visible.map((item) => { const meta = kinds.find((kind) => kind.kind === item.kind)!; const Icon = meta.icon; const links = state.contentPieces.filter((piece) => piece.sourceMaterialIds.includes(item.id)).length + state.experiments.filter((experiment) => experiment.sourceReferenceIds.includes(item.id)).length; const contentApproved = isKnowledgeSourceApproved(item); const contentEligible = isKnowledgeSourceContentEligible(item); return <Panel key={item.id} className={`knowledge-card knowledge-${item.kind}`}><div className="knowledge-card-top"><span className="knowledge-icon"><Icon size={16} /></span><DemoLabel label={item.label} /><Badge tone={contentEligible ? 'positive' : 'warning'}>{contentEligible ? 'content eligible' : contentApproved ? 'proof required' : 'approval required'}</Badge><Badge tone={item.proofStatus === 'verified' ? 'positive' : item.proofStatus === 'requires_proof' ? 'warning' : 'neutral'}>{item.proofStatus.replaceAll('_', ' ')}</Badge></div><span className="eyebrow">{meta.label}{item.privacyClass ? ` · ${item.privacyClass.replaceAll('_', ' ')}` : ''}</span><h3>{item.title}</h3><p>{item.body}</p>{item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">Open source</a>}{item.sourceOrigin === 'owner_voice_packet' && <button className={`button small ${contentApproved ? 'ghost' : ''}`} aria-label={`${contentApproved ? 'Revoke' : 'Approve'} ${item.title}`} onClick={() => setContentApproval(item.id, !contentApproved)}>{contentApproved ? 'Revoke content approval' : 'Approve for content'}</button>}<div className="knowledge-footer"><span>{links} linked records</span><div><button className="icon-button" aria-label={`Edit ${item.title}`} onClick={() => setEditing(item)}><Pencil size={13} /></button><button className="icon-button danger" aria-label={`Delete ${item.title}`} onClick={() => remove(item.id)}><Trash2 size={13} /></button></div></div></Panel>})}</div>
    {editing && <Modal title={editing.id ? 'Edit source record' : 'Add source record'} onClose={() => setEditing(null)}><form className="form-grid one-column" onSubmit={save}><Field label="Record type"><select name="kind" defaultValue={editing.kind}>{kinds.map(({ kind, label }) => <option value={kind} key={kind}>{label}</option>)}</select></Field><Field label="Title"><input name="title" defaultValue={editing.title} required /></Field><Field label="Explicit source material / note"><textarea name="body" defaultValue={editing.body} rows={7} required /></Field><Field label="Source URL"><input name="sourceUrl" type="url" defaultValue={editing.sourceUrl} /></Field><Field label="Proof status"><select name="proofStatus" defaultValue={editing.proofStatus}><option value="not_applicable">Not applicable</option><option value="verified">Verified</option><option value="requires_proof">Requires proof</option></select></Field><div className="modal-actions"><button type="button" className="button ghost" onClick={() => setEditing(null)}>Cancel</button><button type="submit" className="button primary">Save source</button></div></form></Modal>}
  </div>
}
