import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const fixtures = Array.from({ length: 18 }, (_, i) =>
  `OA-F${String(i + 1).padStart(2, '0')}`,
)

test('fixture operator flow is deterministic, idempotent and fail-closed', async ({
  page,
  request,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const api = 'http://127.0.0.1:8013/api/v1'
  expect((await request.post(`${api}/demo/reset`)).ok()).toBeTruthy()
  for (const fixture_id of fixtures) {
    expect((await request.post(`${api}/runs`, { data: { fixture_id } })).ok()).toBeTruthy()
  }

  await page.goto('/')
  await expect(page.getByText('FIXTURE MODE', { exact: true })).toBeVisible()
  await expect(page.getByText('Network guard: DENY')).toBeVisible()
  await page.getByRole('link', { name: 'Connectors' }).click()
  await expect(page.getByText('All live connectors blocked.')).toBeVisible()
  await expect(page.getByText('search-fixture')).toBeVisible()
  await expect(page.getByRole('button', { name: /connect|publish|submit|secret/i })).toHaveCount(0)

  const opportunitiesLink = page.getByRole('link', { name: 'Opportunities' })
  await opportunitiesLink.focus()
  await page.keyboard.press('Enter')
  const f10 = page.getByRole('article').filter({ hasText: 'OA-F10' })
  const f10Link = f10.getByRole('link', { name: /metadata opportunity/i })
  await f10Link.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Evidence', exact: true })).toBeVisible()
  await expect(page.getByText('● Fresh')).toBeVisible()
  await expect(page.getByText('Priority score breakdown')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Counterevidence' })).toBeVisible()
  const accessibility = await new AxeBuilder({ page }).analyze()
  expect(
    accessibility.violations.filter((violation) =>
      ['critical', 'serious'].includes(violation.impact ?? ''),
    ),
  ).toEqual([])

  const diffLink = page.getByRole('link', { name: 'Open metadata diff' })
  await diffLink.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/Old fixture title/)).toBeVisible()
  const hash = await page.getByTestId('preview-hash').textContent()
  expect(hash).toMatch(/^[a-f0-9]{64}$/)

  const reviewButton = page.getByRole('button', { name: 'Review decision' })
  await reviewButton.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Approver')).toHaveValue('Fixture Operator')
  const approveButton = page.getByRole('button', { name: 'Approve dry run' })
  await approveButton.focus()
  await page.keyboard.press('Enter')
  const receipt = page.getByTestId('receipt-card')
  await expect(receipt).toContainText('Network calls')
  await expect(receipt).toContainText('External writes')
  await expect(receipt.locator('.zero-grid strong')).toHaveText(['0', '0'])
  const receiptId = await receipt.getByRole('heading').textContent()

  await reviewButton.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Approve dry run' }).focus()
  await page.keyboard.press('Enter')
  await expect(receipt.getByRole('heading')).toHaveText(receiptId ?? '')
  await expect(page.getByText(/Same original receipt returned/)).toBeVisible()
  const backendReceipts = await (await request.get(`${api}/receipts`)).json()
  expect(
    backendReceipts.data.filter(
      (candidate: { proposal_id: string }) => candidate.proposal_id === 'proposal-oa-f10',
    ),
  ).toHaveLength(1)

  await page.goto('/opportunities/opp-oa-f14')
  await expect(page.getByText(/TARGET_CHANGED — approval unavailable/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Decision blocked' })).toBeDisabled()
  await page.evaluate(() => {
    document.body.style.zoom = '200%'
  })
  await expect(page.getByText('FIXTURE MODE', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'TARGET CHANGED' })).toBeVisible()
  await page.evaluate(() => {
    document.body.style.zoom = '100%'
  })
  await page.screenshot({
    path: '../test-results/organic-authority-safe-flow.png',
    fullPage: true,
  })
})

test('operator surfaces reflow without forbidden controls at mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/opportunities')
  await expect(page.getByRole('heading', { name: 'Ranked diagnoses' })).toBeVisible()
  await expect(page.getByLabel('Opportunity filters')).toBeVisible()
  await expect(page.getByRole('button', { name: /connect|publish|submit|secret|live mode/i })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBeFalsy()
  const accessibility = await new AxeBuilder({ page }).analyze()
  expect(accessibility.violations.filter(v => ['critical', 'serious'].includes(v.impact ?? ''))).toEqual([])
})
