// Browser QA for source-linked diffs, rename-migration collisions, explicit remapping, and backup restore.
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
      { id: 'current-needle-patch', name: 'Current needle edit', model: 'box', runtimeComponent: 'speedometer-needle', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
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
  const browseControls = await page.evaluate(() => ({
    libraryDisplay: getComputedStyle(document.querySelector('#model-library-controls')).display,
    authoringDisplay: getComputedStyle(document.querySelector('#model-authoring-controls')).display,
    previewWidth: document.querySelector('#preview-model').getBoundingClientRect().width,
    previewRowWidth: document.querySelector('.asset-browser-actions').getBoundingClientRect().width,
    newModelWidth: document.querySelector('#new-model-assembly').getBoundingClientRect().width,
    libraryRowWidth: document.querySelector('#model-library-controls').getBoundingClientRect().width,
  }))
  assert.notEqual(browseControls.libraryDisplay, 'none', 'the saved-model picker is visible in browse mode')
  assert.equal(browseControls.authoringDisplay, 'none', 'the hidden authoring form stays hidden in browse mode')
  assert.ok(browseControls.previewWidth < browseControls.previewRowWidth / 2, `preview action stays compact: ${JSON.stringify(browseControls)}`)
  assert.ok(browseControls.newModelWidth < browseControls.libraryRowWidth / 2, `new assembly action stays compact: ${JSON.stringify(browseControls)}`)
  await page.select('#saved-models', name)
  await page.click('#open-model-assembly')
  await page.waitForFunction(() => {
    const button = document.querySelector('#source-patch-review-button')
    return !!button && !button.hidden
  }, { timeout: 120_000 })
  const authoringControls = await page.evaluate(() => ({
    libraryDisplay: getComputedStyle(document.querySelector('#model-library-controls')).display,
    authoringDisplay: getComputedStyle(document.querySelector('#model-authoring-controls')).display,
  }))
  assert.equal(authoringControls.libraryDisplay, 'none', 'the saved-model picker is hidden while authoring')
  assert.notEqual(authoringControls.authoringDisplay, 'none', 'save and return controls are visible while authoring')
  await page.click('#source-patch-review-button')
  await page.waitForFunction(() => document.querySelector('#source-patch-review-dialog')?.open === true)

  const initialReview = await page.$eval('#source-patch-review-dialog', (dialog) => dialog.textContent ?? '')
  assert.match(initialReview, /revision 0 → 2/)
  assert.match(initialReview, /speed-needle → speedometer-needle/, 'review lists the exact versioned anchor rename')
  assert.match(initialReview, /Несколько authored parts переопределяют один якорь\./, 'the renamed anchor colliding with a current override is reported explicitly')
  assert.match(initialReview, /removed-wheel-anchor/)
  assert.match(initialReview, /position: \[0\.00, 0\.00, 0\.00\] → \[0\.25, 0\.00, 0\.00\]/, 'review shows a transform diff next to the source conflict')
  assert.match(initialReview, /color: .* → #abcdef/, 'review shows authored appearance values against source materials')

  await page.select('select[aria-label="Новый component anchor для Legacy wheel"]', 'lighting')
  await page.$eval('select[aria-label="Новый component anchor для Legacy wheel"]', (select) => select.closest('article')?.querySelector('button:not(.quiet-danger)')?.click())
  await page.waitForFunction(() => document.querySelectorAll('.source-patch-review-row.is-conflict').length === 2)
  const migrationCollision = await page.$eval('#source-patch-review-list', (node) => node.textContent ?? '')
  assert.match(migrationCollision, /Несколько authored parts переопределяют один якорь\./, 'the migrated rename collision is surfaced instead of silently choosing an override')

  await page.select('select[aria-label="Новый component anchor для Needle edit"]', 'cockpit')
  await page.$eval('select[aria-label="Новый component anchor для Needle edit"]', (select) => select.closest('article')?.querySelector('button:not(.quiet-danger)')?.click())
  await page.waitForFunction(() => document.querySelectorAll('.source-patch-review-row.is-conflict').length === 0)
  const resolvedReview = await page.$eval('#source-patch-review-list', (node) => node.textContent ?? '')
  assert.match(resolvedReview, /Current needle edit · speedometer-needle/, 'the unmodified current override remains bound after remapping its collision')
  assert.match(resolvedReview, /body-shell/)
  await page.click('#source-patch-review-done')
  await page.waitForFunction(() => document.querySelector('#source-patch-review-dialog')?.open === false)

  const saveResponse = page.waitForResponse((response) => response.url().endsWith('/__level-editor/api/save-model') && response.request().method() === 'POST', { timeout: 15_000 }).catch(() => null)
  await page.$eval('#save-model-assembly', (button) => button.click())
  const response = await saveResponse
  assert.ok(response, `save request was not sent; status=${await page.$eval('#save-state', (node) => node.textContent ?? '')}; page errors=${pageErrors.join('; ')}`)
  assert.equal(response.status(), 200, 'the reviewed model save request succeeds')
  const saved = await fetch(`${origin}/__level-editor/api/model?name=${encodeURIComponent(name)}`).then((response) => response.json())
  assert.equal(saved.document.source.revision, 2, 'saving the reviewed model persists the current source revision')
  assert.equal(saved.document.parts[0]?.runtimeComponent, 'lighting', 'the explicitly chosen component mapping is persisted')
  assert.equal(saved.document.parts[1]?.runtimeComponent, 'body-shell', 'existing source-bound edits are retained alongside the remap')
  assert.equal(saved.document.parts[2]?.runtimeComponent, 'cockpit', 'the migrated legacy override is explicitly remapped away from the occupied anchor')
  assert.equal(saved.document.parts[3]?.runtimeComponent, 'speedometer-needle', 'the original current override stays bound after the migrated legacy override is remapped')
  const backup = await fetch(`${origin}/__level-editor/api/restore-model-backup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })
  assert.equal(backup.status, 200, 'the one-step backup can restore the pre-migration patch')
  const restored = await fetch(`${origin}/__level-editor/api/model?name=${encodeURIComponent(name)}`).then((response) => response.json())
  assert.equal(restored.document.source.revision, undefined)
  assert.equal(restored.document.parts[0]?.runtimeComponent, 'removed-wheel-anchor')
  assert.equal(restored.document.parts[2]?.runtimeComponent, 'speed-needle', 'restoring backup returns the original pre-migration anchor')
  assert.equal(restored.document.parts[3]?.runtimeComponent, 'speedometer-needle', 'backup also restores the pre-existing override that caused the migration collision')
  assert.deepEqual(pageErrors, [], `browser page errors: ${pageErrors.join('; ')}`)
  console.log('SOURCE PATCH BROWSER QA OK: compact browser controls, transform/appearance diff, rename collision resolution, explicit remap, revision save, reversible backup')
} finally {
  await browser.close().catch(() => {})
  await rm(file, { force: true })
  await rm(`${file}.bak`, { force: true })
}
