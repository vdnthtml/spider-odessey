import { describe, expect, it } from 'vitest'
import { carouselFactoryBrief, carouselSlideSvg } from '../src/domain/carouselPresentation'
import { generateAgentArtifact } from '../src/domain/contentAgent'
import { createDemoState } from '../src/domain/seed'

describe('carousel presentation', () => {
  it('exports a production-sized accessible SVG without unescaped slide copy', () => {
    const artifact = generateAgentArtifact(createDemoState(), 'Create a carousel about systems')
    artifact.slides[0].title = 'Proof & judgment < speed'
    const svg = carouselSlideSvg(artifact, artifact.slides[0])
    expect(svg).toContain('width="1080" height="1350"')
    expect(svg).toContain('Proof &amp; judgment &lt; speed')
    expect(svg).toContain('<title id="title">')
  })

  it('exports the live artifact as a Carousel Factory production brief', () => {
    const artifact = generateAgentArtifact(createDemoState(), 'Create a carousel about systems')
    artifact.theme = 'editorial-bone'
    const brief = JSON.parse(carouselFactoryBrief(artifact))
    expect(brief.theme).toBe('editorial-bone')
    expect(brief.slides).toHaveLength(artifact.slides.length)
    expect(brief.production.outputs).toContain('PDF')
  })
})
