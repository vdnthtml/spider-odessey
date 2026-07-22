import { buildKnowledgeGraph, deriveContentPatterns } from './contentGraph'
import { getMediaBlob } from './mediaStore'
import { ALGORITHM_OPERATING_MODEL, buildContentValuePath } from './valuePath'
import type { AppState, ContentPattern, ContentPiece, KnowledgeItem, WorkingContentExample } from './types'

const DB_NAME = 'linkedin-1m-sprint-vault'
const STORE_NAME = 'handles'
const HANDLE_KEY = 'dystopia'
const PROJECT_ROOT = '02_Projects/LinkedIn 1M Sprint/Resource Graph'
const DATA_ROOT = '05_Data/LinkedIn 1M Sprint'
const ARTIFACT_ROOT = '06_Artifacts/LinkedIn 1M Sprint'

type PermissionCapableHandle = FileSystemDirectoryHandle & {
  queryPermission?: (options?: { mode: 'readwrite' }) => Promise<PermissionState>
  requestPermission?: (options?: { mode: 'readwrite' }) => Promise<PermissionState>
}

const openDb = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, 1)
  request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME)
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})

const storeHandle = async (handle: PermissionCapableHandle) => {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put(handle, HANDLE_KEY)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
  db.close()
}

const loadHandle = async () => {
  const db = await openDb()
  const handle = await new Promise<PermissionCapableHandle | undefined>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(HANDLE_KEY)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  db.close()
  return handle
}

const ensurePermission = async (handle: PermissionCapableHandle) => {
  if (await handle.queryPermission?.({ mode: 'readwrite' }) === 'granted') return true
  return await handle.requestPermission?.({ mode: 'readwrite' }) === 'granted'
}

const getDirectory = async (root: FileSystemDirectoryHandle, path: string) => {
  let current = root
  for (const part of path.split('/').filter(Boolean)) current = await current.getDirectoryHandle(part, { create: true })
  return current
}

const writeFile = async (directory: FileSystemDirectoryHandle, name: string, value: string | Blob) => {
  const file = await directory.getFileHandle(name, { create: true })
  const writable = await file.createWritable()
  await writable.write(value)
  await writable.close()
}

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 70) || 'untitled'
const yaml = (value: string) => JSON.stringify(value ?? '')
const wikilink = (folder: string, title: string, id: string) => `[[${folder}/${slug(title)}--${slug(id)}|${title}]]`

