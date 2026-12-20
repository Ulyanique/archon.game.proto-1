// Cold-start browser QA for the hidden gameplay recovery checkpoint.
// Start the normal app server first, then run `npm run qa:game-recovery`.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const url = process.env.QA_URL ?? 'http://127.0.0.1:5173/'
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--renderer-process-limit=1'],
  defaultViewport: { width: 900, height: 650, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 180_000,
})

try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  // Keep UI/loading RAFs working but skip the continuously rendering world loop in headless QA.
  await page.evaluateOnNewDocument(() => {
    const requestFrame = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (callback) => callback === window.__archon?.engine?.frame ? 0 : requestFrame(callback)
  })

  await page.goto(url, { waitUntil: 'networkidle2', timeout: 120_000 })
  await page.waitForFunction(() => {
    const start = document.querySelector('.title-menu button')
    return start && !start.disabled && window.__archon?.engine?.ready
  }, { timeout: 120_000 })
  await page.evaluate(() => document.querySelector('.title-menu button').click())
  await page.waitForFunction(() => localStorage.getItem('archon.game.recovery.active.v1') === 'true' && window.__archon?.G().screen === 'game', { timeout: 90_000 })

  const captured = await page.evaluate(async () => {
    const { currentBuggy } = await import('/src/engine/vehicles/buggy/runtime.ts')
    const buggy = currentBuggy()
    buggy.physics.body.setTranslation({ x: 74, y: 14, z: 22 }, true)
    buggy.current.set(74, 14, 22)
    buggy.prev.copy(buggy.current)
    buggy.headlights = true
    buggy.cameraMode = 'chase'
    window.__archon.G().money = 1234
    // CHUNK is 64 m; x=65 starts in streamed region 1,0 rather than the spawn region 0,0.
    window.__archon.X.player.pos.set(65, 18, 20)
    window.__archon.X.player.prev.copy(window.__archon.X.player.pos)
    window.__archon.X.propMods['qa:authored-crate'] = [68, 0, 24]
    const snapshot = window.__archon.engine.snapshot()
    return { money: snapshot.money, pos: snapshot.pos, prop: snapshot.propMods['qa:authored-crate'], vehicle: snapshot.vehicle }
  })
  assert.equal(captured.money, 1234)
  assert.equal(captured.pos.x, 65)
  assert.deepEqual(captured.prop, [68, 0, 24])
  assert.equal(captured.vehicle.pos[0], 74)

  // Triggers the real beforeunload/pagehide emergency checkpoint and cold-start path.
  await page.reload({ waitUntil: 'networkidle2', timeout: 120_000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready === true, { timeout: 120_000 })
  await page.waitForFunction(() => window.__archon?.G().screen === 'game' && window.__archon.G().money === 1234, { timeout: 120_000 })

  const restored = await page.evaluate(async () => {
    const { currentBuggy } = await import('/src/engine/vehicles/buggy/runtime.ts')
    return {
      money: window.__archon.G().money,
      pos: window.__archon.engine.snapshot().pos,
      prop: window.__archon.X.propMods['qa:authored-crate'],
      chunkLoaded: window.__archon.X.world.chunks.has('1,0'),
      vehicle: currentBuggy().save(),
      active: localStorage.getItem('archon.game.recovery.active.v1'),
    }
  })
  assert.equal(restored.money, captured.money, 'player progress should be restored')
  assert.equal(restored.pos.x, 65, 'player position across the 0,0 → 1,0 boundary should be restored')
  assert.deepEqual(restored.prop, captured.prop, 'world-object modifications should survive reload')
  assert.equal(restored.chunkLoaded, true, 'the restored destination chunk should be warmed before play')
  assert.deepEqual(restored.vehicle.pos, captured.vehicle.pos, 'vehicle position should be restored')
  assert.equal(restored.vehicle.headlights, true)
  assert.equal(restored.vehicle.cameraMode, 'chase')
  assert.equal(restored.active, 'true')
  assert.deepEqual(errors, [], 'browser should report no page or console errors')

  await page.evaluate(() => window.__archon.engine.quitToTitle())
  await page.waitForFunction(() => window.__archon.G().screen === 'title')
  assert.equal(await page.evaluate(() => localStorage.getItem('archon.game.recovery.active.v1')), null, 'intentional return to title must stop auto-resume')
  console.log('GAME RECOVERY BROWSER QA OK: cold reload, player progress, chunk restore, world modification, vehicle, and intentional title return')
} finally {
  await browser.close()
}
