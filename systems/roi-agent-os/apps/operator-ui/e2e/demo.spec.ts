import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const tenant = 'tenant-demo-001'
const artifacts = path.resolve('../../artifacts/rapid-v1')

async function reset(request: import('@playwright/test').APIRequestContext) {
  await request.post('/api/demo/reset', { data: { tenant_id: tenant } })
  await request.post('/api/demo/run', { data: { tenant_id: tenant } })
}

test.beforeEach(async ({ request }) => { await reset(request); await mkdir(artifacts, { recursive: true }) })

test('queue to evidence to approval to receipt to outcome', async ({ page, request }) => {
  const errors: string[] = []
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByText('FIXTURE DEMO — NO LIVE SYSTEMS')).toBeVisible()
  await expect(page.getByText('3 leaks detected')).toBeVisible()
  await expect(page.getByText('SIMULATOR / HEALTHY')).toHaveCount(5)
  await page.screenshot({ path: path.join(artifacts, '01-command-center.png'), fullPage: true })

  await page.getByRole('button', { name: 'Leak queue 3' }).click()
  await page.getByRole('button', { name: 'Open RL-001' }).click()
  await expect(page.getByRole('heading', { name: 'Evidence & rule' })).toBeVisible()
  await expect(page.getByText('HubSpot SIMULATOR').first()).toBeVisible()
  await page.getByRole('button', { name: /review exact repair/i }).click()
  await expect(page.getByText('owner: null → AE-West')).toBeVisible()
  await page.screenshot({ path: path.join(artifacts, '02-exact-approval.png'), fullPage: true })

  await page.getByRole('button', { name: /approve exact repair/i }).click()
  await expect(page.getByText(/Approval active/)).toBeVisible()
  await page.getByRole('button', { name: /^execute repair$/i }).click()
  await expect(page.getByRole('heading', { name: 'Workflow repair verified.' })).toBeVisible()
  await expect(page.getByText('Pending — not claimed')).toBeVisible()
  const originalReceipt = await (await request.get(`/api/cases/RL-001/receipt?tenant_id=${tenant}`)).json()
  const duplicateResponse = await request.post('/api/cases/RL-001/execute', { data: { tenant_id: tenant } })
  expect(duplicateResponse.status()).toBe(200)
  expect(await duplicateResponse.json()).toEqual(originalReceipt)
  await page.getByRole('button', { name: /advance 7 days/i }).click()
  await expect(page.getByText('Observed ✓')).toBeVisible()
  await expect(page.getByText('Pending — not claimed')).toBeVisible()
  await page.screenshot({ path: path.join(artifacts, '03-verified-receipt-outcome.png'), fullPage: true })
  expect(errors).toEqual([])
})

test('persisted receipt and outcome survive queue reopen and browser refresh without duplicate effects', async ({ page, request }) => {
  const errors: string[] = []
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Leak queue 3' }).click()
  await page.getByRole('button', { name: 'Open RL-001' }).click()
  await page.getByRole('button', { name: /review exact repair/i }).click()
  await page.getByRole('button', { name: /approve exact repair/i }).click()
  await page.getByRole('button', { name: /^execute repair$/i }).click()
  await page.getByRole('button', { name: /advance 7 days/i }).click()
  await expect(page.getByRole('heading', { name: 'Workflow repair verified.' })).toBeVisible()
  await expect(page.getByText('Observed ✓')).toBeVisible()

  const beforeNavigation = await (await request.post('/api/demo/run', { data: { tenant_id: tenant } })).json()
  expect(beforeNavigation.counters).toEqual({ approvals: 1, effects: 1, receipts: 1, outcomes: 1 })

  await page.getByRole('button', { name: 'Return to queue' }).click()
  await page.getByRole('button', { name: 'Open RL-001' }).click()
  await expect(page.getByRole('heading', { name: 'Workflow repair verified.' })).toBeVisible()
  await expect(page.getByText('Observed ✓')).toBeVisible()
  await expect(page.getByText('Pending — not claimed')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Workflow repair verified.' })).toBeVisible()
  await expect(page.getByText('Observed ✓')).toBeVisible()
  await expect(page.getByText('Pending — not claimed')).toBeVisible()
  await page.screenshot({ path: path.join(artifacts, '05-persisted-receipt-after-refresh.png'), fullPage: true })

  const afterReload = await (await request.post('/api/demo/run', { data: { tenant_id: tenant } })).json()
  expect(afterReload.counters).toEqual(beforeNavigation.counters)
  expect(errors).toEqual([])
})

test('RL-002 stays investigation-only and prohibited outward mutations fail closed', async ({ page, request }) => {
  const errors: string[] = []
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Leak queue 3' }).click()
  await page.getByRole('button', { name: 'Open RL-002' }).click()
  await expect(page.getByText(/CRM record creation is not available/)).toBeVisible()
  await page.getByRole('button', { name: /simulate investigation task/i }).click()
  await expect(page.getByText(/Internal investigation task simulated/)).toBeVisible()
  await expect(page.getByText(/No CRM record was created/)).toBeVisible()

  const crmCreateAttempt = await request.post('/api/cases/RL-002/execute', {
    data: { tenant_id: tenant, operation: 'CREATE_CONTACT', target: 'lead-002' },
  })
  expect(crmCreateAttempt.status()).toBe(422)
  const storedExecuteAttempt = await request.post('/api/cases/RL-002/execute', { data: { tenant_id: tenant } })
  expect(storedExecuteAttempt.status()).toBe(409)
  expect((await storedExecuteAttempt.json()).detail.code).toBe('CASE_NOT_EXECUTABLE')
  const outwardAttempt = await request.post('/api/cases/RL-003/escalate', {
    data: { tenant_id: tenant, channel: 'email' },
  })
  expect(outwardAttempt.status()).toBe(422)
  expect(errors).toEqual([])
})

test('escalation boundary, kill switch, and narrow layout stay usable', async ({ page }) => {
  const errors: string[] = []
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: /review leak queue/i }).click()
  await page.getByRole('button', { name: 'Open RL-003' }).click()
  await expect(page.getByText(/Outward outreach consent is unknown/)).toBeVisible()
  await expect(page.getByText(/No email, call, or sequence action/)).toBeVisible()
  await expect(page.getByRole('button', { name: /approve exact repair/i })).toHaveCount(0)
  await page.getByRole('button', { name: /simulate internal escalation/i }).click()
  await expect(page.getByText(/Internal task and Slack alert simulated/)).toBeVisible()
  await expect(page.getByText(/No outward contact occurred/)).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(overflow).toBe(false)
  await page.getByRole('button', { name: /kill switch/i }).click()
  await expect(page.getByRole('button', { name: /kill switch/i })).toContainText('ACTIVE')
  await page.getByRole('button', { name: /kill switch/i }).click()
  await expect(page.getByRole('button', { name: /kill switch/i })).toContainText('OFF')
  await page.screenshot({ path: path.join(artifacts, '04-narrow-escalation-boundary.png'), fullPage: true })
  expect(errors).toEqual([])
})
