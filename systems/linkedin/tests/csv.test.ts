import { describe, expect, it } from 'vitest'
import { MEASUREMENT_CSV_HEADERS, parseMeasurementCsv } from '../src/domain/csv'

const valid = `${MEASUREMENT_CSV_HEADERS.join(',')}\npost-1,exp-1,2026-07-20T12:00:00Z,24h,1200,900,30,8,4,2,9,3,,12,4,,,,,csv,Native analytics`

describe('measurement CSV', () => {
  it('accepts blank numeric cells as null', () => {
    const result = parseMeasurementCsv(valid)
    expect(result.errors).toEqual([])
    expect(result.rows[0].linkClicks).toBeNull()
    expect(result.rows[0].impressions).toBe(1200)
  })

  it('round-trips owner-authorized export provenance', () => {
    const result = parseMeasurementCsv(valid.replace(',csv,Native', ',owner_export,Native'))
    expect(result.errors).toEqual([])
    expect(result.rows[0].provenance).toBe('owner_export')
  })

  it.each([
    ['negative number', valid.replace(',1200,', ',-1,')],
    ['decimal number', valid.replace(',1200,', ',1.5,')],
    ['invalid checkpoint', valid.replace(',24h,', ',2h,')],
    ['invalid timestamp', valid.replace('2026-07-20T12:00:00Z', 'not-a-date')],
    ['invalid provenance', valid.replace(',csv,Native', ',scrape,Native')],
  ])('rejects %s with row-level errors', (_label, csv) => {
    const result = parseMeasurementCsv(csv)
    expect(result.rows).toEqual([])
    expect(result.errors[0].row).toBe(2)
  })

  it('rejects missing required headers', () => {
    const result = parseMeasurementCsv('post_id,impressions\np1,10')
    expect(result.errors[0].message).toContain('Missing headers')
  })

  it('rejects one invalid row atomically', () => {
    const invalidSecondRow = `${valid}\npost-2,exp-2,bad-date,24h,100,,,,,,,,,,,,,,,csv,`
    const result = parseMeasurementCsv(invalidSecondRow)
    expect(result.rows).toEqual([])
    expect(result.errors.some((error) => error.row === 3)).toBe(true)
  })
})
