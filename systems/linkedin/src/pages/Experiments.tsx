import { ArrowRight, CalendarClock, FlaskConical, Link2, Pencil, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge, DemoLabel, Field, Modal, PageHeader } from '../components/ui'
import type { ContentFormat, Experiment, ExperimentDecision, ExperimentStage } from '../domain/types'
import { createId, useAppState } from '../state/AppStateContext'

const stages: ExperimentStage[] = ['backlog', 'planned', 'drafting', 'approved', 'published', 'measuring', 'concluded']
const formats: ContentFormat[] = ['text', 'image', 'document', 'video', 'poll', 'article', 'link']
const titleCase = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
const slug = (value: string) => value.trim().replace(/\s+/g, '-')

const blankExperiment = (label: 'demo' | 'real'): Experiment => ({
  id: '', title: '', hypothesis: '', primaryVariable: '', controlledVariables: [], confounders: [], icpId: '', useCase: '', valueDelivered: '', format: 'text',
  sourceReferenceIds: [], researchPacketIds: [], assetBrief: '', contentPieceId: null, scheduledAt: null, metricCheckpoints: ['1h', '24h', '72h'],
  successThreshold: '', stopContinueRule: '', stage: 'backlog', decision: 'undecided', algorithmOutcome: '', audienceOutcome: '', audienceQualityOutcome: '',
  learning: '', nextExperimentId: null, label,
})

const nextStage = (stage: ExperimentStage) => stages[Math.min(stages.length - 1, stages.indexOf(stage) + 1)]

