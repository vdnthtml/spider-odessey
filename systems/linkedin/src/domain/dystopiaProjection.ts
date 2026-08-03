import { digestObject } from './digest'
import { projectEnvironment } from './environment'
import type { AppState, EnvironmentClass } from './types'

export const DYSTOPIA_PROJECTION_VERSION = 'p00-public-projection-v1'
export const DYSTOPIA_ALLOWED_FIELDS = [
  'knowledge.id', 'knowledge.kind', 'knowledge.title', 'knowledge.proofStatus',
  'references.id', 'references.url', 'references.authorLabel', 'references.sourceType', 'references.format', 'references.hookPattern', 'references.mechanism',
  'publications.id', 'publications.contentPieceId', 'publications.canonicalUrl', 'publications.platformPublicationId', 'publications.publishedAt', 'publications.finalTextHash', 'publications.assetManifestHash',
  'capabilities.id', 'capabilities.status', 'capabilities.statement',
] as const

export const buildDystopiaProjection = (state: AppState, input: { generatedAt: string; environmentClass: EnvironmentClass; status: 'partial' | 'terminal' }) => {
  if (Number.isNaN(Date.parse(input.generatedAt))) throw new Error('Projection generation timestamp must be supplied and valid.')
  if (state.workspaceMode !== input.environmentClass) throw new Error('Projection environment must match the active repository query boundary.')
  const scoped = projectEnvironment(state, input.environmentClass)
  const publicKnowledge = scoped.knowledge.filter((item) => item.contentApproved === true && ['public_safe_source', 'public_approved', 'published'].includes(item.privacyClass ?? ''))
  const knowledge = publicKnowledge.map((item) => ({ id: item.id, kind: item.kind, title: item.title, proofStatus: item.proofStatus }))
  const references = scoped.workingContent.filter((item) => item.provenance !== 'demo').map((item) => ({ id: item.id, url: item.url, authorLabel: item.authorLabel, sourceType: item.sourceType, format: item.format, hookPattern: item.hookPattern, mechanism: item.mechanism }))
  const publications = scoped.publications.map((receipt) => ({ id: receipt.id, contentPieceId: receipt.contentPieceId, canonicalUrl: receipt.canonicalUrl, platformPublicationId: receipt.platformPublicationId, publishedAt: receipt.publishedAt, finalTextHash: receipt.finalTextHash, assetManifestHash: receipt.assetManifestHash }))
  const capabilities = scoped.capabilities.map(({ id, status, statement }) => ({ id, status, statement }))
  const deterministicState = { projectionVersion: DYSTOPIA_PROJECTION_VERSION, environmentClass: input.environmentClass, status: input.status, knowledge, references, publications, capabilities }
  const inputRecords = [...scoped.knowledge, ...scoped.workingContent, ...scoped.publications]
  const inputRecordIds = inputRecords.map((record) => record.id).sort()
  const inputHashes = inputRecords.map((record) => ({ id: record.id, hash: digestObject(record) })).sort((a, b) => a.id.localeCompare(b.id))
  const omittedPrivateFieldCount = scoped.knowledge.length + scoped.contentPieces.filter((piece) => !piece.publishedAt).length + scoped.audienceReactions.length + scoped.measurements.length
  const stateHash = digestObject(deterministicState)
  const statePath = `content-public-projection-${input.environmentClass}-${stateHash}.json`
  const execution = { generatedAt: new Date(input.generatedAt).toISOString() }
  return { ...deterministicState, execution, receipt: { projectionVersion: DYSTOPIA_PROJECTION_VERSION, inputRecordIds, inputHashes, allowedFields: [...DYSTOPIA_ALLOWED_FIELDS], omittedPrivateFieldCount, stateHash, statePath, outputHash: stateHash, environmentClass: input.environmentClass, status: input.status, execution } }
}
