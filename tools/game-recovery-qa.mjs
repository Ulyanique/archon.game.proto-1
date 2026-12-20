// Cold-start browser QA for gameplay recovery, real chunk crossing, and a moving vehicle.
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
    const [{ Input }, { heightAt }, { currentBuggy }, { enterBuggy }] = await Promise.all([
      import('/src/engine/player/input.ts'),
      import('/src/engine/terrain.ts'),
      import('/src/engine/vehicles/buggy/runtime.ts'),
      import('/src/engine/vehicles/buggy/access.ts'),
    ])
    const { X, engine } = window.__archon
    const originalSourceChunk = X.world.chunks.get('0,0')
    X.world.setQuality(1, false)
    X.world.setStreamingLimit(null)
    window.__archon.G().flags.bunker_mode = false

    // Move the actual kinematic player from chunk 3,0 into 4,0; the stream update should evict the origin chunk.
    const player = X.player
    const boundaryX = 255.2, routeZ = 20
    X.world.warm(boundaryX, routeZ, 1)
    player.pos.set(boundaryX, heightAt(boundaryX, routeZ) + 1.2, routeZ)
    player.prev.copy(player.pos)
    player.vel.set(0, 0, 0)
    player.grounded = true
    player.body.setTranslation(player.pos, true)
    player.body.setNextKinematicTranslation(player.pos)
    Input.keys.add('KeyD')
    for (let step = 0; step < 100; step++) {
      engine.fixedStep(1 / 60)
      if (step % 10 === 0) {
        X.world.update(player.pos.x, player.pos.z, 2)
        engine.chunkActivations.update(64)
      }
    }
    Input.keys.delete('KeyD')
    const walkedTo = player.pos.x

    // Board and physically drive the buggy across the same 64 m boundary.
    const buggy = currentBuggy()
    const vehicleX = boundaryX, vehicleY = heightAt(vehicleX, routeZ) + 0.8
    const yaw = Math.PI / 4
    X.world.warm(vehicleX, routeZ, 1)
    buggy.physics.body.setTranslation({ x: vehicleX, y: vehicleY, z: routeZ }, true)
    buggy.physics.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
    buggy.physics.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    buggy.current.set(vehicleX, vehicleY, routeZ)
    buggy.prev.copy(buggy.current)
    buggy.currentQ.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2))
    buggy.prevQ.copy(buggy.currentQ)
    buggy.headlights = true
    buggy.cameraMode = 'chase'
    enterBuggy(buggy)
    Input.keys.add('KeyW')
    for (let step = 0; step < 180; step++) {
      engine.fixedStep(1 / 60)
      if (step % 10 === 0) {
        X.world.update(buggy.current.x, buggy.current.z, 2)
        engine.chunkActivations.update(64)
      }
    }
    Input.keys.delete('KeyW')

    window.__archon.G().money = 1234
    X.propMods['qa:authored-crate'] = [260, 0, 24]
    const snapshot = engine.snapshot()
    const sourceChunkEvicted = !X.world.chunks.has('0,0')
    if (sourceChunkEvicted) X.world.warm(20, routeZ, 0)
    return {
      walkedTo,
      player: snapshot.pos,
      prop: snapshot.propMods['qa:authored-crate'],
      vehicle: snapshot.vehicle,
      playerChunk: `${Math.floor(snapshot.pos.x / 64)},${Math.floor(snapshot.pos.z / 64)}`,
      vehicleChunk: `${Math.floor(snapshot.vehicle.pos[0] / 64)},${Math.floor(snapshot.vehicle.pos[2] / 64)}`,
      sourceChunkInitiallyLoaded: !!originalSourceChunk,
      sourceChunkEvicted,
      sourceChunkRegenerated: !!originalSourceChunk && X.world.chunks.get('0,0') !== originalSourceChunk,
      chunks: [...X.world.chunks.keys()],
    }
  })
  assert.ok(captured.walkedTo > 256, 'player must physically cross the chunk boundary')
  assert.ok(captured.vehicle.pos[0] > 256, 'the occupied buggy must physically cross the chunk boundary')
  assert.equal(captured.vehicle.occupied, true)
  assert.ok(captured.player.x > 256, 'player must physically cross the 256 m chunk boundary')
  assert.ok(captured.chunks.includes(captured.playerChunk), 'streaming should have materialized the player destination chunk')
  assert.ok(captured.chunks.includes(captured.vehicleChunk), 'streaming should have materialized the vehicle destination chunk')
  assert.equal(captured.sourceChunkInitiallyLoaded, true, 'origin chunk should be loaded at game start')
  assert.equal(captured.sourceChunkEvicted, true, 'streaming should unload the distant origin chunk after the physical traversal')
  assert.equal(captured.sourceChunkRegenerated, true, 'the previously unloaded origin chunk should be rebuilt on demand')

  // Remove both durable recovery records to prove this cold start really uses the synchronous
  // emergency checkpoint written by beforeunload/pagehide, not a stale IndexedDB copy.
  const durableRecovery = await page.evaluate(async () => {
    const { rawDel, rawGet } = await import('/src/engine/saves/storage.ts')
    await rawDel('recovery')
    await rawDel('recovery_bak')
    return {
      primary: await rawGet('recovery'),
      backup: await rawGet('recovery_bak'),
    }
  })
  assert.equal(durableRecovery.primary, null, 'durable recovery primary must be absent before cold reload')
  assert.equal(durableRecovery.backup, null, 'durable recovery backup must be absent before cold reload')

  // Triggers the real beforeunload/pagehide emergency checkpoint and cold-start path.
  await page.reload({ waitUntil: 'networkidle2', timeout: 120_000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready === true, { timeout: 120_000 })
  await page.waitForFunction(() => window.__archon?.G().screen === 'game' && window.__archon.G().money === 1234, { timeout: 120_000 })

  const restored = await page.evaluate(async () => {
    const { currentBuggy } = await import('/src/engine/vehicles/buggy/runtime.ts')
    const vehicle = currentBuggy().save()
    const cx = Math.floor(vehicle.pos[0] / 64), cz = Math.floor(vehicle.pos[2] / 64)
    const player = window.__archon.engine.snapshot().pos
    const playerChunk = `${Math.floor(player.x / 64)},${Math.floor(player.z / 64)}`
    return {
      money: window.__archon.G().money,
      pos: player,
      prop: window.__archon.X.propMods['qa:authored-crate'],
      playerChunk,
      playerChunkLoaded: window.__archon.X.world.chunks.has(playerChunk),
      vehicle,
      vehicleChunk: `${cx},${cz}`,
      vehicleChunkLoaded: window.__archon.X.world.chunks.has(`${cx},${cz}`),
      openWorldStreaming: window.__archon.X.world.streamingLimit === null,
      recoveryLog: window.__archon.G().log,
      active: localStorage.getItem('archon.game.recovery.active.v1'),
    }
  })
  assert.equal(restored.money, 1234, 'player progress should be restored')
  assert.ok(restored.pos.x > 256, 'player should resume beyond the chunk boundary')
  assert.equal(restored.playerChunkLoaded, true, 'the recovered player destination chunk should be loaded before play')
  assert.deepEqual(restored.prop, captured.prop, 'world-object modifications should survive reload')
  assert.deepEqual(restored.vehicle.pos, captured.vehicle.pos, 'the physically moved vehicle should be restored')
  assert.equal(restored.vehicle.occupied, true, 'the driver seat/session should be restored')
  assert.equal(restored.vehicle.headlights, true)
  assert.equal(restored.vehicle.cameraMode, 'chase')
  assert.equal(restored.vehicleChunkLoaded, true, 'the vehicle destination chunk should be warmed before play')
  assert.equal(restored.openWorldStreaming, true, 'open-world streaming should not revert to a sealed-region cap')
  assert.ok(restored.recoveryLog.includes('Восстановлена аварийная копия игровой сессии'), 'the session must be restored from its emergency checkpoint after durable records were removed')
  assert.equal(restored.active, 'true')
  assert.deepEqual(errors, [], 'browser should report no page or console errors')

  await page.evaluate(() => window.__archon.engine.quitToTitle())
  await page.waitForFunction(() => window.__archon.G().screen === 'title')
  assert.equal(await page.evaluate(() => localStorage.getItem('archon.game.recovery.active.v1')), null, 'intentional return to title must stop auto-resume')
  console.log('GAME RECOVERY BROWSER QA OK: physical crossing, origin chunk unload/rebuild, emergency-only cold reload, streamed state, and title return')
} finally {
  await browser.close()
}
