import type { ContentFormat } from './types'

export interface ImportedLinkInput {
  url: string
  author: string
  description: string
  publishedAt: string
  format: ContentFormat
}

export interface ImportedLinkData {
  url: string
  title: string
  author: string
  description: string
  imageUrl: string
  videoUrl: string
  publishedAt: string
  siteName: string
  format: ContentFormat
}

export const importLinkData = async (input: ImportedLinkInput): Promise<ImportedLinkData> => {
  let url: URL
  try { url = new URL(input.url.trim()) } catch { throw new Error('Paste a valid public LinkedIn post URL.') }
  if (url.protocol !== 'https:' || !/(^|\.)linkedin\.com$/i.test(url.hostname)) throw new Error('Paste a public LinkedIn post URL.')
  const author = input.author.trim()
  const description = input.description.trim()
  if (!author) throw new Error('Add the source author exactly as shown on LinkedIn.')
  if (!description) throw new Error('Paste the original post text; the system will not scrape it from LinkedIn.')
  return {
    url: url.href,
    title: `${author} — LinkedIn source`,
    author,
    description,
    imageUrl: '',
    videoUrl: '',
    publishedAt: input.publishedAt,
    siteName: 'LinkedIn · operator supplied',
    format: input.format,
  }
}
