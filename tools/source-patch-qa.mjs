// Browser QA for source-linked model diff review, conflict remapping, and backup-backed migration save.
// Start the normal app server first, then run `npm run qa:source-patch`.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

const editorUrl = process.env.QA_URL ?? 'http://127.0.0.1:5173/tools/level-editor.html'
const origin = new URL(editorUrl).origin
const name = `qa-source-patch-${randomUUID().replaceAll('-', '').slice(0, 16)}`
const modelDir = join(process.cwd(), 'assets/models/editor')
const file = join(modelDir, `${name}.json`)
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--renderer-process-limit=1'],
  defaultViewport: { width: 1360, height: 900, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 120_000,
})
const pageErrors = []
try {
  await mkdir(modelDir, { recursive: true })
  const legacyModel = {
    version: 1,
    name,
    source: { id: 'vehicle:buggy' },
    parts: [
      { id: 'legacy-wheel', name: 'Legacy wheel', model: 'box', runtimeComponent: 'removed-wheel-anchor', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      { id: 'body-patch', name: 'Modified shell', model: 'box', runtimeComponent: 'body-shell', position: [0.25, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], color: '#abcdef' },
      { id: 'needle-patch', name: 'Needle edit', model: 'box', runtimeComponent: 'speed-needle', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    ],
  }
  const seedResponse = await fetch(`${origin}/__level-editor/api/save-model`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, document: legacyModel }),
  })
  assert.equal(seedResponse.status, 200, 'legacy source-linked model fixture is accepted by the editor API')

  const page = await browser.newPage()
  page.on('pageerror', (error) => pageErrors.push(error.stack ?? error.message))
  await page.goto(editorUrl, { waitUntil: 'domcontentloaded', timeout: 120_000 })
  await page.waitForFunction((modelName) => [...document.querySelectorAll('#saved-models option')].some((option) => option.value === modelName), { timeout: 120_000 }, name)
  await page.select('#saved-models', name)
  await page.click('#open-model-assembly')
  await page.waitForFunction(() => {
    const button = document.querySelector('#source-patch-review-button')
    return !!button && !button.hidden
  }, { timeout: 120_000 })
  await page.click('#source-patch-review-button')
  await page.waitForFunction(() => document.querySelector('#source-patch-review-dialog')?.open === true)

  const initialReview = await page.$eval('#source-patch-review-dialog', (dialog) => dialog.textContent ?? '')
  assert.match(initialReview, /revision 0 → 2/)
  assert.match(initialReview, /speed-needle → speedometer-needle/, 'review lists the exact versioned anchor rename')
  assert.match(initialReview, /removed-wheel-anchor/)
  assert.match(initialReview, /position: \[0\.00, 0\.00, 0\.00\] → \[0\.25, 0\.00, 0\.00\]/, 'review shows a transform diff next to the source conflict')
  assert.match(initialReview, /color: .* → #abcdef/, 'review shows authored appearance values against source materials')

  await page.select('select[aria-label="Новый component anchor для Legacy wheel"]', 'lighting')
  await page.click('.source-patch-review-row.is-conflict button:not(.quiet-danger)')
  await page.waitForFunction(() => document.querySelectorAll('.source-patch-review-row.is-conflict').length === 0)
  assert.match(await page.$eval('#source-patch-review-list', (node) => node.textContent ?? ''), /body-shell/)
  await page.click('#source-patch-review-done')

  const saveResponse = page.waitForResponse((response) => response.url().endsWith('/__level-editor/api/save-model') && response.request().method() === 'POST', { timeout: 60_000 })
  await page.click('#save-model-assembly')
  assert.equal((await saveResponse).status(), 200, 'the reviewed model save request succeeds')
  const saved = await fetch(`${origin}/__level-editor/api/model?name=${encodeURIComponent(name)}`).then((response) => response.json())
  assert.equal(saved.document.source.revision, 2, 'saving the reviewed model persists the current source revision')
  assert.equal(saved.document.parts[0]?.runtimeComponent, 'lighting', 'the explicitly chosen component mapping is persisted')
  assert.equal(saved.document.parts[1]?.runtimeComponent, 'body-shell', 'existing source-bound edits are retained alongside the remap')
  assert.equal(saved.document.parts[2]?.runtimeComponent, 'speedometer-needle', 'the explicit revision migration is persisted with the reviewed patch')
  const backup = await fetch(`${origin}/__level-editor/api/restore-model-backup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })
  assert.equal(backup.status, 200, 'the one-step backup can restore the pre-migration patch')
  const restored = await fetch(`${origin}/__level-editor/api/model?name=${encodeURIComponent(name)}`).then((response) => response.json())
  assert.equal(restored.document.source.revision, undefined)
  assert.equal(restored.document.parts[0]?.runtimeComponent, 'removed-wheel-anchor')
  assert.equal(restored.document.parts[2]?.runtimeComponent, 'speed-needle', 'restoring backup returns the original pre-migration anchor')
  assert.deepEqual(pageErrors, [], `browser page errors: ${pageErrors.join('; ')}`)
  console.log('SOURCE PATCH BROWSER QA OK: transform diff, explicit anchor remap, revision save, reversible legacy backup')
} finally {
  await browser.close().catch(() => {})
  await rm(file, { force: true })
  await rm(`${file}.bak`, { force: true })
}
