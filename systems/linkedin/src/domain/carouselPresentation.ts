import type { AgentArtifact, AgentCarouselSlide, CarouselTheme } from './types'

export const carouselThemes: Array<{ id: CarouselTheme; label: string; description: string }> = [
  { id: 'war-room-ledger', label: 'War Room Ledger', description: 'Operational, dense and evidence-led' },
  { id: 'signal-dark', label: 'Signal Dark', description: 'High-contrast, cinematic and direct' },
  { id: 'editorial-bone', label: 'Editorial Bone', description: 'Warm editorial page with sharp typography' },
  { id: 'proof-light', label: 'Proof Light', description: 'Clean proof card for frameworks and data' },
]

const palettes: Record<CarouselTheme, { bg: string; panel: string; text: string; muted: string; accent: string; rule: string }> = {
  'war-room-ledger': { bg: '#11130f', panel: '#1b1e17', text: '#f1f0e8', muted: '#a6aa98', accent: '#d6ff4b', rule: '#363c2e' },
  'signal-dark': { bg: '#090a10', panel: '#151827', text: '#f5f6ff', muted: '#a4a8c0', accent: '#7c82ff', rule: '#30354f' },
  'editorial-bone': { bg: '#ece7dd', panel: '#f5f1e9', text: '#191712', muted: '#706a5e', accent: '#b13a28', rule: '#c8c0b2' },
  'proof-light': { bg: '#f4f6f2', panel: '#ffffff', text: '#142018', muted: '#657169', accent: '#157a4f', rule: '#d6ded8' },
}

const xml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[character] ?? character))

const wrap = (value: string, maxCharacters: number, maxLines: number) => {
  const words = value.trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  for (const word of words) {
    const current = lines[lines.length - 1]
    if (!current || `${current} ${word}`.length > maxCharacters) lines.push(word)
    else lines[lines.length - 1] = `${current} ${word}`
  }
  if (lines.length > maxLines) {
    const visible = lines.slice(0, maxLines)
    visible[maxLines - 1] = `${visible[maxLines - 1].replace(/[.,;:]?$/, '')}…`
    return visible
  }
  return lines
}

const textLines = (lines: string[], x: number, y: number, lineHeight: number, attrs: string) => lines.map((line, index) => `<text x="${x}" y="${y + index * lineHeight}" ${attrs}>${xml(line)}</text>`).join('\n')

export const carouselSlideSvg = (artifact: AgentArtifact, slide: AgentCarouselSlide) => {
  const theme = artifact.theme ?? 'war-room-ledger'
  const colors = palettes[theme]
  const titleLines = wrap(slide.title, 25, 5)
  const bodyLines = wrap(slide.body, 54, 7)
  const titleSize = titleLines.length > 3 ? 74 : 86
  const bodyY = 350 + titleLines.length * 94
  const bulletMarkup = slide.bullets?.slice(0, 5).map((bullet, index) => {
    const lineY = bodyY + bodyLines.length * 43 + 70 + index * 68
    return `<circle cx="102" cy="${lineY - 8}" r="7" fill="${colors.accent}"/><text x="132" y="${lineY}" fill="${colors.text}" font-family="Inter, Arial, sans-serif" font-size="30">${xml(bullet)}</text>`
  }).join('\n') ?? ''
  const statsMarkup = slide.stats?.slice(0, 3).map((stat, index) => {
    const x = 82 + index * 306
    return `<rect x="${x}" y="1030" width="276" height="138" rx="18" fill="${colors.panel}" stroke="${colors.rule}"/><text x="${x + 24}" y="1090" fill="${colors.accent}" font-family="Inter, Arial, sans-serif" font-size="44" font-weight="750">${xml(stat.value)}</text><text x="${x + 24}" y="1135" fill="${colors.muted}" font-family="Inter, Arial, sans-serif" font-size="23">${xml(stat.label)}</text>`
  }).join('\n') ?? ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350" role="img" aria-labelledby="title description">
  <title id="title">${xml(slide.title)}</title><desc id="description">${xml(slide.body)}</desc>
  <rect width="1080" height="1350" fill="${colors.bg}"/>
  <rect x="54" y="54" width="972" height="1242" rx="30" fill="${colors.panel}" stroke="${colors.rule}" stroke-width="2"/>
  <rect x="82" y="86" width="82" height="8" rx="4" fill="${colors.accent}"/>
  <text x="82" y="146" fill="${colors.accent}" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="3">${xml((slide.eyebrow || 'VEDANT OS / GENERATION SPACE').toUpperCase())}</text>
  ${textLines(titleLines, 82, 270, 94, `fill="${colors.text}" font-family="Inter, Arial, sans-serif" font-size="${titleSize}" font-weight="760" letter-spacing="-2"`)}
  ${textLines(bodyLines, 84, bodyY, 43, `fill="${colors.muted}" font-family="Inter, Arial, sans-serif" font-size="31"`)}
  ${bulletMarkup}
  ${statsMarkup}
  <line x1="82" y1="1215" x2="998" y2="1215" stroke="${colors.rule}"/>
  <text x="82" y="1260" fill="${colors.muted}" font-family="Inter, Arial, sans-serif" font-size="21">VEDANT SWAMI</text>
  <text x="998" y="1260" text-anchor="end" fill="${colors.text}" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="700">${String(slide.number).padStart(2, '0')} / ${String(artifact.slides.length).padStart(2, '0')}</text>
</svg>`
}

export const carouselFactoryBrief = (artifact: AgentArtifact) => JSON.stringify({
  schemaVersion: 1,
  generator: 'Vedant OS generation space',
  title: artifact.title,
  theme: artifact.theme ?? 'war-room-ledger',
  caption: artifact.copy,
  sources: artifact.sourceIds.map((id, index) => ({ id, label: artifact.sourceLabels[index] ?? id })),
  slides: artifact.slides.map((slide) => ({
    number: slide.number,
    type: slide.type ?? 'statement',
    eyebrow: slide.eyebrow ?? '',
    title: slide.title,
    body: slide.body,
    bullets: slide.bullets ?? [],
    stats: slide.stats ?? [],
  })),
  production: {
    target: 'Carousel Factory',
    dimensions: '1080x1350',
    outputs: ['editable HTML', 'PNG slides', 'PDF', 'caption', 'alt text', 'QA report'],
    note: 'Run through the governed Carousel Factory proof and claim gates before publication.',
  },
}, null, 2)
