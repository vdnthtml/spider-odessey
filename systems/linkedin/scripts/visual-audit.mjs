import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const output = path.join(root, 'docs', 'audit-2026-07-19-refined')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const routes = {
  command: '/', content: '/content', schedule: '/schedule', performance: '/performance',
  graph: '/working-content', experiments: '/experiments', audience: '/audience',
  knowledge: '/knowledge', settings: '/settings',
}
const report = {}

for (const [name, route] of Object.entries(routes)) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })
  await page.goto(`http://127.0.0.1:5188${route}`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: true })
  report[name] = await page.evaluate(() => {
    const visible = [...document.querySelectorAll('body *')].filter((element) => {
      const style = getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0
    })
    const leafText = visible.filter((element) => element.children.length === 0 && element.textContent?.trim())
    const tiny = leafText.map((element) => ({
      text: element.textContent.trim().slice(0, 80),
      size: Number.parseFloat(getComputedStyle(element).fontSize),
    })).filter((item) => item.size < 9).sort((a, b) => a.size - b.size)
    const clipped = visible.filter((element) => element.scrollWidth > element.clientWidth + 2 && getComputedStyle(element).overflowX !== 'auto').slice(0, 20).map((element) => ({
      tag: element.tagName, className: String(element.className).slice(0, 100), text: element.textContent?.trim().slice(0, 80),
    }))
    return {
      title: document.querySelector('h1')?.textContent,
      bodyWidth: document.body.scrollWidth,
      viewportWidth: innerWidth,
      documentHeight: document.documentElement.scrollHeight,
      tinyCount: tiny.length,
      tiny: tiny.slice(0, 40),
      clipped,
    }
  })
  await page.close()
}

for (const width of [1280, 900, 430]) {
  report[`responsive-${width}`] = {}
  for (const [name, route] of Object.entries(routes)) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 })
    await page.goto(`http://127.0.0.1:5188${route}`, { waitUntil: 'networkidle' })
    report[`responsive-${width}`][name] = await page.evaluate(() => ({ bodyWidth: document.body.scrollWidth, viewportWidth: innerWidth, overflow: document.body.scrollWidth > innerWidth + 1 }))
    await page.close()
  }
}

await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2))
await browser.close()
console.log(JSON.stringify(Object.fromEntries(Object.entries(report).filter(([key]) => !key.startsWith('responsive')).map(([key, value]) => [key, { tinyCount: value.tinyCount, clipped: value.clipped.length, height: value.documentHeight }]))))
console.log(JSON.stringify(Object.fromEntries(Object.entries(report).filter(([key]) => key.startsWith('responsive')))))
