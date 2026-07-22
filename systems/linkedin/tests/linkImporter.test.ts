import { beforeEach, describe, expect, it, vi } from 'vitest'
import { importLinkData } from '../src/domain/linkImporter'

describe('compliant LinkedIn reference intake', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('normalizes human-supplied source facts without fetching or scraping LinkedIn', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const result = await importLinkData({
      url: 'https://www.linkedin.com/posts/1',
      author: 'Author',
      description: 'Body supplied by the operator.',
      publishedAt: '2026-07-18T10:00',
      format: 'image',
    })

    expect(result.author).toBe('Author')
    expect(result.description).toBe('Body supplied by the operator.')
    expect(result.imageUrl).toBe('')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects non-LinkedIn URLs and missing operator-supplied source text', async () => {
    await expect(importLinkData({ url: 'https://example.com/post', author: 'Author', description: 'Body', publishedAt: '', format: 'text' })).rejects.toThrow('LinkedIn post URL')
    await expect(importLinkData({ url: 'https://www.linkedin.com/posts/1', author: 'Author', description: '', publishedAt: '', format: 'text' })).rejects.toThrow('post text')
  })
})
