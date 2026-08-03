import type { AnalyticsImportReceipt, AppState } from './types'
import { importPostRegistryRows } from './postRegistry'

export type ImportProvenance = AnalyticsImportReceipt['provenance']
export interface ImportOutcome { state: AppState; receipt: AnalyticsImportReceipt; warnings: string[] }

export const parseCsvRows = (text: string): string[][] => {
  const rows: string[][] = []
  let row: string[] = []; let value = ''; let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { value += '"'; index += 1 }
      else if (char === '"') quoted = false
      else value += char
    } else if (char === '"') quoted = true
    else if (char === ',') { row.push(value); value = '' }
    else if (char === '\n') { row.push(value.replace(/\r$/, '')); rows.push(row); row = []; value = '' }
    else value += char
  }
  if (value || row.length) { row.push(value.replace(/\r$/, '')); rows.push(row) }
  return rows.filter((entry) => entry.some((item) => item.trim()))
}

export const importAnalyticsRows = (state: AppState, rows: unknown[][], fileName: string, provenance: ImportProvenance, now = new Date()): ImportOutcome => {
  const headerIndex = rows.slice(0, 15).findIndex((row) => row.some((value) => ['post_url', 'post_link', 'link_to_post', 'url', 'permalink'].includes(String(value ?? '').trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''))))
  const result = importPostRegistryRows(state, headerIndex >= 0 ? rows.slice(headerIndex) : rows, fileName, 'first-sheet')
  if (result.errors.length || !result.receipt) throw new Error(result.errors.join(' ') || 'Historical analytics import failed publication validation.')
  const receipt = { ...result.receipt, provenance, importedAt: now.toISOString() }
  return { state: { ...state, contentPieces: [...state.contentPieces, ...result.posts], publications: [...state.publications, ...result.publications], measurements: [...state.measurements, ...result.measurements], analyticsImportReceipts: [...state.analyticsImportReceipts, receipt] }, receipt, warnings: [] }
}
