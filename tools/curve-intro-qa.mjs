// Chromium: clean opening text and curved road joins; visual fixtures, not a traversal proof.
// node --import tsx tools/curve-intro-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/curve-intro')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
const browser = await puppeteer.launch({
  args: [
    ...chromium.args,
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--disable-accelerated-2d-canvas',
    '--js-flags=--max-old-space-size=768',
    '--renderer-process-limit=1',
  ],
  defaultViewport: { width: 1360, height: 840, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})

const { roadNetwork } = await import('../src/engine/roads/network.ts')
// Distinct real bends, including bends spanning chunk-owner boundaries.
const fixtures = []
for (const route of roadNetwork())
  for (let i = 1; i < route.segments.length; i++) {
    const a = route.segments[i - 1],
      b = route.segments[i]
    if (!a.endOffset || Math.hypot(a.endOffset.x, a.endOffset.z) < 1.0001) continue
    const x = b.a.x,
      z = b.a.z,
      y = b.a.y
    if (fixtures.some((p) => Math.hypot(p.x - x, p.z - z) < 40)) continue
    fixtures.push({ id: b.id, x, y, z, dx: (b.b.x - b.a.x) / b.length, dz: (b.b.z - b.a.z) / b.length })
  }
const selected = [
  ...fixtures.slice(0, 5),
  { id: 'route-end', x: 112, y: roadNetwork().find((r) => r.id === 'north').segments[0].a.y, z: -112, dx: 0, dz: 1 },
]
const report = { errors: [], intro: [], curves: [] }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  await page.evaluate(() => {
    const { engine, G, X } = window.__archon
    engine.ready = false
    engine.newGame(G().character)
    G().set({ intro: true, paused: false, locked: true })
    for (let i = 0; i < 90; i++) engine.fixedStep(1 / 60)
    X.player.yaw = -Math.PI / 2
    engine.render(1 / 60, 1, false)
  })
  await page.waitForSelector('.intro-gate')
  for (const time of [300, 2000, 4900]) {
    const style = await page.evaluate((time) => {
      const gate = document.querySelector('.intro-gate')
      for (const a of gate.getAnimations({ subtree: true })) {
        a.pause()
        a.currentTime = time
      }
      const g = getComputedStyle(gate),
        line = getComputedStyle(gate.querySelector('.intro-line'))
      return { time, background: g.backgroundImage, color: g.backgroundColor, filter: line.filter, shadow: line.textShadow }
    }, time)
    assert.equal(style.background, 'none')
    assert.equal(style.color, 'rgba(0, 0, 0, 0)')
    assert.equal(style.filter, 'none')
    report.intro.push(style)
    await page.screenshot({ path: join(out, `intro-${time}.png`) })
  }
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  const reduced = await page.evaluate(() => {
    const gate = document.querySelector('.intro-gate')
    return [...gate.querySelectorAll('.intro-line')].map((el) => ({
      filter: getComputedStyle(el).filter,
      opacity: getComputedStyle(el).opacity,
    }))
  })
  assert.ok(reduced.every((s) => s.opacity === '1' && s.filter === 'none'))
  await page.screenshot({ path: join(out, 'intro-reduced-motion.png') })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }])
  await page.evaluate(() => window.__archon.G().set({ intro: false }))
  for (const fixture of selected)
    for (const view of ['overview', 'eye', 'night']) {
      const state = await page.evaluate(
        ({ p, view }) => {
          const { engine, X, G } = window.__archon
          G().set({ time: view === 'night' ? 23 : 9.5 })
          X.world.warm(p.x, p.z, 1)
          X.player.pos.set(p.x, p.y + 1, p.z)
          X.player.prev.copy(X.player.pos)
          engine.render(1 / 60, 1, false)
          const cam = X.camera
          if (view === 'overview') {
            cam.position.set(p.x + 10, p.y + 28, p.z + 14)
            cam.lookAt(p.x, p.y, p.z)
          } else {
            cam.position.set(p.x - p.dx * 9, p.y + 1.65, p.z - p.dz * 9)
            cam.lookAt(p.x + p.dx * 8, p.y + 0.1, p.z + p.dz * 8)
          }
          if (engine.worldPipeline) engine.worldPipeline.render(1 / 60)
          else X.renderer.render(X.scene, cam)
          return {
            id: p.id,
            view,
            camera: cam.position.toArray(),
            image: X.renderer.domElement.toDataURL('image/png').split(',')[1],
            rendererMemory: { ...X.renderer.info.memory },
          }
        },
        { p: fixture, view },
      )
      writeFileSync(join(out, `${fixture.id.replace(':', '-')}-${view}.png`), Buffer.from(state.image, 'base64'))
      delete state.image
      report.curves.push(state)
    }
  assert.deepEqual(report.errors, [])
  console.log('CURVE / INTRO QA OK', JSON.stringify(report))
} catch (e) {
  report.failure = String(e)
  throw e
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
