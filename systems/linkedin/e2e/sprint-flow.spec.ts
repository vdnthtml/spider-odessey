import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

test.beforeEach(async ({ page }) => {
  await page.route('http://localhost/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname
    if (pathname === '/api/radar/latest') {
      await route.fulfill({
        status: 200,
        body: readFileSync(join(process.cwd(), 'data', 'inbox', 'latest-market-radar.json')),
        contentType: 'application/json',
      })
      return
    }
    if (pathname.startsWith('/assets/')) {
      const file = readFileSync(join(process.cwd(), 'dist', pathname))
      await route.fulfill({
        status: 200,
        body: file,
        contentType: pathname.endsWith('.css') ? 'text/css' : 'text/javascript',
      })
      return
    }
    await route.fulfill({
      status: 200,
      body: readFileSync(join(process.cwd(), 'dist', 'index.html')),
      contentType: 'text/html',
    })
  })
})

test('baseline → experiment → Posted tracking → command progress → export', async ({ page }, testInfo) => {
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))

  await page.goto('/settings')
  await page.evaluate(() => localStorage.clear())
  await page.reload()

  await page.getByLabel('Starting follower baseline').fill('5000')
  await page.getByLabel('Current followers').fill('5100')
  await page.getByRole('button', { name: 'Save sprint settings' }).click()

  await page.getByRole('link', { name: 'Experiments' }).click()
  await page.getByRole('button', { name: 'New experiment' }).click()
  await page.getByLabel('Experiment title').fill('E2E evidence test')
  await page.getByLabel('Hypothesis').fill('A verified artifact increases qualified profile visits.')
  await page.getByLabel('Stage', { exact: true }).selectOption('backlog')
  await page.getByRole('button', { name: 'Create experiment', exact: true }).click()
  const experiment = page.getByTestId('experiment-card-E2E-evidence-test')
  await expect(experiment).toContainText('Backlog')
  await experiment.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Primary variable').fill('Proof specificity')
  await page.getByRole('button', { name: 'Save experiment' }).click()
  await page.getByTestId('experiment-card-E2E-evidence-test').getByRole('button', { name: 'Move to planned' }).click()
  await expect(page.getByTestId('experiment-card-E2E-evidence-test')).toContainText('Planned')

  await page.getByRole('link', { name: 'Content Studio' }).click()
  await page.getByLabel('Content piece').selectOption('content-3')
  await page.getByRole('button', { name: 'Posted', exact: true }).click()
  await page.getByLabel('Public LinkedIn post URL').fill('https://www.linkedin.com/posts/vedantswami_e2e-activity-123')
  await page.getByRole('button', { name: 'Confirm Posted' }).click()
  await expect(page.getByText('First sync pending')).toBeVisible()
  await page.getByLabel('Owner-visible comments').fill('Can you share the checklist?\nWe hit this exact failure last month.')
  await page.getByRole('button', { name: 'Classify and retain comments' }).click()
  await expect(page.getByText('2 new comments retained for account-local learning.')).toBeVisible()

  await page.getByRole('link', { name: 'Performance' }).click()
  await expect(page.getByTestId('sprint-impressions')).toHaveText('371,900')
  await expect(page.getByRole('heading', { name: 'What your LinkedIn data currently favors' })).toBeVisible()

  await page.getByRole('link', { name: 'Command Center' }).click()
  await expect(page.getByRole('heading', { name: 'Shortest path to value' })).toBeVisible()
  await expect(page.getByText('371,900', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('+100')).toBeVisible()
  await expect(page.getByText('Enter baseline')).toHaveCount(0)

  await page.reload()
  await expect(page.getByText('371,900', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('+100')).toBeVisible()
  const screenshotPath = testInfo.outputPath('command-center-smoke.png')
  await page.screenshot({ path: screenshotPath, fullPage: true })
  await testInfo.attach('command-center-smoke', { path: screenshotPath, contentType: 'image/png' })

  await page.getByRole('link', { name: 'Settings & Data' }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export JSON' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('linkedin-1m-sprint-redacted.json')

  await page.setViewportSize({ width: 390, height: 844 })
  const routes = [
    ['Command Center', 'Command Center'], ['Resource Graph', 'Resource Graph'], ['Experiments', 'Experiments'],
    ['Content Studio', 'Content Studio'], ['Schedule', 'Schedule'], ['Performance', 'Performance'],
    ['Audience & ICP', 'Personal Brand & Audience'], ['Sources', 'Sources'], ['Settings & Data', 'Settings & Data'],
  ] as const
  for (const [link, heading] of routes) {
    await page.getByRole('button', { name: 'Open navigation' }).click()
    await page.getByRole('link', { name: link, exact: true }).click()
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
    const overflow = await page.evaluate(() => {
      const clientWidth = document.documentElement.clientWidth
      const offenders = [...document.querySelectorAll<HTMLElement>('body *')].map((element) => {
        const rect = element.getBoundingClientRect()
        return { selector: `${element.tagName.toLowerCase()}.${element.className.toString().trim().replaceAll(' ', '.')}`, right: Math.round(rect.right), width: Math.round(rect.width) }
      }).filter((item) => item.right > clientWidth + 1 && item.right <= document.documentElement.scrollWidth + 2).sort((a, b) => b.right - a.right).slice(0, 8)
      return { scrollWidth: document.documentElement.scrollWidth, clientWidth, offenders }
    })
    expect(overflow.scrollWidth, `${link} overflowed the ${overflow.clientWidth}px viewport: ${JSON.stringify(overflow.offenders)}`).toBeLessThanOrEqual(overflow.clientWidth + 1)
  }

  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: 'Content Studio', exact: true }).click()
  await page.getByLabel('Content piece').selectOption('content-4')
  await page.getByRole('button', { name: 'Manage source ledger' }).click()
  await expect(page.getByRole('button', { name: 'Save source ledger' })).toBeVisible()
  await expect(page.getByLabel('Attach Evidence-led growth')).toBeVisible()
  await expect(page.getByLabel('Attach Anika Patel')).toBeVisible()

  expect(consoleErrors).toEqual([])
})

