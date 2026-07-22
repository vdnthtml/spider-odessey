import type { AppState, ContentPiece } from './types'

export interface StudioAssetSpec {
  treatment: 'no_asset' | 'annotated_artifact' | 'native_carousel' | 'vertical_video'
  dimensions: string
  sourceProof: string[]
  headline: string
  panels: string[]
  artDirection: string
  productionPrompt: string
  altText: string
  qaChecklist: string[]
  filename: string
}

const clean = (value: string, length = 150) => value.replace(/\s+/g, ' ').trim().slice(0, length).replace(/[,:;\s]+$/, '')
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 54) || 'linkedin-asset'

export const buildStudioAssetSpec = (state: AppState, piece: ContentPiece): StudioAssetSpec => {
  const vedantSources = state.knowledge.filter((source) => piece.sourceMaterialIds.includes(source.id))
  const references = state.workingContent.filter((source) => piece.sourceMaterialIds.includes(source.id))
  const sourceProof = [
    ...vedantSources.filter((source) => source.kind === 'proof' && source.proofStatus === 'verified').map((source) => `Verified Vedant proof: ${source.title}`),
    ...references.map((source) => `Reference mechanism: ${source.authorLabel} — ${source.mechanism || source.reusablePattern || source.hookPattern}`),
  ]
  const treatment = piece.format === 'document' ? 'native_carousel' : piece.format === 'video' ? 'vertical_video' : piece.format === 'image' ? 'annotated_artifact' : 'no_asset'
  const dimensions = treatment === 'native_carousel' ? '1080×1350 px per page · PDF' : treatment === 'vertical_video' ? '1080×1920 px · 9:16' : treatment === 'annotated_artifact' ? '1200×1500 px · 4:5 PNG' : 'No media required'
  const paragraphs = (piece.finalCopy.trim() || piece.draft).split(/\n\n+/).map((paragraph) => clean(paragraph)).filter(Boolean)
  const panels = treatment === 'native_carousel'
    ? [piece.hookText || paragraphs[0] || piece.title, piece.retentionBridge || paragraphs[1] || 'Name the tension', ...paragraphs.slice(2, 5), piece.ctaText || piece.distributionGoal || 'Land the operating rule'].slice(0, 6)
    : treatment === 'vertical_video'
      ? [piece.hookText || paragraphs[0] || piece.title, piece.retentionBridge || 'Show the mechanism', piece.distributionGoal || 'Deliver the payoff']
      : treatment === 'annotated_artifact'
        ? [piece.hookText || piece.title, sourceProof[0] || 'Proof missing — attach a real artifact before production', piece.distributionGoal || 'Reader payoff']
        : []
  const headline = clean(piece.hookText || paragraphs[0] || piece.title, 90)
  const artDirection = 'Editorial systems aesthetic: deep obsidian field, warm white typography, restrained acid-lime accent, one dominant visual hierarchy, generous negative space, sharp diagram lines, no decorative gradients, no stock-photo language.'
  const productionPrompt = [
    `Produce a ${treatment.replaceAll('_', ' ')} for a LinkedIn ${piece.format} post at ${dimensions}.`,
    `Headline: ${headline}`,
    `Reader outcome: ${piece.distributionGoal || 'Not supplied — do not invent one.'}`,
    `Panels/scenes: ${panels.length ? panels.map((panel, index) => `${index + 1}. ${panel}`).join(' | ') : 'No asset; keep the post text-only.'}`,
    `Proof allowed: ${sourceProof.length ? sourceProof.join(' | ') : 'None verified. Do not fabricate screenshots, metrics, logos, interfaces, quotes, or first-person events.'}`,
    `Art direction: ${artDirection}`,
    'Do not fabricate screenshots, metrics, logos, interfaces, quotes, people, or first-person events.',
    'Keep all claims source-bound. If a real screenshot or artifact is required but missing, return a production blocker instead of generating fake evidence.',
  ].join('\n')
  return {
    treatment,
    dimensions,
    sourceProof,
    headline,
    panels,
    artDirection,
    productionPrompt,
    altText: treatment === 'no_asset' ? 'Text-only LinkedIn post; no visual asset.' : clean(`${treatment.replaceAll('_', ' ')} explaining ${piece.title}. ${piece.distributionGoal || ''}`, 220),
    qaChecklist: ['All visible claims trace to the source ledger.', 'No invented interface, quote, metric, logo, person, or screenshot.', 'Opening remains readable at 320 px width.', 'One clear hierarchy; remove any decorative element that does not carry meaning.', 'Export at the declared dimensions and verify alt text before approval.'],
    filename: `${slug(piece.title)}-${treatment}.${treatment === 'native_carousel' ? 'pdf' : treatment === 'vertical_video' ? 'mp4' : treatment === 'no_asset' ? 'txt' : 'png'}`,
  }
}
