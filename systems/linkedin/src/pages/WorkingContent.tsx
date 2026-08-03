import {
  ArrowRight, Check, ExternalLink, FolderSync,
  GitCompareArrows, Image, Link2, LoaderCircle, Network, Play, Plus,
  RefreshCw, Search, Sparkles, Target, Trash2, WandSparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, DemoLabel, EmptyState, Field, Modal, PageHeader, Panel, formatNumber, formatPercent } from '../components/ui'
import { InfiniteContentCanvas } from '../components/InfiniteContentCanvas'
import {
  analyzeReference, buildKnowledgeGraph, connectedNodeIds, deriveContentPatterns,
  patternPerformance, type KnowledgeGraphNodeKind,
} from '../domain/contentGraph'
import { importLinkData } from '../domain/linkImporter'
import { deleteMediaBlob, getMediaBlob, mediaKind, putMediaBlob } from '../domain/mediaStore'
import { sha256Hex } from '../domain/digest'
import type { ContentFormat, ContentPattern, ContentPiece, MediaAsset, WorkingContentExample } from '../domain/types'
import { canConnectVault, connectDystopiaFolder, syncDystopia } from '../domain/vaultSync'
import { createId, useAppState } from '../state/AppStateContext'

const formats: ContentFormat[] = ['text', 'image', 'document', 'video', 'poll', 'article', 'link']
const commaList = (value: string) => [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))]