export function Experiments() {
  const { state, setState } = useAppState()
  const [editing, setEditing] = useState<Experiment | null>(null)

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editing) return
    const form = new FormData(event.currentTarget)
    const next: Experiment = {
      ...editing,
      id: editing.id || createId('experiment'),
      title: String(form.get('title')),
      hypothesis: String(form.get('hypothesis')),
      primaryVariable: String(form.get('primaryVariable')),
      controlledVariables: String(form.get('controlledVariables')).split(',').map((item) => item.trim()).filter(Boolean),
      confounders: String(form.get('confounders')).split(',').map((item) => item.trim()).filter(Boolean),
      icpId: String(form.get('icpId')),
      useCase: String(form.get('useCase')),
      valueDelivered: String(form.get('valueDelivered')),
      format: String(form.get('format')) as ContentFormat,
      stage: String(form.get('stage')) as ExperimentStage,
      scheduledAt: String(form.get('scheduledAt')) || null,
      successThreshold: String(form.get('successThreshold')),
      stopContinueRule: String(form.get('stopContinueRule')),
      assetBrief: String(form.get('assetBrief')),
      contentPieceId: String(form.get('contentPieceId')) || null,
      researchPacketIds: form.getAll('researchPacketIds').map(String),
      sourceReferenceIds: form.getAll('sourceReferenceIds').map(String),
      decision: String(form.get('decision')) as ExperimentDecision,
      algorithmOutcome: String(form.get('algorithmOutcome')),
      audienceOutcome: String(form.get('audienceOutcome')),
      audienceQualityOutcome: String(form.get('audienceQualityOutcome')),
      learning: String(form.get('learning')),
      nextExperimentId: String(form.get('nextExperimentId')) || null,
    }
    setState((current) => ({ ...current, experiments: editing.id ? current.experiments.map((item) => item.id === editing.id ? next : item) : [...current.experiments, next] }))
    setEditing(null)
  }

  const update = (id: string, patch: Partial<Experiment>) => setState((current) => ({
    ...current,
    experiments: current.experiments.map((experiment) => experiment.id === id ? { ...experiment, ...patch } : experiment),
  }))

  return (
    <div className="page page-wide experiments-page">
      <PageHeader eyebrow="Controlled learning" title="Experiments" description="Run one clear test at a time. Keep the variable, evidence, result, and next decision together." actions={<button className="button primary" onClick={() => setEditing(blankExperiment(state.workspaceMode))}><Plus size={16} /> New experiment</button>} />
      <div className="kanban" aria-label="Experiments by stage">
        {stages.map((stage) => {
          const experiments = state.experiments.filter((experiment) => experiment.stage === stage)
          return (
            <section className="kanban-column" key={stage}>
              <header><span>{titleCase(stage)}</span><Badge>{experiments.length}</Badge></header>
              <div className="kanban-cards">
                {experiments.map((experiment) => (
                  <article className="experiment-card" key={experiment.id} data-testid={`experiment-card-${slug(experiment.title)}`}>
                    <div className="experiment-card-top"><DemoLabel label={experiment.label} /><Badge tone={experiment.decision === 'scale' ? 'positive' : experiment.decision === 'kill' ? 'danger' : 'neutral'}>{titleCase(experiment.decision)}</Badge></div>
                    <span className="visually-hidden">{titleCase(experiment.stage)}</span>
                    <h3>{experiment.title}</h3>
                    <p>{experiment.hypothesis || 'Hypothesis not yet recorded.'}</p>
                    <dl className="card-metadata"><div><dt>Variable</dt><dd>{experiment.primaryVariable || 'Unknown'}</dd></div><div><dt>ICP</dt><dd>{state.icps.find((icp) => icp.id === experiment.icpId)?.name ?? 'Unknown'}</dd></div><div><dt>Value</dt><dd>{experiment.valueDelivered || 'Unknown'}</dd></div></dl>
                    {experiment.scheduledAt && <div className="scheduled-line"><CalendarClock size={13} /> {experiment.scheduledAt.slice(0, 16).replace('T', ' ')}</div>}
                    {(experiment.algorithmOutcome || experiment.audienceOutcome || experiment.audienceQualityOutcome) && <div className="outcome-dots"><span title={`Algorithm: ${experiment.algorithmOutcome || 'Unknown'}`} className={experiment.algorithmOutcome ? 'filled' : ''} /><span title={`Audience: ${experiment.audienceOutcome || 'Unknown'}`} className={experiment.audienceOutcome ? 'filled' : ''} /><span title={`ICP: ${experiment.audienceQualityOutcome || 'Unknown'}`} className={experiment.audienceQualityOutcome ? 'filled' : ''} /></div>}
                    <div className="card-actions"><button className="button ghost small" onClick={() => setEditing(experiment)}><Pencil size={13} /> Edit</button>{stage !== 'concluded' && <button className="button ghost small" onClick={() => update(experiment.id, { stage: nextStage(stage) })}>Move to {nextStage(stage).replace('_', ' ')} <ArrowRight size={13} /></button>}</div>
                    <div className="decision-row" aria-label={`Decision for ${experiment.title}`}>{(['scale', 'iterate', 'hold', 'kill'] as ExperimentDecision[]).map((decision) => <button key={decision} className={experiment.decision === decision ? 'active' : ''} onClick={() => update(experiment.id, { decision })}>{decision}</button>)}</div>
                  </article>
                ))}
                {experiments.length === 0 && <div className="kanban-empty">No experiments</div>}
              </div>
            </section>
          )
        })}
      </div>
      <div className="legend-row"><span><i className="outcome-key algorithm" /> Algorithm delivery</span><span><i className="outcome-key audience" /> Audience resonance</span><span><i className="outcome-key quality" /> ICP quality</span></div>
      {editing && (
        <Modal title={editing.id ? 'Edit experiment' : 'Create experiment'} onClose={() => setEditing(null)} wide>
          <form className="form-grid" onSubmit={save}>
            <Field label="Experiment title"><input name="title" aria-label="Experiment title" defaultValue={editing.title} required /></Field>
            <Field label="Stage"><select name="stage" aria-label="Stage" defaultValue={editing.stage}>{stages.map((stage) => <option key={stage} value={stage}>{titleCase(stage)}</option>)}</select></Field>
            <Field label="Hypothesis"><textarea name="hypothesis" aria-label="Hypothesis" defaultValue={editing.hypothesis} required rows={3} /></Field>
            <Field label="Primary variable"><input name="primaryVariable" defaultValue={editing.primaryVariable} /></Field>
            <Field label="Controlled variables" hint="Comma-separated"><input name="controlledVariables" defaultValue={editing.controlledVariables.join(', ')} /></Field>
            <Field label="Confounders" hint="Comma-separated"><input name="confounders" defaultValue={editing.confounders.join(', ')} /></Field>
            <Field label="ICP"><select name="icpId" defaultValue={editing.icpId}><option value="">Unknown</option>{state.icps.map((icp) => <option value={icp.id} key={icp.id}>{icp.name}</option>)}</select></Field>
            <Field label="Format"><select name="format" defaultValue={editing.format}>{formats.map((format) => <option key={format}>{format}</option>)}</select></Field>
            <Field label="Use case / problem"><input name="useCase" defaultValue={editing.useCase} /></Field>
            <Field label="Value delivered"><input name="valueDelivered" defaultValue={editing.valueDelivered} /></Field>
            <Field label="Schedule"><input name="scheduledAt" type="datetime-local" defaultValue={editing.scheduledAt?.slice(0, 16) ?? ''} /></Field>
            <Field label="Connected content"><select name="contentPieceId" defaultValue={editing.contentPieceId ?? ''}><option value="">Not linked</option>{state.contentPieces.map((piece) => <option key={piece.id} value={piece.id}>{piece.title}</option>)}</select></Field>
            <Field label="Success threshold"><input name="successThreshold" defaultValue={editing.successThreshold} /></Field>
            <Field label="Stop / continue rule"><textarea name="stopContinueRule" defaultValue={editing.stopContinueRule} /></Field>
            <Field label="Asset / image brief"><textarea name="assetBrief" defaultValue={editing.assetBrief} /></Field>
            <Field label="Decision"><select name="decision" defaultValue={editing.decision}><option value="undecided">Undecided</option><option value="scale">Scale</option><option value="iterate">Iterate</option><option value="hold">Hold</option><option value="kill">Kill</option></select></Field>
            <Field label="Next experiment"><select name="nextExperimentId" defaultValue={editing.nextExperimentId ?? ''}><option value="">Not linked</option>{state.experiments.filter((experiment) => experiment.id !== editing.id).map((experiment) => <option key={experiment.id} value={experiment.id}>{experiment.title}</option>)}</select></Field>
            <Field label="Algorithm outcome"><textarea name="algorithmOutcome" defaultValue={editing.algorithmOutcome} placeholder="Delivery, velocity, tail…" /></Field>
            <Field label="Audience outcome"><textarea name="audienceOutcome" defaultValue={editing.audienceOutcome} placeholder="Resonance and actions…" /></Field>
            <Field label="Audience-quality outcome"><textarea name="audienceQualityOutcome" defaultValue={editing.audienceQualityOutcome} placeholder="ICP match and qualified conversions…" /></Field>
            <Field label="Learning"><textarea name="learning" defaultValue={editing.learning} placeholder="What changes in the next experiment?" /></Field>
            <div className="multi-select-field"><span><Link2 size={14} /> Research packets</span>{state.researchPackets.map((packet) => <label key={packet.id}><input type="checkbox" name="researchPacketIds" value={packet.id} defaultChecked={editing.researchPacketIds.includes(packet.id)} />{packet.question}</label>)}</div>
            <div className="multi-select-field"><span><Link2 size={14} /> Explicit sources / references</span>{[...state.knowledge, ...state.workingContent].map((source) => <label key={source.id}><input type="checkbox" name="sourceReferenceIds" value={source.id} defaultChecked={editing.sourceReferenceIds.includes(source.id)} />{'title' in source ? source.title : source.authorLabel}</label>)}</div>
            <div className="modal-actions"><button className="button ghost" type="button" onClick={() => setEditing(null)}>Cancel</button><button className="button primary" type="submit">{editing.id ? 'Save experiment' : 'Create experiment'}</button></div>
          </form>
        </Modal>
      )}
    </div>
  )
}
