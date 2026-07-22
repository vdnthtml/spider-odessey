import { expect, test } from '@playwright/test'

test('fixture replay, evidence review and approval remain deterministic', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Demand intelligence control room' })).toBeVisible()
  await expect(page.getByText('FIXTURE MODE')).toBeVisible()
  await expect(page.getByText(/Zero network acquisition.*Zero external writes/)).toBeVisible()

  const outputHashBefore = await page.getByTestId('overview-output-hash').textContent()
  await page.getByRole('link', { name: 'Overlap', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Overlap matrix' })).toBeVisible()
  const orderBefore = await page.locator('[data-testid^="overlap-cell-"]').evaluateAll(
    cells => cells.map(cell => cell.getAttribute('data-testid')),
  )
  await page.getByTestId('overlap-cell-FX-01').click()
  await page.getByTestId('open-overlap-bet').click()

  await expect(page.getByRole('heading', { level: 1, name: /manual demand research/i })).toBeVisible()
  await page.getByRole('button', { name: /open evidence evidence:fx-01:01/i }).click()
  const drawer = page.getByRole('dialog', { name: 'Evidence details' })
  await expect(drawer).toContainText('FIXTURE')
  await expect(drawer).toContainText('Linked counterevidence')
  await drawer.getByRole('button', { name: /close evidence details/i }).click()

  await page.getByRole('button', { name: 'Approve', exact: true }).click()
  const decision = page.getByRole('dialog', { name: 'Confirm approve' })
  await decision.getByLabel('Rationale').fill('Strong corroborated fixture evidence')
  await decision.getByRole('button', { name: 'Submit decision' }).click()

  await expect(page.getByTestId('immutable-receipt')).toBeVisible()
  await expect(page.getByTestId('immutable-receipt')).toContainText('0 reads · 0 writes')

  await page.getByRole('link', { name: 'Open run' }).click()
  await expect(page.getByRole('heading', { name: 'Run detail' })).toBeVisible()
  await expect(page.getByTestId('run-output-hash')).toHaveText(outputHashBefore ?? '')
  await page.getByRole('button', { name: 'Replay idempotently' }).click()
  await expect(page.getByText(/Replay verified/)).toBeVisible()
  await expect(page.getByTestId('run-output-hash')).toHaveText(outputHashBefore ?? '')

  await page.getByRole('link', { name: 'Overlap', exact: true }).click()
  await expect(page.getByTestId('overlap-cell-FX-01')).toBeVisible()
  const orderAfter = await page.locator('[data-testid^="overlap-cell-"]').evaluateAll(
    cells => cells.map(cell => cell.getAttribute('data-testid')),
  )
  expect(orderAfter).toEqual(orderBefore)
})
