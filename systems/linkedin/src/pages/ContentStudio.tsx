import {
  AlertTriangle, ArrowRight, Bot, Check, Clipboard, Clock3, FileCheck2, FileText,
  ImagePlus, Layers3, Link2, Plus, RefreshCw, Save, Send, ShieldCheck, Sparkles,
  Trash2, UserRound, WandSparkles,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge, Field, Modal, PageHeader, Panel, formatNumber } from '../components/ui'
import { deriveContentPatterns, patternPerformance } from '../domain/contentGraph'
import { deleteMediaBlob, getMediaBlob, putMediaBlob } from '../domain/mediaStore'
import { buildStudioAssetSpec } from '../domain/studioAssets'
import { markContentPosted } from '../domain/linkedinTracking'
import { approvalBlockers, contentApprovalDigest, generateCandidateBatch, selectChampion } from '../domain/personalBrand'
import { isKnowledgeSourceContentEligible } from '../domain/sourceApproval'
import { applyHumanization, assessHumanity, assessValue, buildContentRewardMap, buildCtaOptions, classifyComment, generateHookOptions, proposeHumanization } from '../domain/contentJudgment'
import { approveExactPublication } from '../domain/ownerPolicy'
import { claimGroundingBlockers } from '../domain/claimGrounding'
import { sha256Hex } from '../domain/digest'
import type { AppState, AudienceReaction, CandidateBatch, ContentPattern, ContentPiece, FunnelStage, MediaAsset, WorkingContentExample } from '../domain/types'
import { ALGORITHM_OPERATING_MODEL, buildContentValuePath } from '../domain/valuePath'
import { createId, useAppState } from '../state/AppStateContext'

const titleCase = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
const reactionTypes: AudienceReaction['reactionType'][] = ['asks', 'requests_artifact', 'shares_experience', 'disagrees', 'agrees', 'converts', 'irrelevant', 'unknown']
const conversionEvents: Array<NonNullable<AudienceReaction['conversionEvent']>> = ['profile_view', 'follow', 'dm', 'repository_visit', 'application_recruiter_signal', 'founder_operator_conversation', 'collaboration_request', 'other']

