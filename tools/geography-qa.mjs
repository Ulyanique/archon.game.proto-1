import { PNG } from 'pngjs'
// Chromium: настоящие игровые чанки восточного региона и проход с берега в воду.
// node --import tsx tools/geography-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/geography')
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
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})

const { riverZ, riverWidth, riverLevel, coastX } = await import('../src/engine/geography/region.ts')
const { heightAt } = await import('../src/engine/terrain/height.ts')
const { waterAt } = await import('../src/engine/water/column.ts')
const report = { errors: [], states: [], setups: [] }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  await page.evaluate(() => {
    const { engine, G } = window.__archon
    engine.ready = false
    engine.newGame(G().character)
    G().set({ intro: false, locked: true, paused: false, time: 12 })
  })
  const { capturePointerForQA } = await import('./browser-session.mjs')
  await capturePointerForQA(page)
  async function setup(name, x, z, yaw = 0, pitch = 0) {
    report.setups.push({ name, x, z, reason: 'Отдельная региональная QA-сцена; не доказательство пути от Приёмной-9' })
    await page.evaluate(
      ({ x, z, y, yaw, pitch }) => {
        const { engine, G } = window.__archon
        engine.reset({ x, z, y, yaw, pitch }, {})
        G().set({ intro: false, locked: true, paused: false, time: 12 })
        for (let i = 0; i < 90; i++) engine.fixedStep(1 / 60)
        // The main RAF is paused for deterministic QA; flush its normal chunk queue explicitly.
        for (let i = 0; i < 100; i++) window.__archon.X.world.update(x, z, 1)
      },
      { x, z, y: heightAt(x, z), yaw, pitch },
    )
  }
  async function shot(name) {
    const state = await page.evaluate(() => {
      const { engine, X, G } = window.__archon
      engine.hudT = 0
      engine.render(1 / 60, 1, false)
      return {
        pos: X.player.pos.toArray(),
        air: X.player.air,
        grounded: X.player.grounded,
        hp: G().hp,
        fog: X.atmo.fog.density,
        sky: X.atmo.dome.visible,
        waterMeshes: [...X.world.chunks.values()].reduce(
          (n, c) => n + c.group.children.filter((o) => o.name === 'water:surface').length,
          0,
        ),
      }
    })
    report.states.push({ name, ...state })
    await page.screenshot({ path: join(out, name + '.png') })
    console.log(name, JSON.stringify(state))
    return state
  }
  const x = 3400,
    center = riverZ(x),
    level = riverLevel(x)
  await setup('canyon-bank', x, center + riverWidth(x) + 6, 0, -0.15)
  let s = await shot('river-bank'),
    start = s.pos
  await page.keyboard.down('KeyW')
  await page.evaluate(() => {
    for (let i = 0; i < 360; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyW')
  s = await shot('swimming')
  assert.ok(s.pos[2] < start[2] - 8, 'Нет непрерывного входа с берега')
  assert.ok(Math.abs(s.pos[1] - level + 0.35) < 0.6, 'Пловец не удерживается у поверхности')
  assert.ok(s.waterMeshes > 0)
  const diveKey = await page.evaluate(() => window.__archon.G().settings.bindings.crouch)
  await page.keyboard.down(diveKey)
  await page.evaluate(() => {
    for (let i = 0; i < 100; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up(diveKey)
  await page.evaluate(() => {
    window.__archon.X.player.pitch = -0.8
  })
  s = await shot('underwater')
  const underwaterPNG = PNG.sync.read(readFileSync(join(out, 'underwater.png'))),
    tones = new Set()
  for (let y = 180; y < 400; y += 3)
    for (let x = 200; x < 680; x += 3) {
      const i = (y * underwaterPNG.width + x) * 4,
        d = underwaterPNG.data
      tones.add((d[i] >> 2) + ',' + (d[i + 1] >> 2) + ',' + (d[i + 2] >> 2))
    }
  assert.ok(tones.size > 20, 'Подводный мир стёрт однотонным фоном: дно не видно')
  report.underwaterTones = tones.size
  assert.ok(s.air < 24 && s.sky === false && s.fog > 0.06, 'Нет подводного состояния')
  assert.ok(await page.evaluate(() => window.__archon.engine.saveGame('slot3')))
  const saved = s
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot3')))
  await capturePointerForQA(page)
  s = await shot('underwater-loaded')
  assert.ok(Math.hypot(...s.pos.map((v, i) => v - saved.pos[i])) < 0.02, 'Загрузка переносит пловца на дно')
  assert.ok(Math.abs(s.air - saved.air) < 0.02, 'Воздух должен сохраняться')
  const upKey = await page.evaluate(() => window.__archon.G().settings.bindings.jump)
  await page.keyboard.down(upKey)
  await page.evaluate(() => {
    for (let i = 0; i < 120; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up(upKey)
  await page.evaluate(() => {
    for (let i = 0; i < 150; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  s = await shot('surfaced')
  assert.ok(s.sky && s.air > saved.air, 'Не восстановились воздух/атмосфера')
  // Exit on the opposite bank, still from the same continuous swimming trajectory.
  await page.keyboard.down('KeyW')
  await page.evaluate(() => {
    for (let i = 0; i < 600; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyW')
  s = await shot('opposite-bank')
  assert.ok(s.grounded, 'Нет выхода на берег')
  // Inspection camera only after the continuous route and save/load proof.
  const raw = await page.evaluate(() => {
    const { X, engine } = window.__archon
    X.world.warm(3400, 477, 3)
    X.camera.position.set(3450, 115, 560)
    X.camera.lookAt(3380, 35, 450)
    if (engine.worldPipeline) engine.worldPipeline.render(1 / 60)
    else X.renderer.render(X.scene, X.camera)
    return X.renderer.domElement.toDataURL().split(',')[1]
  })
  writeFileSync(join(out, 'canyon-overview.png'), Buffer.from(raw, 'base64'))
  const coast = coastX(0)
  await setup('coast', coast - 12, 0, -Math.PI / 2, -0.12)
  await shot('coast')
  await setup('mountains', 3400, -500, 0, 0.45)
  await page.evaluate(() => window.__archon.X.world.warm(3400, -700, 3))
  await shot('mountains')
  assert.ok(waterAt(11000, 100).depth > 1000)
  report.deepBasin = { x: 11000, z: 100, ...waterAt(11000, 100) }
  assert.deepEqual(report.errors, [])
  console.log('GEOGRAPHY QA OK: берег → плавание → нырок → save/load → всплытие → другой берег; каньон/побережье/горы')
} catch (e) {
  report.failure = String(e)
  throw e
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
