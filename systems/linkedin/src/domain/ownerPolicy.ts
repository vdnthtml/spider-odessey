import { digestObject, sha256Hex } from './digest'
import type { AppState, ContentPiece, EnvironmentClass, PublicationApprovalBinding } from './types'

export const OWNER_DECISION_POLICY_VERSION = 'owner-p02-v1' as const

export const finalTextHash = (piece: ContentPiece) => sha256Hex(piece.finalCopy)

const BUNDLED_ASSET_MANIFEST: Readonly<Record<string, Readonly<{ size: number; sha256: string }>>> = Object.freeze({
  '/assets/post-connected-system.png': Object.freeze({ size: 1_337_671, sha256: 'e3ff2274aff8c9e60813993d2010fb7d4a5b77755690830a2100659d29568bdf' }),
  '/assets/post-content-lifecycle.png': Object.freeze({ size: 1_973_172, sha256: 'a3e137f75b34a596d676f96793ffe992b4d574825ec5baa527cf87efe1fbb117' }),
  '/assets/post-operator-canvas.png': Object.freeze({ size: 1_556_022, sha256: '99e5cc707e855a2a4f3d3269f29de815f72fa6256d5351501c922b51e2c143e7' }),
})
const SHA256 = /^[a-f0-9]{64}$/

export const assetManifest = (state: AppState, piece: ContentPiece) => {
  const stored = state.mediaAssets.filter((asset) => asset.resourceId === piece.id).map((asset) => ({ id: asset.id, name: asset.name, mimeType: asset.mimeType, size: asset.size, sha256: asset.contentSha256 ?? null })).sort((a, b) => a.id.localeCompare(b.id))
  const references = [...piece.imageReferences].sort().map((reference) => {
    if (reference.startsWith('local-media:')) {
      const asset = stored.find((item) => item.id === reference.slice('local-media:'.length))
      return { reference, size: asset?.size ?? null, sha256: asset?.sha256 ?? null }
    }
    const immutable = BUNDLED_ASSET_MANIFEST[reference]
    return { reference, size: immutable?.size ?? null, sha256: immutable?.sha256 ?? null }
  })
  return { format: piece.format, assetBrief: piece.assetBrief, references, stored }
}

export const assetDigestBlockers = (state: AppState, piece: ContentPiece) => {
  const manifest = assetManifest(state, piece)
  const blockers: string[] = []
  for (const asset of manifest.stored) if (!asset.sha256 || !SHA256.test(asset.sha256)) blockers.push(`Stored asset ${asset.id} has no verified content SHA-256.`)
  for (const reference of manifest.references) if (!reference.sha256 || !SHA256.test(reference.sha256)) blockers.push(`Asset reference ${reference.reference} is not bound to verified bytes.`)
  return blockers
}

export const assetManifestHash = (state: AppState, piece: ContentPiece) => digestObject(assetManifest(state, piece))

export const approvalScopeHash = (state: AppState, piece: ContentPiece) => digestObject({
  policyVersion: OWNER_DECISION_POLICY_VERSION,
  contentPieceId: piece.id,
  finalTextHash: finalTextHash(piece),
  assetManifestHash: assetManifestHash(state, piece),
  environmentClass: piece.environmentClass ?? piece.label,
})

export const approveExactPublication = (state: AppState, piece: ContentPiece, approver: string, approvedAt: string): ContentPiece => {
  if (!approver.trim()) throw new Error('P02 approval requires an identified human approver.')
  if (!piece.finalCopy.trim()) throw new Error('P02 approval cannot bind blank final copy.')
  const assetBlockers = assetDigestBlockers(state, piece)
  if (assetBlockers.length) throw new Error(`P02 approval cannot bind unverifiable assets: ${assetBlockers.join(' ')}`)
  const environmentClass = (piece.environmentClass ?? piece.label) as EnvironmentClass
  const binding: PublicationApprovalBinding = {
    policyVersion: OWNER_DECISION_POLICY_VERSION,
    contentPieceId: piece.id,
    finalTextHash: finalTextHash(piece),
    assetManifestHash: assetManifestHash(state, piece),
    approvalScopeHash: approvalScopeHash(state, piece),
    approver: approver.trim(),
    approvedAt,
    environmentClass,
  }
  return { ...piece, approvalStatus: 'approved', approvalAuditNote: `Exact text and asset manifest approved by ${binding.approver} under ${binding.policyVersion} at ${approvedAt}.`, publicationApproval: binding }
}

export const p02ApprovalBlockers = (state: AppState, piece: ContentPiece) => {
  const approval = piece.publicationApproval
  if (!approval) return ['P02 exact final text and asset approval is missing.']
  const environmentClass = piece.environmentClass ?? piece.label
  const blockers: string[] = []
  blockers.push(...assetDigestBlockers(state, piece))
  if (approval.policyVersion !== OWNER_DECISION_POLICY_VERSION) blockers.push('P02 policy version does not match.')
  if (approval.contentPieceId !== piece.id) blockers.push('Approval belongs to a different draft or route.')
  if (approval.environmentClass !== environmentClass) blockers.push('Approval environment lineage does not match.')
  if (approval.finalTextHash !== finalTextHash(piece)) blockers.push('Approved final text hash no longer matches.')
  if (approval.assetManifestHash !== assetManifestHash(state, piece)) blockers.push('Approved asset manifest hash no longer matches.')
  if (approval.approvalScopeHash !== approvalScopeHash(state, piece)) blockers.push('Approval scope hash no longer matches.')
  if (!approval.approver.trim() || Number.isNaN(Date.parse(approval.approvedAt))) blockers.push('Approval provenance is incomplete.')
  return blockers
}

export const invalidatePublicationApproval = (piece: ContentPiece, reason: string): ContentPiece => ({
  ...piece,
  approvalStatus: piece.approvalStatus === 'approved' ? 'ready' : piece.approvalStatus,
  approvalAuditNote: reason,
  publicationApproval: null,
  contentApprovalDigest: null,
})