function StoredImage({ asset }: { asset: MediaAsset }) {
  const [source, setSource] = useState('')
  useEffect(() => {
    let objectUrl = ''
    getMediaBlob(asset.id).then((blob) => { if (blob) { objectUrl = URL.createObjectURL(blob); setSource(objectUrl) } })
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [asset.id])
  return source ? <img src={source} alt={asset.name} /> : <div className="content-image-loading">Loading image…</div>
}

const blankPost = (state: AppState): ContentPiece => ({
  id: createId('content'), title: 'Untitled post', personaId: state.personas[0]?.id, narrative: '', patternIds: [], draft: '', finalCopy: '',
  sourceMaterialIds: [], icpId: state.icps[0]?.id ?? '', valuePropositionId: state.valuePropositions[0]?.id ?? '',
  format: 'text', imageReferences: [], assetBrief: '', claimChecks: [], feedback: '', approvalStatus: 'draft', approvalAuditNote: '',
  scheduledAt: null, publishedAt: null, publicPostUrl: '', label: state.workspaceMode, trackingStatus: 'not_posted', lastTrackedAt: null, nextTrackingAt: null,
  funnelStage: 'mofu', brandPillarId: state.brandPillars[0]?.id ?? '', distributionGoal: '', candidateBatchId: null, archetype: null, candidateStatus: 'standalone', championScore: null, formatRationale: '',
})

export function ContentStudio() {
  const { state, setState } = useAppState()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedId = searchParams.get('post')
  const initialId = requestedId && state.contentPieces.some((piece) => piece.id === requestedId) ? requestedId : state.contentPieces[0]?.id ?? ''
  const [selectedId, setSelectedId] = useState(initialId)
  const selected = state.contentPieces.find((piece) => piece.id === selectedId) ?? state.contentPieces[0]
  const [form, setForm] = useState<ContentPiece | null>(selected ?? null)
  const [copied, setCopied] = useState(false)
  const [creating, setCreating] = useState(false)
  const [generatingBatch, setGeneratingBatch] = useState(false)
  const [editingSources, setEditingSources] = useState(false)
  const [commentInput, setCommentInput] = useState('')
  const [commentMessage, setCommentMessage] = useState('')
  const [humanizationMessage, setHumanizationMessage] = useState('')
  const [confirmingPosted, setConfirmingPosted] = useState(false)
  const [postIdentityError, setPostIdentityError] = useState('')
  const [assetSpecCopied, setAssetSpecCopied] = useState(false)
  const patterns = useMemo(() => deriveContentPatterns(state), [state])
  const valuePath = useMemo(() => form ? buildContentValuePath(state, form) : null, [form, state])
  const assetSpec = useMemo(() => form ? buildStudioAssetSpec(state, form) : null, [form, state])

  useEffect(() => {
    if (requestedId && state.contentPieces.some((piece) => piece.id === requestedId) && requestedId !== selectedId) setSelectedId(requestedId)
  }, [requestedId, selectedId, state.contentPieces])
  useEffect(() => { setForm(selected ?? null); setCopied(false); setAssetSpecCopied(false) }, [selected])

  const blockers = useMemo(() => form ? approvalBlockers(state, form) : [], [form, state])
  const selectedExperimentId = state.experiments.find((item) => item.contentPieceId === form?.id)?.id ?? null
  const postReactions = state.audienceReactions.filter((reaction) => reaction.postId === form?.id || (!reaction.postId && selectedExperimentId && reaction.experimentId === selectedExperimentId))

  const activeBatch = form?.candidateBatchId ? state.candidateBatches.find((batch) => batch.id === form.candidateBatchId) : state.candidateBatches.at(-1)
  const batchCandidates = activeBatch ? activeBatch.candidateIds.map((id) => state.contentPieces.find((piece) => piece.id === id)).filter((piece): piece is ContentPiece => Boolean(piece)) : []
  const recommendedCandidateId = batchCandidates.slice().sort((a, b) => (b.championScore?.total ?? 0) - (a.championScore?.total ?? 0))[0]?.id
  const selectedChampion = activeBatch?.championId ? batchCandidates.find((candidate) => candidate.id === activeBatch.championId) : null

  const choosePost = (id: string) => { setSelectedId(id); setSearchParams({ post: id }, { replace: true }) }

  if (!form) return <div className="page"><PageHeader eyebrow="Human review surface" title="Content Studio" description="No posts yet." actions={<button className="button primary" onClick={() => setCreating(true)}><Plus size={15} /> New post</button>} />{creating && <CreatePostModal state={state} patterns={patterns} onClose={() => setCreating(false)} onCreate={(post) => { setState((current) => ({ ...current, contentPieces: [...current.contentPieces, post] })); choosePost(post.id); setCreating(false) }} />}</div>
  const path = valuePath ?? buildContentValuePath(state, form)

  const contentAssets = state.mediaAssets.filter((asset) => asset.resourceId === form.id && asset.kind === 'image')
  const generatedImages = form.imageReferences.filter((reference) => !reference.startsWith('local-media:'))
  const attachedPatterns = patterns.filter((pattern) => form.patternIds?.includes(pattern.id))
  const connectedPatterns = attachedPatterns.length ? attachedPatterns : patterns.filter((pattern) => pattern.contentPieceIds.includes(form.id))
  const connectedSources = state.workingContent.filter((resource) => form.sourceMaterialIds.includes(resource.id))
  const connectedKnowledge = state.knowledge.filter((item) => form.sourceMaterialIds.includes(item.id))
  const latestMeasurement = state.measurements.filter((measurement) => measurement.postId === form.id).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0]
  const rewardMap = buildContentRewardMap(state)
  const judgmentText = form.finalCopy.trim() || form.draft
  const valueAssessment = assessValue({ sources: connectedKnowledge, reference: connectedSources[0], promisedValue: form.distributionGoal || state.valuePropositions.find((item) => item.id === form.valuePropositionId)?.promise || '', draft: judgmentText })
  const humanityAssessment = assessHumanity(judgmentText)
  const hookOptions = connectedSources[0] && connectedKnowledge.length ? generateHookOptions({ reference: connectedSources[0], sources: connectedKnowledge, promisedValue: form.distributionGoal || 'a useful next decision' }) : []
  const ctaOptions = buildCtaOptions(form.funnelStage ?? 'mofu', form.distributionGoal || 'a useful next decision')

  const persist = (patch: Partial<ContentPiece> = {}) => {
    const next = { ...form, ...patch }
    const changedAfterApproval = form.approvalStatus === 'approved' && !form.publishedAt && selected && [
      selected.title !== next.title, selected.personaId !== next.personaId, selected.icpId !== next.icpId,
      selected.valuePropositionId !== next.valuePropositionId,
      selected.funnelStage !== next.funnelStage, selected.brandPillarId !== next.brandPillarId,
      selected.narrative !== next.narrative, selected.finalCopy !== next.finalCopy,
      selected.imageReferences.join('|') !== next.imageReferences.join('|'),
      [...selected.sourceMaterialIds].sort().join('|') !== [...next.sourceMaterialIds].sort().join('|'),
    ].some(Boolean)
    if (changedAfterApproval) { next.approvalStatus = 'ready'; next.approvalAuditNote = 'P02 approval cleared because exact text or asset inputs changed.'; next.contentApprovalDigest = null; next.publicationApproval = null }
    setForm(next)
    setState((current) => ({ ...current, contentPieces: current.contentPieces.map((piece) => piece.id === next.id ? next : piece) }))
  }

  const applyHook = (hook: ReturnType<typeof generateHookOptions>[number]) => {
    const paragraphs = (form.finalCopy.trim() || form.draft).split(/\n\n+/)
    paragraphs[0] = hook.text
    if (paragraphs.length > 1) paragraphs[1] = hook.retentionBridge
    else paragraphs.push(hook.retentionBridge)
    persist({ finalCopy: paragraphs.join('\n\n'), hookText: hook.text, hookMechanism: hook.mechanism, retentionBridge: hook.retentionBridge })
  }

  const applyCta = (cta: ReturnType<typeof buildCtaOptions>[number]) => {
    let base = (form.finalCopy.trim() || form.draft).trim()
    if (form.ctaText && base.endsWith(form.ctaText)) base = base.slice(0, -form.ctaText.length).trim()
    persist({ finalCopy: [base, cta.text].filter(Boolean).join('\n\n'), ctaText: cta.text, ctaIntent: cta.intent })
  }

  const humanizeFinal = () => {
    const proposal = proposeHumanization(form, state)
    if (!proposal.retention.passed) {
      setHumanizationMessage(`Blocked: ${proposal.retention.missingAnchorIds.length} retained anchors or ${proposal.retention.changedNumbers.length} numbers would be lost.`)
      return
    }
    const next = applyHumanization(form, proposal)
    persist({ finalCopy: next.finalCopy, humanizationProposal: proposal, humanityScore: next.humanityScore, humanityTells: next.humanityTells })
    setHumanizationMessage(`${proposal.changes.length} AI-scaffolding changes applied; hook, CTA and every number passed retention audit.`)
  }

  const importVisibleComments = () => {
    const lines = [...new Set(commentInput.split(/\n+/).map((line) => line.trim()).filter(Boolean))]
    if (!lines.length) { setCommentMessage('Paste one owner-visible comment per line.'); return }
    const experimentId = selectedExperimentId
    const existing = new Set(state.audienceReactions.map((item) => `${item.postId ?? ''}:${item.publicInteraction.trim().toLowerCase()}`))
    const additions = lines.filter((line) => !existing.has(`${form.id}:${line.toLowerCase()}`)).map((line) => {
      const result = classifyComment(line)
      return { id: createId('comment-learning'), postId: form.id, experimentId, publicInteraction: line, reactionType: result.reactionType, icpMatch: 'unknown' as const, publicContextNote: `${result.evidence} Classification confidence: ${result.confidence}. Owner-supplied visible comment; no LinkedIn scrape.`, conversionEvent: null, userEnteredValue: line, capturedAt: new Date().toISOString(), provenance: 'owner_paste' as const, ownerAuthored: false, reviewedAt: null, label: state.workspaceMode }
    })
    setState((current) => ({ ...current, audienceReactions: [...current.audienceReactions, ...additions] }))
    setCommentInput('')
    setCommentMessage(`${additions.length} new comment${additions.length === 1 ? '' : 's'} retained for account-local learning.`)
  }

  const reviewReaction = (reactionId: string, patch: Partial<AudienceReaction>) => {
    const reviewedAt = new Date().toISOString()
    setState((current) => ({ ...current, audienceReactions: current.audienceReactions.map((reaction) => reaction.id === reactionId ? { ...reaction, ...patch, reviewedAt } : reaction) }))
  }

  const saveSources = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const sourceMaterialIds = new FormData(event.currentTarget).getAll('sourceId').map(String)
    persist({ sourceMaterialIds })
    setEditingSources(false)
  }

  const approve = () => {
    if (blockers.length) return
    const approvedAt = new Date().toISOString()
    const approved = approveExactPublication(state, form, 'Vedant Swami', approvedAt)
    persist({ ...approved, contentApprovalDigest: contentApprovalDigest(state, approved) })
  }
  const copy = async () => { await navigator.clipboard.writeText(form.finalCopy); setCopied(true) }

  const addImage = async (file: File | undefined) => {
    if (!file) return
    const id = createId('content-image')
    const contentSha256 = sha256Hex(new Uint8Array(await file.arrayBuffer()))
    await putMediaBlob(id, file)
    const asset: MediaAsset = { id, resourceId: form.id, name: file.name, mimeType: file.type || 'image/*', kind: 'image', size: file.size, contentSha256, createdAt: new Date().toISOString() }
    const next = { ...form, imageReferences: [...form.imageReferences, `local-media:${id}`], approvalStatus: form.approvalStatus === 'approved' ? 'ready' as const : form.approvalStatus, contentApprovalDigest: form.approvalStatus === 'approved' ? null : form.contentApprovalDigest, publicationApproval: form.approvalStatus === 'approved' ? null : form.publicationApproval }
    setForm(next)
    setState((current) => ({ ...current, mediaAssets: [...current.mediaAssets, asset], contentPieces: current.contentPieces.map((piece) => piece.id === next.id ? next : piece) }))
  }

  const removeStoredImage = async (asset: MediaAsset) => {
    await deleteMediaBlob(asset.id)
    const next = { ...form, imageReferences: form.imageReferences.filter((reference) => reference !== `local-media:${asset.id}`), approvalStatus: form.approvalStatus === 'approved' ? 'ready' as const : form.approvalStatus, contentApprovalDigest: form.approvalStatus === 'approved' ? null : form.contentApprovalDigest, publicationApproval: form.approvalStatus === 'approved' ? null : form.publicationApproval }
    setForm(next)
    setState((current) => ({ ...current, mediaAssets: current.mediaAssets.filter((item) => item.id !== asset.id), contentPieces: current.contentPieces.map((piece) => piece.id === next.id ? next : piece) }))
  }

  const removeGeneratedImage = (reference: string) => persist({ imageReferences: form.imageReferences.filter((item) => item !== reference) })
  const confirmPosted = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    try {
      const nextState = markContentPosted(state, form.id, { publicPostUrl: String(data.get('publicPostUrl')), publishedAt: String(data.get('publishedAt')), linkedinPostUrn: String(data.get('linkedinPostUrn')) || undefined })
      setState(nextState)
      setForm(nextState.contentPieces.find((piece) => piece.id === form.id) ?? form)
      setPostIdentityError('')
      setConfirmingPosted(false)
    } catch (error) {
      setPostIdentityError(error instanceof Error ? error.message : 'Published identity could not be recorded.')
    }
  }
  const deleteDraft = () => {
    if (form.publishedAt || !window.confirm(`Delete “${form.title}”? Its local draft, graph link and schedule mapping will be removed. This cannot be undone.`)) return
    const remaining = state.contentPieces.filter((piece) => piece.id !== form.id)
    setState((current) => ({ ...current, contentPieces: remaining, contentPatterns: current.contentPatterns.map((pattern) => ({ ...pattern, contentPieceIds: pattern.contentPieceIds.filter((id) => id !== form.id) })), schedule: current.schedule.map((item) => item.contentPieceId === form.id ? { ...item, contentPieceId: null } : item), experiments: current.experiments.map((item) => item.contentPieceId === form.id ? { ...item, contentPieceId: null } : item) }))
    choosePost(remaining[0]?.id ?? '')
  }

  const trackingTone = form.trackingStatus === 'tracking' ? 'positive' : form.trackingStatus === 'awaiting_connection' ? 'warning' : 'neutral'
  const persona = state.personas.find((item) => item.id === form.personaId)
  const audience = state.icps.find((item) => item.id === form.icpId)
  const status = form.publishedAt ? 'posted' : form.approvalStatus

  return <div className="page studio-page studio-page-v2">
    <PageHeader eyebrow="Writing workspace" title="Content Studio" description="Create three materially different routes, choose one, and spend the effort on proof and production quality." actions={<><button className="button primary" onClick={() => setGeneratingBatch(true)}><WandSparkles size={15} /> Generate 3 routes</button><Badge tone={form.publishedAt ? trackingTone : form.approvalStatus === 'approved' ? 'positive' : 'neutral'}>{form.publishedAt ? titleCase(form.trackingStatus ?? 'posted') : titleCase(form.approvalStatus)}</Badge></>} />

    <Panel className="reward-map-panel"><div className="section-heading"><div><span className="eyebrow">Evidence tiers, not algorithm folklore</span><h2>LinkedIn Content Reward Map</h2><p>Platform disclosure → live references → your account. A lower tier never pretends to be a higher one.</p></div><Badge tone={rewardMap.accountSignals.status === 'observed' ? 'positive' : 'warning'}>{rewardMap.accountSignals.measuredPostCount} measured posts</Badge></div><div className="reward-map-grid"><article><span>1 · Verified platform behavior</span><strong>Semantic fit + predicted response</strong><ul>{rewardMap.platform.verified.map((item) => <li key={item}>{item}</li>)}</ul></article><article><span>2 · Reference market evidence</span><strong>{rewardMap.referenceSignals.length} REAL mechanisms retained</strong>{rewardMap.referenceSignals.length ? <ul>{rewardMap.referenceSignals.slice(0, 3).map((item) => <li key={item.id}>{item.hook || item.mechanism} · {item.format}</li>)}</ul> : <p>No owner-approved references yet. DEMO examples are excluded.</p>}</article><article><span>3 · Vedant account proof</span><strong>n={rewardMap.accountSignals.sampleSize} latest post outcomes</strong><p>{rewardMap.accountSignals.snapshotCount} eligible snapshots. {rewardMap.accountSignals.caveat}</p></article></div><small className="reward-boundary">{rewardMap.platform.boundary}</small></Panel>

    {activeBatch && <Panel className="champion-lab">
      <div className="section-heading"><div><span className="eyebrow">Candidate Lab · human selection required</span><h2>Champion Lab</h2><p>{batchCandidates.length} distinct mechanisms from one reference. Perspective, hook, CTA and delivery must actually vary.</p></div><Badge tone={activeBatch.championId ? 'positive' : 'warning'}>{activeBatch.championId ? 'Champion selected' : 'Decision required'}</Badge></div>
      {selectedChampion && <section className="champion-focus"><div><span className="eyebrow">Selected champion · shown in full</span><h3>{selectedChampion.hookText || selectedChampion.title}</h3><p>{selectedChampion.retentionBridge}</p><div className="champion-focus-tags"><Badge tone="positive">{selectedChampion.funnelStage?.toUpperCase()}</Badge><Badge>{titleCase(selectedChampion.perspective ?? 'operator')}</Badge><Badge>{titleCase(selectedChampion.deliveryStyle ?? selectedChampion.format)}</Badge><Badge>{titleCase(selectedChampion.ctaIntent ?? 'none')}</Badge></div></div><div><strong>{selectedChampion.championScore?.normalizedTotal ?? selectedChampion.championScore?.total ?? 0}/100 provisional legacy heuristic</strong><small>Raw {selectedChampion.championScore?.rawTotal ?? 0} · Value {selectedChampion.valueScore ?? 0} · Humanity lint {selectedChampion.humanityScore ?? 0} · non-authoritative</small><button className="button primary small" onClick={() => choosePost(selectedChampion.id)}>Open champion</button></div></section>}
      <div className="champion-grid">{batchCandidates.map((candidate) => <article className={`champion-card ${candidate.id === activeBatch.championId ? 'selected' : ''} ${candidate.id === recommendedCandidateId ? 'recommended' : ''}`} key={candidate.id}><div><Badge tone={candidate.id === activeBatch.championId ? 'positive' : candidate.id === recommendedCandidateId ? 'accent' : 'neutral'}>{candidate.id === activeBatch.championId ? 'Champion' : candidate.id === recommendedCandidateId ? 'Recommended' : 'Candidate'}</Badge><Badge>{candidate.funnelStage?.toUpperCase()}</Badge></div><h3>{titleCase(candidate.archetype ?? 'candidate')}</h3><blockquote>{candidate.hookText || candidate.draft.split('\n')[0]}</blockquote><p>{candidate.distributionGoal}</p><dl><div><dt>Readiness</dt><dd>{candidate.championScore?.total ?? 0}/100</dd></div><div><dt>Value</dt><dd>{candidate.valueScore ?? 0}</dd></div><div><dt>Humanity</dt><dd>{candidate.humanityScore ?? 0}</dd></div></dl><small>{candidate.formatRationale}</small><em>{candidate.ctaText ? `CTA: ${candidate.ctaText}` : 'No CTA by design.'}</em>{candidate.championScore?.missingEvidence.length ? <em>{candidate.championScore.missingEvidence.slice(0, 2).join(' · ')}</em> : <em>Source path complete; account evidence still decides.</em>}<div className="card-actions"><button className="button ghost small" onClick={() => choosePost(candidate.id)}>Open candidate</button><button className="button small" disabled={candidate.id === activeBatch.championId} onClick={() => { setState((current) => selectChampion(current, activeBatch.id, candidate.id)); choosePost(candidate.id) }}>Select champion</button></div></article>)}</div>
    </Panel>}

    <div className="studio-shell">
      <aside className="studio-post-rail">
        <div className="post-rail-heading"><div><span className="eyebrow">Content queue</span><h2>{state.contentPieces.length} posts</h2></div><button className="icon-button accent" aria-label="New post" onClick={() => setCreating(true)}><Plus size={16} /></button></div>
        <label className="studio-piece-select"><span>Open post</span><select aria-label="Content piece" value={form.id} onChange={(event) => choosePost(event.target.value)}>{state.contentPieces.map((piece) => <option value={piece.id} key={piece.id}>{piece.title}</option>)}</select></label>
        <div className="post-rail-list">{state.contentPieces.map((piece) => { const pieceStatus = piece.publishedAt ? 'posted' : piece.approvalStatus; const metric = state.measurements.filter((measurement) => measurement.postId === piece.id).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0]; return <button key={piece.id} className={piece.id === form.id ? 'active' : ''} onClick={() => choosePost(piece.id)}><span className={`post-state-dot ${pieceStatus}`} /><span><strong>{piece.title}</strong><small>{piece.publishedAt ? `${formatNumber(metric?.impressions ?? null)} impressions` : state.icps.find((icp) => icp.id === piece.icpId)?.name}</small></span><Badge tone={pieceStatus === 'posted' || pieceStatus === 'approved' ? 'accent' : 'neutral'}>{pieceStatus}</Badge></button> })}</div>
        <div className="post-rail-footer"><Sparkles size={14} /><span><strong>{patterns.length} reusable connections</strong><small>Use Resource Graph to generate the next draft.</small></span></div>
      </aside>

      <main className="writing-surface">
        <div className="writing-toolbar"><div><span className={`post-state-dot ${status}`} /><strong>{form.publishedAt ? 'Published record' : 'Human editing'}</strong><small>{form.publishedAt ? `Posted ${new Date(form.publishedAt).toLocaleString()}` : 'Changes stay local until you save.'}</small></div><div className="writing-context"><span>{form.format}</span><i /><span>{form.sourceMaterialIds.length} sources</span><i /><span>{connectedPatterns.length} patterns</span></div></div>
        <div className="writing-title-block"><label><span>Working title</span><input aria-label="Working title" value={form.title} disabled={Boolean(form.publishedAt)} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label><div className="strategy-controls personal-brand-controls"><label><span>Funnel job</span><select aria-label="Funnel stage" value={form.funnelStage ?? 'mofu'} disabled={Boolean(form.publishedAt)} onChange={(event) => setForm({ ...form, funnelStage: event.target.value as FunnelStage })}><option value="tofu">TOFU · discovery</option><option value="mofu">MOFU · authority</option><option value="bofu">BOFU · proof/action</option></select></label><label><span>Brand pillar</span><select aria-label="Brand pillar" value={form.brandPillarId ?? ''} disabled={Boolean(form.publishedAt)} onChange={(event) => setForm({ ...form, brandPillarId: event.target.value })}>{state.brandPillars.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label><span>Persona</span><select aria-label="Post persona" value={form.personaId ?? ''} disabled={Boolean(form.publishedAt)} onChange={(event) => setForm({ ...form, personaId: event.target.value })}>{state.personas.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label><span>Audience · optional</span><select aria-label="Target audience optional" value={form.icpId} disabled={Boolean(form.publishedAt)} onChange={(event) => setForm({ ...form, icpId: event.target.value })}><option value="">No narrow ICP</option>{state.icps.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label><span>Value proposition</span><select aria-label="Value proposition" value={form.valuePropositionId} disabled={Boolean(form.publishedAt)} onChange={(event) => setForm({ ...form, valuePropositionId: event.target.value })}>{state.valuePropositions.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label></div></div>
        <label className="narrative-field narrative-v2"><span>Narrative direction <small>The one decision the system cannot make for you.</small></span><textarea aria-label="Narrative direction" value={form.narrative ?? ''} disabled={Boolean(form.publishedAt)} onChange={(event) => setForm({ ...form, narrative: event.target.value })} rows={3} placeholder="What should this post make the reader understand or do?" /></label>

        <div className="connection-ribbon"><div><Layers3 size={14} /><span><strong>{connectedPatterns.length ? connectedPatterns.map((pattern) => pattern.title).join(' · ') : 'No pattern attached'}</strong><small>{path.vedantSources.length} Vedant sources · {connectedSources.length} external references stay attached</small></span></div>{path.sourceReady && <Badge tone="accent">Source path ready</Badge>}</div>

        <div className="copy-stack">
          <label className="copy-editor system-draft"><span><Bot size={14} /> System draft <small>{form.draft.length} characters · source-locked</small></span><textarea aria-label="Draft copy" value={form.draft} readOnly rows={7} /></label>
          <label className="copy-editor final-copy-v2"><span><UserRound size={14} /> Final LinkedIn post <small>{form.finalCopy.length} / 1,300</small></span><textarea aria-label="Final copy" value={form.finalCopy} disabled={Boolean(form.publishedAt)} onChange={(event) => setForm({ ...form, finalCopy: event.target.value })} rows={14} placeholder="Shape the final post in your own words…" /></label>
        </div>

        {!form.publishedAt ? <div className="studio-actions studio-actions-v2"><div><button className="button" onClick={() => persist()}><Save size={14} /> Save changes</button><button className="button ghost" disabled={!form.finalCopy} onClick={copy}><Clipboard size={14} /> {copied ? 'Copied' : 'Copy final copy'}</button></div><div>{form.approvalStatus !== 'approved' && <button className="button" aria-label="Approve content" disabled={blockers.length > 0} onClick={approve}><ShieldCheck size={14} /> Approve</button>}<button className="button primary posted-button" disabled={form.approvalStatus !== 'approved' || !form.finalCopy || blockers.length > 0} onClick={() => setConfirmingPosted(true)}><Send size={14} /> Posted</button><button className="icon-button danger delete-draft" aria-label="Delete draft" onClick={deleteDraft}><Trash2 size={14} /></button></div></div> : <div className="studio-actions studio-actions-v2 readonly-actions"><div><button className="button primary posted-button" disabled><Check size={14} /> Posted</button><button className="button ghost" onClick={copy}><Clipboard size={14} /> {copied ? 'Copied' : 'Copy published copy'}</button></div><Badge tone={trackingTone}>{form.lastTrackedAt ? `Synced ${new Date(form.lastTrackedAt).toLocaleDateString()}` : 'First sync pending'}</Badge></div>}
      </main>

      <aside className="studio-intelligence-rail">
        {form.publishedAt && <div className={`tracking-banner tracking-${form.trackingStatus}`}><div className="tracking-icon">{form.trackingStatus === 'tracking' ? <RefreshCw size={16} /> : <Clock3 size={16} />}</div><div><strong>Tracking started</strong><span>{form.trackingMessage || 'Waiting for the next LinkedIn profile sync.'}</span></div></div>}
        <Panel className="post-media-panel media-panel-v2"><div className="section-heading"><div><span className="eyebrow">Human editable</span><h2>Post media</h2></div>{!form.publishedAt && <label className="button ghost small image-upload"><ImagePlus size={14} /> Add<input type="file" accept="image/*" onChange={(event) => addImage(event.target.files?.[0])} /></label>}</div>{generatedImages.length || contentAssets.length ? <div className="content-image-grid">{generatedImages.map((reference) => <div key={reference}><img src={reference} alt="Generated post visual" />{!form.publishedAt && <button className="icon-button danger" aria-label="Remove generated image" onClick={() => removeGeneratedImage(reference)}><Trash2 size={13} /></button>}</div>)}{contentAssets.map((asset) => <div key={asset.id}><StoredImage asset={asset} />{!form.publishedAt && <button className="icon-button danger" aria-label={`Remove ${asset.name}`} onClick={() => removeStoredImage(asset)}><Trash2 size={13} /></button>}</div>)}</div> : <div className="image-empty"><ImagePlus size={18} /><span>Text-only post. Add an image when the artifact carries the proof.</span></div>}</Panel>

        {assetSpec && <Panel className="judgment-panel asset-director"><div className="section-heading"><div><span className="eyebrow">Studio production contract</span><h2>Asset Director</h2><p>One declared treatment, real proof only, and a QA-ready handoff for Carousel Factory or an image production tool.</p></div><Badge tone={assetSpec.sourceProof.length || assetSpec.treatment === 'no_asset' ? 'positive' : 'warning'}>{titleCase(assetSpec.treatment)}</Badge></div><div className="asset-spec-grid"><div><span>Canvas</span><strong>{assetSpec.dimensions}</strong></div><div><span>Output</span><strong>{assetSpec.filename}</strong></div><div><span>Proof attached</span><strong>{assetSpec.sourceProof.length}</strong></div></div>{assetSpec.panels.length > 0 && <ol className="asset-panel-outline">{assetSpec.panels.map((panel, index) => <li key={`${panel}-${index}`}>{panel}</li>)}</ol>}{assetSpec.treatment !== 'no_asset' && assetSpec.sourceProof.length === 0 && <div className="inline-error">Real proof is missing. Production should return a blocker, not fabricate an artifact.</div>}<button type="button" className="button ghost small" onClick={async () => { await navigator.clipboard.writeText(assetSpec.productionPrompt); setAssetSpecCopied(true) }}><Clipboard size={13} /> {assetSpecCopied ? 'Production brief copied' : 'Copy production brief'}</button><small>{assetSpec.altText}</small></Panel>}

        <Panel className="judgment-panel hook-lab"><div className="section-heading"><div><span className="eyebrow">Hook → next line</span><h2>Hook Lab</h2><p>A hook is only good if the source supports it and the next line closes the loop.</p></div><Badge>{titleCase(form.hookMechanism ?? 'unclassified')}</Badge></div>{hookOptions.length ? <div className="judgment-option-list">{hookOptions.map((hook) => <button type="button" key={hook.id} disabled={Boolean(form.publishedAt)} className={form.hookText === hook.text ? 'active' : ''} onClick={() => applyHook(hook)}><strong>{titleCase(hook.mechanism)}</strong><span>{hook.text}</span><small>Next: {hook.retentionBridge}</small></button>)}</div> : <p className="judgment-empty">Attach one market reference and one explicit Vedant source to generate source-bound hooks.</p>}</Panel>

        <Panel className={`judgment-panel value-gate ${valueAssessment.ready ? 'gate-ready' : 'gate-blocked'}`}><div className="section-heading"><div><span className="eyebrow">Legacy heuristic · provisional · non-authoritative</span><h2>Value Gate</h2></div><strong className="judgment-score">{valueAssessment.normalizedTotal}/100 <small>raw {valueAssessment.rawTotal}</small></strong></div><div className="judgment-score-grid">{Object.entries(valueAssessment.components).map(([key, value]) => <div key={key}><span>{titleCase(key)}</span><b>{value}</b></div>)}</div>{valueAssessment.blockers.length ? <ul>{valueAssessment.blockers.slice(0, 4).map((item) => <li key={item}>{item}</li>)}</ul> : <p>Heuristic signals are present; this does not authorize publication or prove world-class quality.</p>}</Panel>

        <Panel className="judgment-panel humanity-panel"><div className="section-heading"><div><span className="eyebrow">Legacy proxy lint · not human-quality measurement</span><h2>Humanity Check</h2></div><strong className="judgment-score">{humanityAssessment.score}/100</strong></div><div className="humanity-strengths">{humanityAssessment.preservedStrengths.map((item) => <Badge tone="positive" key={item}>{item}</Badge>)}</div>{humanityAssessment.aiTells.length ? <ul>{humanityAssessment.aiTells.map((item) => <li key={item}>{item}</li>)}</ul> : <p>No stock pattern detected by this local regex lint; no human equivalence is implied.</p>}{!form.publishedAt && <><button type="button" className="button ghost small" onClick={humanizeFinal}>Audit + remove AI scaffolding</button>{humanizationMessage && <small className="humanization-receipt">{humanizationMessage}</small>}</>}</Panel>

        <Panel className="judgment-panel cta-lab"><div className="section-heading"><div><span className="eyebrow">Response job, not decoration</span><h2>CTA Lab</h2><p>Choose the response you want to learn from.</p></div><Badge>{titleCase(form.ctaIntent ?? 'unselected')}</Badge></div><div className="judgment-option-list">{ctaOptions.map((cta) => <button type="button" key={cta.id} disabled={Boolean(form.publishedAt)} className={form.ctaIntent === cta.intent ? 'active' : ''} onClick={() => applyCta(cta)}><strong>{titleCase(cta.intent)}</strong><span>{cta.text || 'No CTA'}</span><small>{cta.expectedResponse} · {cta.friction} friction</small></button>)}</div></Panel>

        <Panel className="value-contract-panel"><div className="section-heading"><div><span className="eyebrow">Source → value → result</span><h2>LinkedIn distribution contract</h2></div>{!form.publishedAt && <button className="button ghost small" onClick={() => setEditingSources(true)}>Manage source ledger</button>}</div><div className="value-contract-list"><div><span>Semantic match</span><strong>{path.semanticMatch}</strong></div><div><span>Primary signal hypothesis</span><strong>{path.algorithmObjective.primarySignal}</strong></div><div><span>Quality signal</span><strong>{path.algorithmObjective.secondarySignal}</strong></div><div><span>Measurement contract</span><strong>{path.measurementContract}</strong></div></div><p>{path.algorithmObjective.rationale}</p><small>{ALGORITHM_OPERATING_MODEL.boundary}</small></Panel>

        <Panel className="connection-intelligence"><div className="section-heading"><div><span className="eyebrow">Graph intelligence</span><h2>Why this post exists</h2></div><Layers3 size={15} /></div>{connectedPatterns.length ? connectedPatterns.map((pattern) => { const performance = patternPerformance(pattern, state); return <div className="connection-intel-card" key={pattern.id}><div><span className={`pattern-status ${pattern.status ?? 'emerging'}`} /> <strong>{pattern.title}</strong></div><p>{pattern.principle || pattern.summary}</p><small>{performance.referenceCount} sources · {performance.measuredPostCount} measured posts · {formatNumber(performance.generatedImpressions)} impressions</small></div> }) : <div className="empty-intelligence"><Link2 size={16} /><span>This post has evidence, but no reusable pattern yet.</span></div>}</Panel>

        {blockers.length > 0 && <div className="blocked-banner compact"><AlertTriangle size={17} /><div><strong>Approval blocked</strong>{blockers.map((reason) => <span key={reason}>{reason}</span>)}</div></div>}
        <Panel className="readiness-panel"><div className="section-heading"><div><span className="eyebrow">System-owned</span><h2>Ship check</h2></div><FileCheck2 size={15} /></div><div className="readiness-list"><div className={path.hasVedantSource ? 'done' : ''}><Check size={13} /><span>Vedant source explicit</span><b>{path.vedantSources.length}</b></div><div className={path.hasEvidence ? 'done' : ''}><Check size={13} /><span>Evidence attached</span><b>{path.referenceSources.length}</b></div><div className={claimGroundingBlockers(state, form).length === 0 ? 'done' : ''}><Check size={13} /><span>Exact claims checked</span><b>{form.claimChecks.length || 'review required'}</b></div><div className={form.finalCopy.trim() ? 'done' : ''}><Check size={13} /><span>Final copy ready</span><b>{form.finalCopy.length}</b></div><div className={form.publicationApproval ? 'done' : ''}><Check size={13} /><span>P02 exact text + asset approval</span><b>{form.publicationApproval ? 'bound' : 'missing'}</b></div></div></Panel>
        {latestMeasurement && <Panel className="post-result-mini"><span className="eyebrow">Latest result</span><div><strong>{formatNumber(latestMeasurement.impressions)}</strong><span>impressions</span></div><small>{formatNumber(latestMeasurement.saves)} saves · {formatNumber(latestMeasurement.followersGainedFromContent)} followers</small></Panel>}
        {form.publishedAt && <Panel className="judgment-panel comment-learning"><div className="section-heading"><div><span className="eyebrow">Owner-authorized qualitative outcome</span><h2>Comment & conversion review</h2><p>Paste visible comments, then review what each one means. Unknown stays unknown; your own replies never count as audience response.</p></div><Badge>{postReactions.length} retained</Badge></div><textarea aria-label="Owner-visible comments" value={commentInput} onChange={(event) => setCommentInput(event.target.value)} rows={5} placeholder={'Can you share the checklist?\nWe hit this exact failure last month.'} /><button type="button" className="button small" onClick={importVisibleComments}>Classify and retain comments</button>{commentMessage && <small>{commentMessage}</small>}{postReactions.length > 0 && <div className="comment-review-list">{postReactions.map((reaction) => <article key={reaction.id}><blockquote>{reaction.publicInteraction}</blockquote><div className="comment-review-controls"><label><span>Meaning</span><select aria-label={`Reaction type for ${reaction.id}`} value={reaction.reactionType} onChange={(event) => reviewReaction(reaction.id, { reactionType: event.target.value as AudienceReaction['reactionType'] })}>{reactionTypes.map((type) => <option value={type} key={type}>{titleCase(type)}</option>)}</select></label><label><span>ICP match</span><select aria-label={`ICP match for ${reaction.id}`} value={reaction.icpMatch} onChange={(event) => reviewReaction(reaction.id, { icpMatch: event.target.value as AudienceReaction['icpMatch'] })}><option value="unknown">Unknown</option><option value="yes">Yes</option><option value="no">No</option></select></label><label><span>Qualified movement</span><select aria-label={`Conversion for ${reaction.id}`} value={reaction.conversionEvent ?? ''} onChange={(event) => reviewReaction(reaction.id, { conversionEvent: (event.target.value || null) as AudienceReaction['conversionEvent'] })}><option value="">None / unknown</option>{conversionEvents.map((event) => <option value={event} key={event}>{titleCase(event)}</option>)}</select></label><label className="owner-reply-toggle"><input type="checkbox" checked={Boolean(reaction.ownerAuthored)} onChange={(event) => reviewReaction(reaction.id, { ownerAuthored: event.target.checked })} /> <span>This is my reply</span></label></div><small>{reaction.reviewedAt ? `Reviewed ${new Date(reaction.reviewedAt).toLocaleString()}` : 'Needs owner review'}</small></article>)}</div>}</Panel>}
      </aside>
    </div>

    {creating && <CreatePostModal state={state} patterns={patterns} onClose={() => setCreating(false)} onCreate={(post) => { setState((current) => { const patternId = post.patternIds?.[0]; return { ...current, contentPieces: [...current.contentPieces, post], contentPatterns: patternId ? current.contentPatterns.map((pattern) => pattern.id === patternId ? { ...pattern, contentPieceIds: [...new Set([...pattern.contentPieceIds, post.id])] } : pattern) : current.contentPatterns } }); choosePost(post.id); setCreating(false) }} />}
    {generatingBatch && <CandidateBatchModal state={state} onClose={() => setGeneratingBatch(false)} onCreate={(batch, candidates) => { setState((current) => ({ ...current, candidateBatches: [...current.candidateBatches, batch], contentPieces: [...current.contentPieces, ...candidates] })); choosePost(candidates[0].id); setGeneratingBatch(false) }} />}
    {editingSources && <Modal title="Manage source ledger" onClose={() => setEditingSources(false)}><form className="source-ledger-form" onSubmit={saveSources}><div><span className="eyebrow">Approved, proof-ready owner sources only</span>{state.knowledge.filter(isKnowledgeSourceContentEligible).map((item) => <label className="source-ledger-option" key={item.id}><input type="checkbox" name="sourceId" value={item.id} defaultChecked={form.sourceMaterialIds.includes(item.id)} aria-label={`Attach ${item.title}`} /><span><strong>{item.title}</strong><small>{titleCase(item.kind)} · {item.proofStatus.replaceAll('_', ' ')}</small></span></label>)}</div><div><span className="eyebrow">External evidence</span>{state.workingContent.map((item) => <label className="source-ledger-option" key={item.id}><input type="checkbox" name="sourceId" value={item.id} defaultChecked={form.sourceMaterialIds.includes(item.id)} aria-label={`Attach ${item.authorLabel}`} /><span><strong>{item.authorLabel}</strong><small>{item.hookPattern || item.mechanism || item.format}</small></span></label>)}</div><div className="modal-actions"><button type="button" className="button ghost" onClick={() => setEditingSources(false)}>Cancel</button><button type="submit" className="button primary">Save source ledger</button></div></form></Modal>}
    {confirmingPosted && <Modal title="Confirm the published post" onClose={() => setConfirmingPosted(false)}><form className="posted-identity-form" onSubmit={confirmPosted}><div className="candidate-boundary"><ShieldCheck size={16} /><span>Attach the real LinkedIn identity before measurement starts. This freezes the creative and prevents analytics from being joined to the wrong post.</span></div><Field label="Public LinkedIn post URL"><input name="publicPostUrl" aria-label="Public LinkedIn post URL" type="url" required defaultValue={form.publicPostUrl} placeholder="https://www.linkedin.com/posts/…" /></Field><Field label="Published time"><input name="publishedAt" aria-label="Published time" type="datetime-local" required defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)} /></Field><Field label="Confirmed post URN · optional" hint="Only use an official share/ugcPost URN. Owner checkpoints work without it."><input name="linkedinPostUrn" aria-label="LinkedIn post URN" defaultValue={form.linkedinPostUrn ?? ''} placeholder="urn:li:share:…" /></Field>{postIdentityError && <div className="inline-error">{postIdentityError}</div>}<div className="modal-actions"><button type="button" className="button ghost" onClick={() => setConfirmingPosted(false)}>Cancel</button><button type="submit" className="button primary">Confirm Posted</button></div></form></Modal>}
  </div>
}

function CreatePostModal({ state, patterns, onClose, onCreate }: { state: AppState; patterns: ContentPattern[]; onClose: () => void; onCreate: (post: ContentPiece) => void }) {
  const [mode, setMode] = useState<'pattern' | 'reference' | 'blank'>('pattern')
  const [patternId, setPatternId] = useState(patterns[0]?.id ?? '')
  const [referenceId, setReferenceId] = useState(state.workingContent[0]?.id ?? '')
  const [knowledgeId, setKnowledgeId] = useState('')
  const selectedPattern = patterns.find((pattern) => pattern.id === patternId)
  const selectedReference = state.workingContent.find((resource) => resource.id === referenceId)
  const sourceIds = mode === 'pattern' ? selectedPattern?.resourceIds ?? [] : mode === 'reference' && selectedReference ? [selectedReference.id] : []
  const allSourceIds = [...new Set([knowledgeId, ...sourceIds].filter(Boolean))]
  const recommendedFormat = selectedPattern?.recommendedFormats?.[0] ?? selectedReference?.format ?? 'text'
  const defaultNarrative = mode === 'pattern' ? selectedPattern?.nextMove || selectedPattern?.principle || '' : mode === 'reference' ? selectedReference?.reusablePattern || selectedReference?.analysisSummary || '' : ''

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const post = blankPost(state)
    const narrative = String(data.get('narrative'))
    const systemDraft = mode === 'pattern' && selectedPattern ? `${selectedPattern.principle || selectedPattern.summary}\n\n${selectedPattern.whyItMatters || selectedPattern.summary}\n\n${narrative}` : mode === 'reference' && selectedReference ? `${selectedReference.reusablePattern || selectedReference.mechanism}\n\n${selectedReference.analysisSummary || selectedReference.whyItWorks}\n\n${narrative}` : narrative
    const candidate = { ...post, title: String(data.get('title')), personaId: String(data.get('personaId')), icpId: String(data.get('icpId')), valuePropositionId: String(data.get('valuePropositionId')), narrative, patternIds: selectedPattern && mode === 'pattern' ? [selectedPattern.id] : [], sourceMaterialIds: allSourceIds, draft: systemDraft, finalCopy: systemDraft, format: String(data.get('format')) as ContentPiece['format'], feedback: allSourceIds.length ? `Created from ${allSourceIds.length} connected source${allSourceIds.length === 1 ? '' : 's'}.` : '' }
    const sourceReady = buildContentValuePath(state, candidate).sourceReady
    onCreate({ ...candidate, approvalStatus: sourceReady ? 'ready' : 'draft' })
  }

  return <Modal title="Create from intelligence" onClose={onClose} wide><form className="create-post-workspace" onSubmit={submit}>
    <div className="creation-source-column"><div className="creation-intro"><WandSparkles size={18} /><div><strong>Choose where the post should start.</strong><span>The system carries the evidence and connection. You shape the point of view.</span></div></div><div className="creation-mode-tabs">{(['pattern', 'reference', 'blank'] as const).map((item) => <button type="button" key={item} className={mode === item ? 'active' : ''} onClick={() => setMode(item)}>{item === 'pattern' ? 'Connection' : item === 'reference' ? 'Reference' : 'Blank idea'}</button>)}</div>
      {mode === 'pattern' && <div className="creation-picker">{patterns.slice(0, 6).map((pattern) => { const performance = patternPerformance(pattern, state); return <button type="button" key={pattern.id} className={pattern.id === patternId ? 'active' : ''} onClick={() => setPatternId(pattern.id)}><span className={`pattern-status ${pattern.status ?? 'emerging'}`} /><span><strong>{pattern.title}</strong><small>{performance.referenceCount} sources · {formatNumber(performance.generatedImpressions)} measured impressions</small></span><ArrowRight size={13} /></button> })}</div>}
      {mode === 'reference' && <div className="creation-picker">{state.workingContent.slice(0, 8).map((resource) => <button type="button" key={resource.id} className={resource.id === referenceId ? 'active' : ''} onClick={() => setReferenceId(resource.id)}><Link2 size={13} /><span><strong>{resource.authorLabel}</strong><small>{resource.hookPattern} · {formatNumber(resource.visibleImpressions)} impressions</small></span><ArrowRight size={13} /></button>)}</div>}
      {mode === 'blank' && <div className="blank-start"><FileText size={22} /><strong>Start without a graph connection</strong><span>You can attach evidence later, but approval will stay blocked until the post has a source.</span></div>}
    </div>
    <div className="creation-decision-column"><div className="creation-attachment"><span className="eyebrow">System carries forward</span><div><span><Layers3 size={14} /><b>{allSourceIds.length}</b> sources</span><span><Sparkles size={14} /><b>{mode === 'pattern' ? 1 : 0}</b> pattern</span><span><ShieldCheck size={14} /><b>explicit</b> source gate</span></div><p>{mode === 'pattern' ? selectedPattern?.principle : mode === 'reference' ? selectedReference?.analysisSummary : 'No source context attached yet.'}</p></div>
      <Field label="Working title"><input name="title" required autoFocus defaultValue={mode === 'pattern' ? `${selectedPattern?.title ?? 'Connected idea'} — next test` : ''} placeholder="Name the idea, not the format" /></Field>
      <Field label="Vedant source"><select aria-label="Vedant source" value={knowledgeId} onChange={(event) => setKnowledgeId(event.target.value)}><option value="">Attach later — approval stays blocked</option>{state.knowledge.filter(isKnowledgeSourceContentEligible).map((item) => <option value={item.id} key={item.id}>{item.title} · {titleCase(item.kind)}</option>)}</select></Field>
      <div className="form-grid two"><Field label="Persona"><select name="personaId">{state.personas.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field><Field label="Target audience"><select name="icpId" defaultValue={selectedReference?.icpId || state.icps[0]?.id}>{state.icps.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field></div>
      <Field label="Promised value"><select name="valuePropositionId" defaultValue={state.valuePropositions[0]?.id}>{state.valuePropositions.map((item) => <option value={item.id} key={item.id}>{item.name} — {item.promise}</option>)}</select></Field>
      <Field label="Narrative direction" hint="What only you can decide"><textarea name="narrative" rows={5} required defaultValue={defaultNarrative} placeholder="What should the reader understand, feel or do?" /></Field>
      <Field label="Post format"><select name="format" defaultValue={recommendedFormat}><option value="text">Text</option><option value="image">Image</option><option value="document">Document</option><option value="video">Video</option></select></Field>
      <div className="modal-actions"><button type="button" className="button ghost" onClick={onClose}>Keep current post</button><button type="submit" className="button primary">Create connected draft <ArrowRight size={14} /></button></div>
    </div>
  </form></Modal>
}

function CandidateBatchModal({ state, onClose, onCreate }: { state: AppState; onClose: () => void; onCreate: (batch: CandidateBatch, candidates: ContentPiece[]) => void }) {
  const [error, setError] = useState('')
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    try {
      const result = generateCandidateBatch(state, {
        referenceId: String(data.get('referenceId')),
        vedantSourceIds: data.getAll('vedantSourceId').map(String),
        brandPillarId: String(data.get('brandPillarId')),
        promisedValue: String(data.get('promisedValue')),
        count: 3,
        icpId: String(data.get('icpId')) || null,
      })
      onCreate(result.batch, result.candidates)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Candidate batch could not be generated.')
    }
  }

  return <Modal title="Generate candidate batch" onClose={onClose} wide><form className="candidate-batch-form" onSubmit={submit}>
    <div className="candidate-batch-intro"><WandSparkles size={20} /><div><strong>One reference. Multiple strategic mechanisms.</strong><span>Each candidate varies perspective, hook, retention bridge, delivery, funnel job and CTA. Value and humanity are scored separately. It does not copy the reference or invent your stories.</span></div></div>
    <div className="form-grid two">
      <Field label="Reference post"><select name="referenceId" aria-label="Candidate reference" required>{state.workingContent.map((item) => <option value={item.id} key={item.id}>{item.authorLabel} · {item.hookPattern || item.format}</option>)}</select></Field>
      <Field label="Brand pillar"><select name="brandPillarId" aria-label="Candidate brand pillar" required>{state.brandPillars.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field>
      <Field label="Promised value"><input name="promisedValue" aria-label="Candidate promised value" required placeholder="What useful change should the reader get?" /></Field>
      <Field label="Audience · optional"><select name="icpId" aria-label="Candidate optional audience"><option value="">No narrow ICP</option>{state.icps.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field>
      <div className="candidate-fixed-count"><span className="eyebrow">Decision budget</span><strong>3 routes</strong><small>Point of view · lived/proof · artifact. More variants are deferred until account evidence earns them.</small></div>
    </div>
    <div className="candidate-source-picker"><span className="eyebrow">Approved, proof-ready Vedant sources · choose at least one</span>{state.knowledge.filter(isKnowledgeSourceContentEligible).map((item, index) => <label key={item.id}><input type="checkbox" name="vedantSourceId" value={item.id} defaultChecked={index === 0} aria-label={`Use ${item.title}`} /><span><strong>{item.title}</strong><small>{titleCase(item.kind)} · {item.proofStatus.replaceAll('_', ' ')}</small></span></label>)}</div>
    {error && <div className="inline-error">{error}</div>}
    <div className="candidate-boundary"><ShieldCheck size={15} /><span>Readiness is inspectable. No candidate becomes champion automatically. Final copy stays empty until human revision.</span></div>
    <div className="modal-actions"><button type="button" className="button ghost" onClick={onClose}>Cancel</button><button type="submit" className="button primary">Generate candidates</button></div>
  </form></Modal>
}