const resourceMarkdown = (resource: WorkingContentExample, patterns: ContentPattern[]) => {
  const connectedPatterns = patterns.filter((pattern) => pattern.resourceIds.includes(resource.id))
  return `---
id: ${yaml(resource.id)}
type: linkedin-reference
author: ${yaml(resource.authorLabel)}
url: ${yaml(resource.url)}
format: ${yaml(resource.format)}
published_at: ${yaml(resource.publishedAt ?? '')}
captured_date: ${yaml(resource.capturedDate)}
topics: ${JSON.stringify(resource.topics ?? [])}
impressions: ${resource.visibleImpressions ?? 'null'}
members_reached: ${resource.visibleMembersReached ?? 'null'}
reactions: ${resource.visibleReactions ?? 'null'}
comments: ${resource.visibleComments ?? 'null'}
reposts: ${resource.visibleReposts ?? 'null'}
---

# ${resource.authorLabel} — ${resource.hookPattern || resource.format}

## Original post

${resource.postText || resource.postNotes || '_Text not captured._'}

## Media and transcript

${resource.mediaDescription || '_No visual analysis yet._'}

${resource.transcript ? `### Transcript\n\n${resource.transcript}` : ''}

## Analysis

${resource.analysisSummary || resource.whyItWorks || '_Awaiting analysis._'}

${(resource.analysisSignals ?? []).map((signal) => `- ${signal}`).join('\n')}

## Performance snapshots

${resource.metricSnapshots?.length ? resource.metricSnapshots.map((snapshot) => `- ${snapshot.capturedAt} (${snapshot.checkpoint}) — ${snapshot.membersReached ?? 'unknown'} reached, ${snapshot.impressions ?? 'unknown'} impressions, ${snapshot.reactions ?? 'unknown'} reactions, ${snapshot.comments ?? 'unknown'} comments`).join('\n') : '- Not measured yet.'}

## Reusable mechanism

${resource.reusablePattern || '_Not classified._'}

## Connections

${connectedPatterns.length ? connectedPatterns.map((pattern) => `- ${wikilink('Patterns', pattern.title, pattern.id)}`).join('\n') : '- No pattern connection yet.'}
`
}

const patternMarkdown = (pattern: ContentPattern, state: AppState) => `---
id: ${yaml(pattern.id)}
type: content-pattern
origin: ${pattern.origin}
signals: ${JSON.stringify(pattern.signals)}
---

# ${pattern.title}

${pattern.summary}

## Reference resources

${pattern.resourceIds.map((id) => { const resource = state.workingContent.find((item) => item.id === id); return resource ? `- ${wikilink('Resources', resource.authorLabel, resource.id)}` : '' }).filter(Boolean).join('\n') || '- None'}

## Experiments

${pattern.experimentIds.map((id) => { const experiment = state.experiments.find((item) => item.id === id); return experiment ? `- [[Experiments/${slug(experiment.title)}--${slug(id)}|${experiment.title}]]` : '' }).filter(Boolean).join('\n') || '- None'}

## Generated posts

${pattern.contentPieceIds.map((id) => { const piece = state.contentPieces.find((item) => item.id === id); return piece ? `- [[Generated Posts/${slug(piece.title)}--${slug(id)}|${piece.title}]]` : '' }).filter(Boolean).join('\n') || '- None'}
`

export const knowledgeMarkdown = (item: KnowledgeItem, state: AppState) => {
  const connected = state.contentPieces.filter((piece) => piece.sourceMaterialIds.includes(item.id))
  return `---
id: ${yaml(item.id)}
type: vedant-source
kind: ${yaml(item.kind)}
proof_status: ${yaml(item.proofStatus)}
source_url: ${yaml(item.sourceUrl)}
label: ${yaml(item.label)}
---

# ${item.title}

${item.body}

## Source boundary

This record is explicit user-entered source material. The website may connect it downstream but must not invent Vedant's thinking.

## Linked content

${connected.length ? connected.map((piece) => `- ${wikilink('Generated Posts', piece.title, piece.id)}`).join('\n') : '- None yet.'}
`
}

export const algorithmModelMarkdown = () => `---
type: linkedin-feed-operating-model
evidence_class: verified-platform-facts-plus-testable-hypotheses
---

# LinkedIn Feed Operating Model

## Verified platform facts

- **Semantic relevance:** LinkedIn has disclosed semantic retrieval intended to match professional content to member interests and interaction history.
- **Consumption:** Skip, click, Long dwell, and related consumption behavior are disclosed prediction targets.
- **Active interaction:** Comments, saves, sends, reactions, and reposts are useful observable outcomes; exact weights are not public.
- **Freshness and affinity:** Recent post, interaction, popularity, and relationship context can update recommendation behavior.

## Operating rule

${ALGORITHM_OPERATING_MODEL.operatingRule}

## Evidence boundary

${ALGORITHM_OPERATING_MODEL.boundary}

- Do not invent exact weights, universal golden-hour rules, or guaranteed format winners.
- Treat format and timing recommendations as hypotheses until Vedant's own normalized results support a decision.
- Separate algorithm delivery, audience resonance, and ICP quality before scaling.
`

export const generatedPostMarkdown = (piece: ContentPiece, state: AppState) => {
  const path = buildContentValuePath(state, piece)
  const latest = path.latestMeasurement
  const researchPackets = state.researchPackets.filter((packet) => path.experiment?.researchPacketIds.includes(packet.id) || packet.connectedContentIds.includes(piece.id))
  const vedantLinks = path.vedantSources.map((item) => `- ${wikilink('Vedant Brain', item.title, item.id)} — ${item.kind.replaceAll('_', ' ')} · ${item.proofStatus.replaceAll('_', ' ')}`)
  const referenceLinks = path.referenceSources.map((item) => `- ${wikilink('Resources', item.authorLabel, item.id)} — ${item.hookPattern || item.mechanism || item.format}`)
  const patternLinks = path.patterns.map((item) => `- ${wikilink('Patterns', item.title, item.id)} — ${item.principle || item.summary}`)
  return `---
id: ${yaml(piece.id)}
type: generated-post
status: ${yaml(piece.approvalStatus)}
published_at: ${yaml(piece.publishedAt ?? '')}
public_post_url: ${yaml(piece.publicPostUrl ?? '')}
persona_id: ${yaml(piece.personaId ?? '')}
icp_id: ${yaml(piece.icpId)}
value_proposition_id: ${yaml(piece.valuePropositionId)}
format: ${yaml(piece.format)}
funnel_stage: ${yaml(piece.funnelStage ?? '')}
brand_pillar_id: ${yaml(piece.brandPillarId ?? '')}
candidate_batch_id: ${yaml(piece.candidateBatchId ?? '')}
candidate_status: ${yaml(piece.candidateStatus ?? 'standalone')}
champion_score: ${piece.championScore?.total ?? 'null'}
source_ids: ${JSON.stringify(piece.sourceMaterialIds)}
pattern_ids: ${JSON.stringify(piece.patternIds ?? [])}
---

# ${piece.title}

## Final copy

${piece.finalCopy || piece.draft || '_No copy yet._'}

## Source ledger

### Vedant Brain

${vedantLinks.join('\n') || '- **Missing.** Approval must remain blocked until Vedant supplies an explicit thought, proof, or decision.'}

### External evidence

${referenceLinks.join('\n') || '- No public reference attached. A verified first-party proof record may satisfy the evidence requirement.'}

### Reusable patterns

${patternLinks.join('\n') || '- No reusable pattern attached yet.'}

### Research packets

${researchPackets.length ? researchPackets.map((packet) => `- ${packet.question} — ${packet.confidence} confidence\n  - Evidence: ${packet.claimsEvidence}\n  - Sources: ${packet.sources.join('; ')}`).join('\n') : '- No research packet attached.'}

## Audience and value contract

- Persona: ${path.persona?.name ?? 'Missing'}
- ICP: ${path.icp?.name ?? 'Missing'}
- Promised value: ${path.value?.name ?? 'Missing'}${path.value?.promise ? ` — ${path.value.promise}` : ''}
- Semantic match: ${path.semanticMatch}

## LinkedIn distribution hypothesis

- Format: ${piece.format}
- Primary observable signal: ${path.algorithmObjective.primarySignal}
- Secondary quality signal: ${path.algorithmObjective.secondarySignal}
- Why this format: ${path.algorithmObjective.rationale}
- Boundary: ${ALGORITHM_OPERATING_MODEL.boundary}

## Measurement contract

${path.measurementContract}

## Latest result

${latest ? `- Checkpoint available: ${latest.checkpoint}\n- Owner analytics are retained in the restricted local workspace and intentionally excluded from the general Dystopia graph.\n- Decision-safe synthesis: ${path.nextAction}` : '- No verified result yet. Do not fabricate performance.'}

## Next action

${path.nextAction}
`
}

export const canConnectVault = () => typeof (window as Window & { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'

export const connectDystopiaFolder = async () => {
  const picker = (window as Window & { showDirectoryPicker?: (options: { mode: 'readwrite'; id: string }) => Promise<PermissionCapableHandle> }).showDirectoryPicker
  if (!picker) throw new Error('Folder sync needs a Chromium browser with local folder access.')
  const handle = await picker({ mode: 'readwrite', id: 'linkedin-dystopia-vault' })
  if (handle.name.toLowerCase() !== 'dystopia') throw new Error('Choose the folder named “Dystopia” so files cannot be written to the wrong vault.')
  await storeHandle(handle)
  return handle.name
}

export const syncDystopia = async (state: AppState) => {
  const handle = await loadHandle()
  if (!handle) throw new Error('Connect the Dystopia folder first.')
  if (!await ensurePermission(handle)) throw new Error('Write permission for Dystopia was not granted.')
  const root = await getDirectory(handle, PROJECT_ROOT)
  const dataRoot = await getDirectory(handle, DATA_ROOT)
  const artifactRoot = await getDirectory(handle, ARTIFACT_ROOT)
  const resourcesDir = await getDirectory(root, 'Resources')
  const patternsDir = await getDirectory(root, 'Patterns')
  const experimentsDir = await getDirectory(root, 'Experiments')
  const generatedDir = await getDirectory(root, 'Generated Posts')
  const knowledgeDir = await getDirectory(root, 'Vedant Brain')
  const algorithmDir = await getDirectory(root, 'Algorithm')
  const mediaDir = await getDirectory(dataRoot, 'Reference Media')
  const hermesDir = await getDirectory(artifactRoot, 'Hermes')
  const patterns = deriveContentPatterns(state)

  await Promise.all(state.workingContent.map((resource) => writeFile(resourcesDir, `${slug(resource.authorLabel)}--${slug(resource.id)}.md`, resourceMarkdown(resource, patterns))))
  await Promise.all(patterns.map((pattern) => writeFile(patternsDir, `${slug(pattern.title)}--${slug(pattern.id)}.md`, patternMarkdown(pattern, state))))
  await Promise.all(state.experiments.map((experiment) => writeFile(experimentsDir, `${slug(experiment.title)}--${slug(experiment.id)}.md`, `---\nid: ${yaml(experiment.id)}\ntype: experiment\nstage: ${experiment.stage}\ndecision: ${experiment.decision}\n---\n\n# ${experiment.title}\n\n${experiment.hypothesis}\n\n## Learning\n\n${experiment.learning || '_Not concluded._'}\n`)))
  await Promise.all(state.knowledge.map((item) => writeFile(knowledgeDir, `${slug(item.title)}--${slug(item.id)}.md`, knowledgeMarkdown(item, state))))
  await writeFile(algorithmDir, 'linkedin-feed-operating-model.md', algorithmModelMarkdown())
  await Promise.all(state.contentPieces.map((piece) => writeFile(generatedDir, `${slug(piece.title)}--${slug(piece.id)}.md`, generatedPostMarkdown(piece, state))))
  await Promise.all(state.mediaAssets.map(async (asset) => {
    const blob = await getMediaBlob(asset.id)
    if (blob) await writeFile(mediaDir, `${slug(asset.resourceId)}--${asset.id}--${asset.name.replace(/[^a-zA-Z0-9._-]+/g, '-')}`, blob)
  }))

  const exportedAt = new Date().toISOString()
  const valuePaths = state.contentPieces.map((piece) => { const path = buildContentValuePath(state, piece); return { contentPieceId: piece.id, vedantSourceIds: path.vedantSources.map((item) => item.id), referenceSourceIds: path.referenceSources.map((item) => item.id), patternIds: path.patterns.map((item) => item.id), researchPacketIds: path.experiment?.researchPacketIds ?? [], semanticMatch: path.semanticMatch, algorithmObjective: path.algorithmObjective, measurementContract: path.measurementContract, sourceReady: path.sourceReady, nextAction: path.nextAction } })
  const syncedState: AppState = { ...state, vaultSync: { ...state.vaultSync, lastSyncedAt: exportedAt } }
  const graph = { schemaVersion: 4, exportedAt, algorithmModel: ALGORITHM_OPERATING_MODEL, profileAccount: state.profileAccount, profileAudit: state.profileAudit, brandPillars: state.brandPillars, funnelTargets: state.funnelTargets, interviewQuestions: state.interviewQuestions, candidateBatches: state.candidateBatches, analyticsImportReceipts: state.analyticsImportReceipts.map(({ fileName: _fileName, errors: _errors, ...receipt }) => receipt), personas: state.personas, icps: state.icps, valuePropositions: state.valuePropositions, touchpoints: state.touchpoints, knowledge: state.knowledge, researchPackets: state.researchPackets, resources: state.workingContent, patterns, experiments: state.experiments, generatedPosts: state.contentPieces, valuePaths, restrictedOwnerData: { measurementsExcluded: true, measurementCount: state.measurements.length, audienceReactionTextExcluded: true, audienceReactionCount: state.audienceReactions.length, profileAnalyticsExcluded: true, profileAnalyticsCount: state.profileAnalytics.length, boundary: 'Exact owner analytics and third-party comment text remain in the restricted local application workspace. Dystopia receives decision-safe synthesis only.' }, schedule: state.schedule, edges: buildKnowledgeGraph(syncedState).edges, mediaAssets: state.mediaAssets }
  await writeFile(dataRoot, 'content-graph.json', JSON.stringify(graph, null, 2))
  await writeFile(dataRoot, 'reference-performance.json', JSON.stringify(state.workingContent.map((resource) => ({ resourceId: resource.id, url: resource.url, snapshots: resource.metricSnapshots ?? [] })), null, 2))
  const referenceTasks = state.workingContent.filter((resource) => !resource.analysisSummary || (resource.mediaAssetIds?.length && !resource.mediaDescription)).map((resource) => ({ type: 'enrich_reference', resourceId: resource.id, resourceFile: `Resources/${slug(resource.authorLabel)}--${slug(resource.id)}.md`, needs: [!resource.analysisSummary && 'text_analysis', resource.mediaAssetIds?.length && !resource.mediaDescription && 'media_analysis'].filter(Boolean) }))
  const sourceTasks = state.contentPieces.map((piece) => buildContentValuePath(state, piece)).filter((path) => !path.sourceReady).map((path) => ({ type: 'source_path_blocked', contentPieceId: path.piece.id, postFile: `Generated Posts/${slug(path.piece.title)}--${slug(path.piece.id)}.md`, nextAction: path.nextAction, boundary: 'A build worker may surface the gap but must not invent Vedant source material.' }))
  await writeFile(hermesDir, 'inbox.json', JSON.stringify({ schemaVersion: 2, generatedAt: new Date().toISOString(), tasks: [...referenceTasks, ...sourceTasks] }, null, 2))
  await writeFile(hermesDir, 'README.md', '# Optional Hermes build bridge\n\n`inbox.json` contains bounded build and reference-enrichment work. `05_Data/LinkedIn 1M Sprint/content-graph.json` is the canonical machine-readable graph. Hermes is not part of the chat or generation runtime; the website remains the owner of structured records.\n')
  return { folderName: handle.name, syncedAt: exportedAt, patternCount: patterns.length }
}