test('reference → candidate batch → champion → interview → profile/funnel → workbook persists', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('pageerror', (error) => consoleErrors.push(error.message))

  await page.goto('/content')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByRole('heading', { name: 'LinkedIn Content Reward Map' })).toBeVisible()

  await page.getByRole('button', { name: 'Generate 3 routes' }).click()
  await page.getByLabel('Candidate promised value').fill('A preflight rule operators can apply before an agent executes.')
  await page.getByRole('button', { name: 'Generate candidates' }).click()
  await expect(page.getByRole('heading', { name: 'Champion Lab' })).toBeVisible()
  await expect(page.getByText(/3 distinct mechanisms from one reference/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Hook Lab' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Value Gate' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Humanity Check' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'CTA Lab' })).toBeVisible()
  await page.getByRole('button', { name: 'Select champion' }).first().click()
  await expect(page.getByText('Champion selected', { exact: true })).toBeVisible()
  await expect(page.getByText('Selected champion · shown in full')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Champion selected', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Sources' }).click()
  await page.getByLabel('Interview answer').fill('The agent edited the wrong repository because the workspace was stale. I now block execution until the repository, permissions, source and destination pass preflight.')
  await page.getByRole('button', { name: 'Save to Vedant Brain' }).click()
  await expect(page.getByText(/1\/\d+ answered/)).toBeVisible()

  await page.getByRole('link', { name: 'Audience & ICP' }).click()
  await expect(page.getByRole('heading', { name: 'Personal Brand & Audience', level: 1 })).toBeVisible()
  await page.getByLabel('TOFU target').fill('60')
  await page.getByLabel('MOFU target').fill('30')
  await page.getByLabel('BOFU target').fill('20')
  await page.getByRole('button', { name: 'Save funnel prior' }).click()
  await expect(page.getByText('TOFU, MOFU and BOFU targets must total 100%.')).toBeVisible()
  await page.getByLabel('TOFU target').fill('50')
  await page.getByLabel('MOFU target').fill('35')
  await page.getByLabel('BOFU target').fill('15')
  await page.getByRole('button', { name: 'Save funnel prior' }).click()
  await expect(page.getByText('TOFU, MOFU and BOFU targets must total 100%.')).toHaveCount(0)
  await page.getByRole('button', { name: 'Edit profile plan' }).click()
  await page.getByLabel('Proposed headline').fill('Co-founder & CEO @ Helixar | Product Strategy, System Architecture')
  await page.getByRole('button', { name: 'Save profile plan' }).click()
  await expect(page.getByText('Co-founder & CEO @ Helixar | Product Strategy, System Architecture', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Settings & Data' }).click()
  await page.getByRole('button', { name: 'Open isolated REAL workspace' }).click()
  await expect(page.getByText('REAL WORKSPACE', { exact: true })).toBeVisible()
  await page.locator('input[accept*=".xlsx"]').first().setInputFiles({
    name: 'vedant-posts.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('post_url,title,published_at,captured_at,funnel_stage,brand_pillar,exact_final_copy,publication_approved,approved_by,approved_at,environment_class,impressions,reactions,comments,saves,profile_views,followers_gained\nhttps://www.linkedin.com/posts/vedantswami_e2e-activity-1,E2E imported post,2026-07-19T10:00:00+05:30,2026-07-20T10:00:00+05:30,mofu,pillar-ai-systems,E2E exact approved copy,true,Vedant Swami,2026-07-19T09:55:00+05:30,REAL,1500,32,9,6,13,3'),
  })
  await expect(page.getByText(/Imported 1 new posts and 1 exact owner snapshots; skipped 0/)).toBeVisible()

  await page.reload()
  await expect(page.getByText('vedant-posts.csv')).toBeVisible()
  await expect(page.getByText('REAL WORKSPACE', { exact: true })).toBeVisible()
  const hiddenDemoChampionPreserved = await page.evaluate(() => {
    const raw = localStorage.getItem('linkedin-1m-sprint-state')
    if (!raw) return false
    const stored = JSON.parse(raw)
    return stored.candidateBatches.some((batch: { championId: string | null; environmentClass: string }) => Boolean(batch.championId) && batch.environmentClass === 'demo')
  })
  expect(hiddenDemoChampionPreserved).toBe(true)
  await page.getByRole('link', { name: 'Content Studio' }).click()
  await expect(page.getByText('Champion selected', { exact: true })).toHaveCount(0)
  expect(consoleErrors).toEqual([])
})

test('Evidence Radar inbox → validated research packets → receipt persists without content creation', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('pageerror', (error) => consoleErrors.push(error.message))

  await page.goto('/settings')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByText('0 radar packets')).toBeVisible()
  await expect(page.getByText('0 receipts')).toBeVisible()

  await page.getByRole('button', { name: 'Sync latest radar' }).click()
  await expect(page.getByText(/Imported 6 new packets, updated 0, skipped 0/)).toBeVisible()
  await expect(page.getByText('6 radar packets')).toBeVisible()
  await expect(page.getByText('1 receipt')).toBeVisible()
  await expect(page.getByText(/No drafts or posts were created/)).toBeVisible()

  await page.reload()
  await expect(page.getByText('6 radar packets')).toBeVisible()
  await expect(page.getByText('1 receipt')).toBeVisible()

  await page.getByRole('button', { name: 'Sync latest radar' }).click()
  await expect(page.getByText(/Imported 0 new packets, updated 0, skipped 6/)).toBeVisible()
  await expect(page.getByText('6 radar packets')).toBeVisible()
  await expect(page.getByText('2 receipts')).toBeVisible()
  expect(consoleErrors).toEqual([])
})