function MediaPreview({ resource, assets, className = 'reference-image' }: { resource: WorkingContentExample; assets: MediaAsset[]; className?: string }) {
  const [source, setSource] = useState('')
  const asset = assets.find((item) => resource.mediaAssetIds?.includes(item.id))
  useEffect(() => {
    let objectUrl = ''
    if (!asset) { setSource(''); return }
    getMediaBlob(asset.id).then((blob) => {
      if (!blob) return
      objectUrl = URL.createObjectURL(blob)
      setSource(objectUrl)
    }).catch(() => setSource(''))
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [asset?.id])
  const fallback = resource.imageReference && /^(https?:\/\/|data:image\/|\/)/.test(resource.imageReference) ? resource.imageReference : ''
  if (asset?.kind === 'video' && source) return <video className={className} src={source} controls preload="metadata" aria-label={`Video reference for ${resource.authorLabel}`} />
  if (asset?.kind === 'image' && source) return <img className={className} src={source} alt={`Reference for ${resource.authorLabel}`} />
  if (resource.videoReference) return <video className={className} src={resource.videoReference} controls preload="metadata" poster={fallback || undefined} aria-label={`Video reference for ${resource.authorLabel}`} />
  if (fallback) return <img className={className} src={fallback} alt={`Reference for ${resource.authorLabel}`} />
  return <div className="reference-image-placeholder"><Image size={20} /><span>{asset ? asset.name : 'No media attached'}</span></div>
}

function ReferenceCard({ resource, assets, selected, onSelect, onOpen, onRemove }: { resource: WorkingContentExample; assets: MediaAsset[]; selected: boolean; onSelect: (selected: boolean) => void; onOpen: () => void; onRemove: () => void }) {
  const initials = resource.authorLabel.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const hasMedia = Boolean(resource.mediaAssetIds?.length || resource.imageReference || resource.videoReference)
  return <Panel className="reference-card linkedin-card reference-card-dense">
    <div className="linkedin-card-header"><div className="author-avatar">{initials || 'LI'}</div><div className="linkedin-author"><strong>{resource.authorLabel}</strong><span>{resource.authorRole || 'LinkedIn source'}</span><small>{resource.publishedAt ? new Date(resource.publishedAt).toLocaleDateString() : 'Date unavailable'} · {resource.format}</small></div><label className="solid-connect"><input type="checkbox" checked={selected} onChange={(event) => onSelect(event.target.checked)} /><span>Connect</span></label></div>
    <button className="post-content-preview" onClick={onOpen} aria-label={`Read post by ${resource.authorLabel}`}><span>{resource.postText || resource.postNotes || 'LinkedIn did not expose the post text.'}</span><small>Read source</small></button>
    {hasMedia && <button className="media-button linkedin-media" onClick={onOpen} aria-label={`Open analysis for ${resource.authorLabel}`}><MediaPreview resource={resource} assets={assets} />{resource.format === 'video' && <span className="play-overlay"><Play size={16} /></span>}</button>}
    <div className="linkedin-performance"><div className="reach-primary"><span>Reached</span><strong>{formatNumber(resource.visibleMembersReached ?? null)}</strong></div><div><span>Impressions</span><strong>{formatNumber(resource.visibleImpressions)}</strong></div><div><span>Saves</span><strong>{formatNumber(resource.visibleSaves ?? null)}</strong></div><div><span>Comments</span><strong>{formatNumber(resource.visibleComments)}</strong></div></div>
    <div className="linkedin-card-footer"><small>{resource.analysisSummary || 'Analysis builds after import.'}</small><div><button className="button ghost small" onClick={onOpen}><Network size={14} /> Trace value</button><a className="icon-button" href={resource.url || undefined} target="_blank" rel="noreferrer" aria-label={`Open original post by ${resource.authorLabel}`}><ExternalLink size={14} /></a><button className="icon-button danger" aria-label={`Delete ${resource.authorLabel}`} onClick={onRemove}><Trash2 size={14} /></button></div></div>
  </Panel>
}

export function WorkingContent() {
  const { state, setState } = useAppState()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [format, setFormat] = useState('all')
  const [view, setView] = useState<'library' | 'connections'>('connections')
  const [adding, setAdding] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const [detail, setDetail] = useState<WorkingContentExample | null>(null)
  const [selectedResources, setSelectedResources] = useState<string[]>([])
  const [creatingPattern, setCreatingPattern] = useState(false)
  const [syncStatus, setSyncStatus] = useState('')
  const [graphQuery, setGraphQuery] = useState('')
  const [graphKind, setGraphKind] = useState<'all' | KnowledgeGraphNodeKind>('all')
  const [focusMode, setFocusMode] = useState(true)
  const lastAutoSync = useRef('')
  const patterns = useMemo(() => deriveContentPatterns(state), [state])
  const graph = useMemo(() => buildKnowledgeGraph(state), [state])
  const firstPatternId = graph.nodes.find((node) => node.kind === 'pattern')?.id ?? graph.nodes[0]?.id ?? ''
  const [selectedNodeId, setSelectedNodeId] = useState(firstPatternId)
  useEffect(() => { if (!graph.nodes.some((node) => node.id === selectedNodeId)) setSelectedNodeId(firstPatternId) }, [firstPatternId, graph.nodes, selectedNodeId])
  const selectedNode = graph.nodes.find((node) => node.id === selectedNodeId) ?? graph.nodes.find((node) => node.id === firstPatternId)
  const connectedIds = useMemo(() => selectedNode ? connectedNodeIds(graph, selectedNode.id) : new Set<string>(), [graph, selectedNode?.id])
  const canvasNodes = useMemo(() => focusMode ? graph.nodes.filter((node) => connectedIds.has(node.id)) : graph.nodes, [connectedIds, focusMode, graph.nodes])
  const visibleNodeIds = useMemo(() => new Set(graph.nodes.filter((node) => {
    const matchesText = `${node.label} ${node.eyebrow} ${node.detail}`.toLowerCase().includes(graphQuery.toLowerCase())
    const matchesKind = graphKind === 'all' || node.kind === graphKind || connectedIds.has(node.id)
    return matchesText && matchesKind
  }).map((node) => node.id)), [connectedIds, graph.nodes, graphKind, graphQuery])
  const syncFingerprint = useMemo(() => JSON.stringify([state.knowledge, state.workingContent, state.mediaAssets, state.contentPatterns, state.researchPackets, state.personas, state.icps, state.valuePropositions, state.touchpoints, state.experiments, state.contentPieces, state.measurements, state.audienceReactions, state.profileAnalytics, state.schedule]), [state])
  const filtered = useMemo(() => state.workingContent.filter((example) => {
    const matchesQuery = `${example.authorLabel} ${example.authorRole ?? ''} ${example.postText ?? ''} ${example.postNotes} ${example.hookPattern} ${example.mechanism} ${(example.topics ?? []).join(' ')}`.toLowerCase().includes(query.toLowerCase())
    return matchesQuery && (format === 'all' || example.format === format)
  }), [format, query, state.workingContent])
  const measuredPatterns = graph.patterns.filter((pattern) => patternPerformance(pattern, state).measuredPostCount > 0)
  const measuredGraphImpressions = graph.nodes.filter((node) => node.kind === 'result').reduce((total, node) => total + (node.value ?? 0), 0)
  const topPattern = graph.patterns[0]

  useEffect(() => {
    if (!state.vaultSync.folderName || lastAutoSync.current === syncFingerprint) return
    lastAutoSync.current = syncFingerprint
    const timer = window.setTimeout(() => {
      setSyncStatus('Writing the latest graph to Dystopia…')
      syncDystopia(state).then((result) => {
        setState((current) => ({ ...current, vaultSync: { folderName: result.folderName, connectedAt: current.vaultSync.connectedAt ?? result.syncedAt, lastSyncedAt: result.syncedAt } }))
        setSyncStatus(`${result.patternCount} connections synced to Dystopia.`)
      }).catch((error) => setSyncStatus(error instanceof Error ? `Sync paused: ${error.message}` : 'Sync paused.'))
    }, 700)
    return () => window.clearTimeout(timer)
  }, [setState, state, state.vaultSync.folderName, syncFingerprint])

  const importReference = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const url = String(formData.get('url')).trim()
    const existing = state.workingContent.find((item) => item.url === url)
    if (existing) { setAdding(false); setDetail(existing); return }
    setImporting(true); setImportError('')
    try {
      const imported = await importLinkData({ url, author: String(formData.get('author')), description: String(formData.get('postText')), publishedAt: String(formData.get('publishedAt')), format: String(formData.get('format')) as ContentFormat })
      const resourceId = createId('resource')
      const mediaFile = formData.get('media')
      let newAsset: MediaAsset | null = null
      let importedFormat: ContentFormat = imported.format
      if (mediaFile instanceof File && mediaFile.size > 0) {
        const id = createId('media')
        const contentSha256 = sha256Hex(new Uint8Array(await mediaFile.arrayBuffer()))
        await putMediaBlob(id, mediaFile)
        newAsset = { id, resourceId, name: mediaFile.name, mimeType: mediaFile.type || 'application/octet-stream', kind: mediaKind(mediaFile.type), size: mediaFile.size, contentSha256, createdAt: new Date().toISOString() }
        if (newAsset.kind === 'image' || newAsset.kind === 'video' || newAsset.kind === 'document') importedFormat = newAsset.kind
      }
      const next = analyzeReference({
        id: resourceId, url: imported.url, authorLabel: imported.author || imported.title || 'LinkedIn post', authorProfileUrl: '', authorRole: '', capturedDate: new Date().toISOString().slice(0, 10), publishedAt: imported.publishedAt, postingContext: '', sourceType: 'public post', postNotes: imported.title, postText: imported.description, imageReference: imported.imageUrl, videoReference: imported.videoUrl, mediaDescription: '', transcript: '', topics: [], analysisSummary: '', analysisSignals: [], analyzedAt: null, mediaAssetIds: newAsset ? [newAsset.id] : [], visibleImpressions: null, visibleMembersReached: null, visibleReactions: null, visibleComments: null, visibleReposts: null, visibleSaves: null, visibleVideoViews: null, metricSnapshots: [], format: importedFormat, hookPattern: '', mechanism: '', proofType: '', icpId: '', valueDelivered: '', cta: '', whyItWorks: '', reusablePattern: '', wordingCopyProhibited: true, provenance: 'public_reference', confidence: 'medium', label: state.workspaceMode, sourceLocked: true, importStatus: imported.author && imported.description ? 'complete' : 'partial',
      })
      setState((current) => ({ ...current, workingContent: [...current.workingContent, next], mediaAssets: newAsset ? [...current.mediaAssets, newAsset] : current.mediaAssets }))
      setAdding(false); setDetail(next)
    } catch (error) { setImportError(error instanceof Error ? error.message : 'The post could not be imported.') }
    finally { setImporting(false) }
  }

  const remove = async (id: string) => {
    if (!window.confirm('Delete this reference and its locally stored media? Connected patterns will keep their other evidence.')) return
    const assetIds = state.mediaAssets.filter((asset) => asset.resourceId === id).map((asset) => asset.id)
    await Promise.all(assetIds.map((assetId) => deleteMediaBlob(assetId).catch(() => undefined)))
    setState((current) => ({ ...current, workingContent: current.workingContent.filter((item) => item.id !== id), mediaAssets: current.mediaAssets.filter((item) => item.resourceId !== id), contentPatterns: current.contentPatterns.map((pattern) => ({ ...pattern, resourceIds: pattern.resourceIds.filter((resourceId) => resourceId !== id) })) }))
    setSelectedResources((current) => current.filter((resourceId) => resourceId !== id))
  }

  const connectVault = async () => {
    setSyncStatus('Choose the Dystopia folder…')
    try {
      const folderName = await connectDystopiaFolder()
      const connectedAt = new Date().toISOString()
      setState((current) => ({ ...current, vaultSync: { ...current.vaultSync, folderName, connectedAt } }))
      setSyncStatus('Dystopia connected. The graph will sync automatically.')
    } catch (error) { setSyncStatus(error instanceof Error ? error.message : 'Could not connect the folder.') }
  }

  const syncVault = async () => {
    setSyncStatus('Syncing graph, media and optional build queue…')
    try {
      const result = await syncDystopia(state)
      setState((current) => ({ ...current, vaultSync: { folderName: result.folderName, connectedAt: current.vaultSync.connectedAt ?? result.syncedAt, lastSyncedAt: result.syncedAt } }))
      setSyncStatus(`${result.patternCount} connections synced.`)
    } catch (error) { setSyncStatus(error instanceof Error ? error.message : 'Sync failed without changing the vault.') }
  }

  const savePattern = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const now = new Date().toISOString()
    const pattern: ContentPattern = { id: createId('pattern'), title: String(formData.get('title')), summary: String(formData.get('summary')), principle: String(formData.get('principle')), nextMove: String(formData.get('nextMove')), confidence: 'medium', status: 'emerging', signals: commaList(String(formData.get('signals'))), resourceIds: selectedResources, experimentIds: [], contentPieceIds: [], origin: 'user', createdAt: now, updatedAt: now }
    setState((current) => ({ ...current, contentPatterns: [...current.contentPatterns, pattern] }))
    setCreatingPattern(false); setSelectedResources([]); setView('connections'); setSelectedNodeId(`pattern:${pattern.id}`)
  }

  const createFromPattern = (pattern: ContentPattern) => {
    const resources = state.workingContent.filter((resource) => pattern.resourceIds.includes(resource.id))
    const icpId = resources.map((resource) => resource.icpId).filter(Boolean).sort((a, b) => resources.filter((resource) => resource.icpId === b).length - resources.filter((resource) => resource.icpId === a).length)[0] || state.icps[0]?.id || ''
    const format = pattern.recommendedFormats?.[0] ?? resources[0]?.format ?? 'text'
    const postId = createId('content')
    const principle = pattern.principle || pattern.summary
    const nextMove = pattern.nextMove || 'Adapt the connection to Vedant’s lived point of view.'
    const draft = `${principle}\n\n${pattern.whyItMatters || pattern.summary}\n\nNext: ${nextMove}`
    const post: ContentPiece = {
      id: postId, title: `${pattern.title} — next test`, personaId: state.personas[0]?.id, narrative: nextMove, patternIds: [pattern.id], draft, finalCopy: draft,
      sourceMaterialIds: pattern.resourceIds, icpId, valuePropositionId: state.valuePropositions.find((value) => value.icpId === icpId)?.id ?? state.valuePropositions[0]?.id ?? '', format,
      imageReferences: [], assetBrief: format === 'image' || format === 'document' ? `Make “${pattern.title}” visible as one inspectable artifact.` : '', claimChecks: [], feedback: `Created from ${pattern.resourceIds.length} connected references. Attach an explicit Vedant source before approval.`, approvalStatus: 'draft', approvalAuditNote: '', scheduledAt: null, publishedAt: null, publicPostUrl: '', label: state.workspaceMode, trackingStatus: 'not_posted', lastTrackedAt: null, nextTrackingAt: null,
    }
    setState((current) => {
      const hasPattern = current.contentPatterns.some((item) => item.id === pattern.id)
      const updatedPattern = { ...pattern, contentPieceIds: [...new Set([...pattern.contentPieceIds, postId])], updatedAt: new Date().toISOString() }
      return { ...current, contentPieces: [...current.contentPieces, post], contentPatterns: hasPattern ? current.contentPatterns.map((item) => item.id === pattern.id ? updatedPattern : item) : [...current.contentPatterns, updatedPattern] }
    })
    navigate(`/content?post=${postId}`)
  }

  const selectNode = (id: string) => { setSelectedNodeId(id); setGraphQuery('') }
  const renderInspector = () => {
    if (!selectedNode) return null
    if (selectedNode.kind === 'pattern') {
      const pattern = patterns.find((item) => item.id === selectedNode.entityId)
      if (!pattern) return null
      const performance = patternPerformance(pattern, state)
      const bestPost = state.contentPieces.find((piece) => piece.id === performance.bestPostId)
      return <><div className="inspector-heading"><span className="graph-kind pattern">Pattern</span><h2>{pattern.title}</h2><p>{pattern.principle || pattern.summary}</p></div><div className="inspector-kpis"><div><strong>{performance.referenceCount}</strong><span>sources</span></div><div><strong>{performance.contentCount}</strong><span>posts</span></div><div><strong>{formatNumber(performance.generatedImpressions)}</strong><span>measured impressions</span></div><div><strong>{performance.connectionYield.toFixed(1)}×</strong><span>reuse per source</span></div></div><section className="inspector-section"><span>Why this connection matters</span><p>{pattern.whyItMatters || pattern.summary}</p></section>{bestPost && <section className="inspector-section"><span>Best connected result</span><button className="inspector-link" onClick={() => navigate(`/content?post=${bestPost.id}`)}><strong>{bestPost.title}</strong><small>{formatNumber(state.measurements.find((item) => item.postId === bestPost.id)?.impressions ?? null)} impressions</small><ArrowRight size={14} /></button></section>}<section className="inspector-section"><span>System recommendation</span><p>{pattern.nextMove || 'Create a controlled variation from this common point.'}</p></section><button className="button primary inspector-cta" onClick={() => createFromPattern(pattern)}><WandSparkles size={15} /> Build the next post</button><small className="inspector-footnote">The new draft keeps all {pattern.resourceIds.length} sources and this pattern attached.</small></>
    }
    if (selectedNode.kind === 'reference') {
      const resource = state.workingContent.find((item) => item.id === selectedNode.entityId)
      if (!resource) return null
      const linked = patterns.filter((pattern) => pattern.resourceIds.includes(resource.id))
      const postIds = new Set(linked.flatMap((pattern) => pattern.contentPieceIds))
      const downstream = state.measurements.filter((item) => postIds.has(item.postId)).reduce((total, item) => total + (item.impressions ?? 0), 0)
      return <><div className="inspector-heading"><span className="graph-kind reference">Reference</span><h2>{resource.authorLabel}</h2><p>{resource.analysisSummary || resource.postNotes}</p></div><div className="inspector-kpis"><div><strong>{formatNumber(resource.visibleImpressions)}</strong><span>source impressions</span></div><div><strong>{linked.length}</strong><span>patterns</span></div><div><strong>{postIds.size}</strong><span>posts shaped</span></div><div><strong>{formatNumber(downstream)}</strong><span>downstream impressions</span></div></div><section className="inspector-section"><span>Reusable signal</span><p>{resource.reusablePattern || resource.mechanism}</p></section><section className="inspector-section"><span>Connected through</span><div className="inspector-pill-list">{linked.map((pattern) => <button key={pattern.id} onClick={() => selectNode(`pattern:${pattern.id}`)}>{pattern.title}</button>)}</div></section><button className="button inspector-cta" onClick={() => setDetail(resource)}>Open source analysis</button></>
    }
    if (selectedNode.kind === 'post' || selectedNode.kind === 'result') {
      const piece = state.contentPieces.find((item) => item.id === selectedNode.entityId)
      if (!piece) return null
      const measurement = state.measurements.filter((item) => item.postId === piece.id).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0]
      const postPatterns = patterns.filter((pattern) => pattern.contentPieceIds.includes(piece.id) || piece.patternIds?.includes(pattern.id))
      return <><div className="inspector-heading"><span className={`graph-kind ${selectedNode.kind}`}>{selectedNode.kind === 'result' ? 'Measured result' : 'Post'}</span><h2>{piece.title}</h2><p>{piece.narrative || 'No narrative direction recorded.'}</p></div><div className="inspector-kpis"><div><strong>{formatNumber(measurement?.impressions ?? null)}</strong><span>impressions</span></div><div><strong>{formatNumber(measurement?.saves ?? null)}</strong><span>saves</span></div><div><strong>{formatNumber(measurement?.followersGainedFromContent ?? null)}</strong><span>follows</span></div><div><strong>{postPatterns.length}</strong><span>patterns used</span></div></div><section className="inspector-section"><span>Built from</span><div className="inspector-pill-list">{postPatterns.map((pattern) => <button key={pattern.id} onClick={() => selectNode(`pattern:${pattern.id}`)}>{pattern.title}</button>)}</div></section><button className="button primary inspector-cta" onClick={() => navigate(`/content?post=${piece.id}`)}>Open in Content Studio <ArrowRight size={14} /></button></>
    }
    return <><div className="inspector-heading"><span className="graph-kind memory">Obsidian memory</span><h2>Dystopia</h2><p>The canvas is the local source of truth used directly by the dashboard. Optional build workers receive only bounded production tasks.</p></div><div className="vault-map"><div><FolderSync size={14} /><span><strong>Resource notes</strong><small>02_Projects/LinkedIn 1M Sprint/Resource Graph</small></span></div><div><Network size={14} /><span><strong>Graph data</strong><small>05_Data/LinkedIn 1M Sprint/graph.json</small></span></div><div><Sparkles size={14} /><span><strong>Build queue</strong><small>06_Artifacts/LinkedIn 1M Sprint/Hermes</small></span></div></div><button className="button primary inspector-cta" onClick={state.vaultSync.folderName ? syncVault : connectVault}><FolderSync size={15} /> {state.vaultSync.folderName ? 'Sync now' : 'Connect Dystopia'}</button></>
  }

  return <div className="page graph-page">
    <PageHeader eyebrow="Content intelligence" title="Resource Graph" description="Trace one idea from source evidence to published result, then turn the learning into the next post." actions={<><button className="button ghost" onClick={state.vaultSync.folderName ? syncVault : connectVault}><FolderSync size={16} /> {state.vaultSync.folderName ? 'Sync Dystopia' : 'Connect Dystopia'}</button><button className="button primary" onClick={() => { setImportError(''); setAdding(true) }}><Plus size={16} /> Add reference</button></>} />

    <div className="graph-value-strip">
      <div><span className={`status-dot ${state.vaultSync.folderName ? 'connected' : ''}`} /><p><strong>{state.vaultSync.folderName ? 'Dystopia connected' : 'Local graph ready'}</strong><small>{syncStatus || 'References, patterns, posts and results stay linked on this device.'}</small></p></div>
      <div><strong>{graph.edges.length}</strong><span>live connections</span></div><div><strong>{measuredPatterns.length}</strong><span>measured patterns</span></div><div><strong>{formatNumber(measuredGraphImpressions)}</strong><span>connected output</span></div><div className="top-connection"><small>Strongest connection</small><strong>{topPattern?.title ?? 'Add more evidence'}</strong></div>
    </div>
    {!canConnectVault() && !state.vaultSync.folderName && <div className="warning-banner compact-warning"><FolderSync size={15} /><div><strong>Direct folder sync needs Chrome or Edge.</strong><span>The graph still works locally in this browser.</span></div></div>}
    <div className="segmented-tabs graph-tabs" role="tablist"><button role="tab" aria-selected={view === 'connections'} onClick={() => setView('connections')}><Network size={14} /> Canvas <Badge tone="accent">{graph.nodes.length}</Badge></button><button role="tab" aria-selected={view === 'library'} onClick={() => setView('library')}><Image size={14} /> References <Badge>{state.workingContent.length}</Badge></button></div>

    {view === 'library' ? <>
      <Panel className="toolbar resource-toolbar"><label className="search-input"><Search size={15} /><input aria-label="Search examples" placeholder="Search author, idea, hook or mechanism…" value={query} onChange={(event) => setQuery(event.target.value)} /></label><label className="compact-field"><span>Format</span><select aria-label="Filter by format" value={format} onChange={(event) => setFormat(event.target.value)}><option value="all">All formats</option>{formats.map((item) => <option key={item}>{item}</option>)}</select></label><div className="toolbar-spacer" /><button className="button ghost small" disabled={selectedResources.length < 2} onClick={() => setCreatingPattern(true)}><GitCompareArrows size={13} /> Connect {selectedResources.length || ''}</button></Panel>
      {selectedResources.length >= 2 && <Panel className="compare-strip"><div className="section-heading"><div><span className="eyebrow">Connection draft</span><h2>What is common across these sources?</h2></div><button className="button ghost small" onClick={() => setSelectedResources([])}>Clear</button></div><div className="compare-grid">{state.workingContent.filter((example) => selectedResources.includes(example.id)).map((example) => <div key={example.id}><DemoLabel label={example.label} /><strong>{example.authorLabel}</strong><span>{example.format} · {example.hookPattern || 'Unclassified hook'}</span><small>{example.reusablePattern || example.analysisSummary || 'Pattern not recorded'}</small></div>)}</div></Panel>}
      {filtered.length === 0 ? <EmptyState title="No references match" body="Change the filters or add a LinkedIn post." /> : <div className="content-card-grid linkedin-feed-grid">{filtered.map((example) => <ReferenceCard key={example.id} resource={example} assets={state.mediaAssets} selected={selectedResources.includes(example.id)} onSelect={(checked) => setSelectedResources((current) => checked ? [...new Set([...current, example.id])] : current.filter((id) => id !== example.id))} onOpen={() => setDetail(example)} onRemove={() => remove(example.id)} />)}</div>}
    </> : <div className="graph-workspace">
      <section className="canvas-shell" aria-label="Content knowledge canvas">
        <div className="canvas-controls"><label className="canvas-search"><Search size={15} /><input aria-label="Search canvas" placeholder="Find a source, pattern or post…" value={graphQuery} onChange={(event) => setGraphQuery(event.target.value)} /></label><div className="canvas-view-toggle" aria-label="Canvas scope"><button className={focusMode ? 'active' : ''} onClick={() => setFocusMode(true)}>Selected path</button><button className={!focusMode ? 'active' : ''} onClick={() => setFocusMode(false)}>All graph</button></div><div className="canvas-filter-row">{(['all', 'reference', 'pattern', 'post', 'result'] as const).map((kind) => <button className={graphKind === kind ? 'active' : ''} key={kind} onClick={() => setGraphKind(kind)}>{kind === 'all' ? 'All' : `${kind}s`}</button>)}</div></div>
        <InfiniteContentCanvas nodes={canvasNodes} edges={graph.edges} selectedNodeId={selectedNode?.id ?? ''} connectedIds={connectedIds} visibleNodeIds={visibleNodeIds} onSelect={selectNode} />
      </section>
      <aside className="graph-inspector">{renderInspector()}</aside>
    </div>}

    {detail && <Modal title={`Reference analysis — ${detail.authorLabel}`} onClose={() => setDetail(null)} wide><div className="resource-detail"><div className="resource-detail-media">{detail.mediaAssetIds?.length || detail.imageReference || detail.videoReference ? <MediaPreview resource={detail} assets={state.mediaAssets} className="detail-media" /> : <div className="text-post-artifact"><span>Text post</span><p>{detail.postText || detail.postNotes || 'Post text unavailable.'}</p></div>}<div className="detail-performance"><div><span>People reached</span><strong>{formatNumber(detail.visibleMembersReached ?? null)}</strong></div><div><span>Impressions</span><strong>{formatNumber(detail.visibleImpressions)}</strong></div><div><span>Saves</span><strong>{formatNumber(detail.visibleSaves ?? null)}</strong></div><div><span>Comments</span><strong>{formatNumber(detail.visibleComments)}</strong></div></div></div><div className="resource-detail-copy"><div className="detail-title"><div><span className="eyebrow">Imported source</span><h2>{detail.authorLabel}</h2></div>{detail.url && <a className="button ghost small" href={detail.url} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open post</a>}</div><div className="source-facts"><span><small>Published</small><strong>{detail.publishedAt ? new Date(detail.publishedAt).toLocaleString() : 'Unavailable'}</strong></span><span><small>Format</small><strong>{detail.format}</strong></span><span><small>Source</small><strong>LinkedIn</strong></span><span><small>Record</small><strong>Read-only</strong></span></div>{(() => { const linkedPatterns = patterns.filter((pattern) => pattern.resourceIds.includes(detail.id)); const postIds = new Set(linkedPatterns.flatMap((pattern) => pattern.contentPieceIds)); const output = state.measurements.filter((measurement) => postIds.has(measurement.postId)).reduce((total, measurement) => total + (measurement.impressions ?? 0), 0); return <div className="value-lens"><div><span>Attention</span><strong>{formatNumber(detail.visibleMembersReached ?? null)}</strong><small>unique people reached</small></div><div><span>Connections</span><strong>{linkedPatterns.length}</strong><small>shared patterns</small></div><div><span>Posts shaped</span><strong>{postIds.size}</strong><small>downstream drafts</small></div><div><span>Downstream value</span><strong>{formatNumber(output)}</strong><small>measured impressions</small></div></div> })()}<section><span className="eyebrow">The post</span><p className="post-copy">{detail.postText || detail.postNotes || 'LinkedIn did not expose the full text.'}</p></section><section><span className="eyebrow">Why it works / test next</span><p>{detail.analysisSummary || detail.whyItWorks || 'Analysis pending.'}</p><ul>{(detail.analysisSignals ?? []).map((signal) => <li key={signal}>{signal}</li>)}</ul></section><section><span className="eyebrow">Connected through</span><div className="connection-pills">{patterns.filter((pattern) => pattern.resourceIds.includes(detail.id)).map((pattern) => <button key={pattern.id} onClick={() => { setDetail(null); setView('connections'); selectNode(`pattern:${pattern.id}`) }}>{pattern.title}</button>)}</div></section></div></div></Modal>}
    {creatingPattern && <Modal title="Create a common point" onClose={() => setCreatingPattern(false)}><form className="form-grid" onSubmit={savePattern}><Field label="Connection title"><input name="title" required placeholder="e.g. Artifact before explanation" /></Field><Field label="Signals" hint="Comma-separated"><input name="signals" placeholder="artifact first, visible proof" /></Field><Field label="Shared principle"><textarea name="principle" required rows={3} placeholder="What stays true across these sources?" /></Field><Field label="Why it matters"><textarea name="summary" required rows={3} placeholder="What value does the connection create?" /></Field><Field label="Recommended next move"><textarea name="nextMove" rows={3} placeholder="What should the next post test?" /></Field><div className="modal-actions"><button className="button ghost" type="button" onClick={() => setCreatingPattern(false)}>Keep sources separate</button><button className="button primary" type="submit">Create connection</button></div></form></Modal>}
    {adding && <Modal title="Add from LinkedIn" onClose={() => !importing && setAdding(false)}><form className="link-import-form" onSubmit={importReference}><div className="import-icon"><Link2 size={20} /></div><h3>Log one working post</h3><p>Paste the public URL and the source facts you can see. Vedant OS analyzes what you supply; it never scrapes LinkedIn.</p><Field label="LinkedIn post URL"><input name="url" aria-label="LinkedIn post URL" type="url" required autoFocus placeholder="https://www.linkedin.com/posts/…" /></Field><Field label="Author as shown"><input name="author" required placeholder="Person or company name" /></Field><Field label="Original post text"><textarea name="postText" required rows={6} placeholder="Paste the original post text exactly. Do not paraphrase here." /></Field><div className="form-grid two"><Field label="Published at"><input name="publishedAt" type="datetime-local" /></Field><Field label="Format"><select name="format" defaultValue="text"><option value="text">Text</option><option value="image">Image</option><option value="document">Document</option><option value="video">Video</option><option value="poll">Poll</option><option value="link">Link</option><option value="article">Article</option></select></Field></div><Field label="Original media"><input name="media" type="file" accept="image/*,video/*,.pdf" /></Field>{importError && <div className="inline-error">{importError}</div>}<div className="source-lock-note"><Check size={15} /><span>Human-supplied source facts become read-only. No server fetch, scraping or hidden enrichment occurs.</span></div><div className="modal-actions"><button className="button ghost" type="button" disabled={importing} onClick={() => setAdding(false)}>Cancel</button><button className="button primary" type="submit" disabled={importing}>{importing ? <><LoaderCircle className="spin" size={15} /> Building node…</> : 'Log source'}</button></div></form></Modal>}
  </div>
}
