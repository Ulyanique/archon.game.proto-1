// Cold-start browser QA for gameplay recovery, real chunk crossing, and a moving vehicle.
// Start the normal app server first, then run `npm run qa:game-recovery`.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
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
    const authoredCrate = X.props.find((prop) => prop.id === 'hub:s286')
    const rationPickup = X.interactables.find((item) => item.id === 'pk:hub:s367')
    if (!originalSourceChunk || !authoredCrate || !rationPickup) throw new Error('QA fixture crate/pickup must be active in source chunk 0,0')
    const rationBefore = window.__archon.G().inventory.f_ration ?? 0
    rationPickup.act()
    const rationAfter = window.__archon.G().inventory.f_ration ?? 0
    const rationPickedFlag = window.__archon.G().flags['picked:hub:s367']
    const authoredCrateHome = [...authoredCrate.home]
    const authoredCrateTarget = { x: authoredCrate.home[0] + 6, y: authoredCrate.home[1], z: authoredCrate.home[2] + 5 }
    authoredCrate.body.setTranslation(authoredCrateTarget, true)
    authoredCrate.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    authoredCrate.mesh.position.set(authoredCrateTarget.x, authoredCrateTarget.y, authoredCrateTarget.z)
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
    const yaw = Math.PI / 2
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
    const snapshot = engine.snapshot()
    const sourceChunkEvicted = !X.world.chunks.has('0,0')
    const sourcePropMod = X.propMods['hub:s286']
    const sourcePropGone = !X.props.some((prop) => prop.id === 'hub:s286')
    return {
      walkedTo,
      rationBefore,
      rationAfter,
      rationPickedFlag,
      player: snapshot.pos,
      prop: snapshot.propMods['hub:s286'],
      authoredCrateHome,
      sourcePropMod,
      sourcePropGone,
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
  assert.ok(captured.sourcePropGone, 'deactivating the source chunk should despawn its runtime crate')
  assert.equal(captured.rationAfter, captured.rationBefore + 1, 'collecting the source pickup should add exactly one ration')
  assert.equal(captured.rationPickedFlag, true, 'collecting the pickup should persist its world flag')
  assert.ok(captured.prop, 'the moved procedural crate should be saved as a prop modification')
  assert.deepEqual(captured.sourcePropMod, captured.prop, 'chunk deactivation should record the actual moved crate transform')
  assert.ok(Math.hypot(captured.prop[0] - captured.authoredCrateHome[0], captured.prop[2] - captured.authoredCrateHome[2]) > 0.4, 'the persisted crate override should differ from its generated home')
  assert.ok(captured.player.x > 256, 'player must physically cross the 256 m chunk boundary')
  assert.ok(captured.chunks.includes(captured.playerChunk), 'streaming should have materialized the player destination chunk')
  assert.ok(captured.chunks.includes(captured.vehicleChunk), 'streaming should have materialized the vehicle destination chunk')
  assert.equal(captured.sourceChunkInitiallyLoaded, true, 'origin chunk should be loaded at game start')
  assert.equal(captured.sourceChunkEvicted, true, 'streaming should unload the distant origin chunk after the physical traversal')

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
    const { X, engine } = window.__archon
    const vehicle = currentBuggy().save()
    const cx = Math.floor(vehicle.pos[0] / 64), cz = Math.floor(vehicle.pos[2] / 64)
    const player = engine.snapshot().pos
    const playerChunk = `${Math.floor(player.x / 64)},${Math.floor(player.z / 64)}`
    const sourceChunkAbsentOnResume = !X.world.chunks.has('0,0')
    const prop = X.propMods['hub:s286']
    return {
      money: window.__archon.G().money,
      rationCount: window.__archon.G().inventory.f_ration ?? 0,
      rationPickedFlag: window.__archon.G().flags['picked:hub:s367'],
      pos: player,
      prop,
      sourceChunkAbsentOnResume,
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
  assert.equal(restored.rationCount, captured.rationAfter, 'picked item count should survive emergency recovery')
  assert.equal(restored.rationPickedFlag, true, 'picked-item flag should survive emergency recovery')
  assert.ok(restored.pos.x > 256, 'player should resume beyond the chunk boundary')
  assert.equal(restored.playerChunkLoaded, true, 'the recovered player destination chunk should be loaded before play')
  assert.deepEqual(restored.prop, captured.prop, 'the moved procedural prop override should survive reload')
  assert.equal(restored.sourceChunkAbsentOnResume, true, 'the old source chunk should remain unloaded when the recovered session starts far away')
  assert.deepEqual(restored.vehicle.pos, captured.vehicle.pos, 'the physically moved vehicle should be restored')
  assert.equal(restored.vehicle.occupied, true, 'the driver seat/session should be restored')
  assert.equal(restored.vehicle.headlights, true)
  assert.equal(restored.vehicle.cameraMode, 'chase')
  assert.equal(restored.vehicleChunkLoaded, true, 'the vehicle destination chunk should be warmed before play')
  assert.equal(restored.openWorldStreaming, true, 'open-world streaming should not revert to a sealed-region cap')
  assert.ok(restored.recoveryLog.includes('Восстановлена аварийная копия игровой сессии'), 'the session must be restored from its emergency checkpoint after durable records were removed')
  assert.equal(restored.active, 'true')

  // Physically reverse along the same route; streaming must rebuild chunk 0,0 and apply the saved crate transform.
  const returned = await page.evaluate(async () => {
    const [{ Input }, { currentBuggy }, { useGame }] = await Promise.all([
      import('/src/engine/player/input.ts'),
      import('/src/engine/vehicles/buggy/runtime.ts'),
      import('/src/game/store.ts'),
    ])
    const { X, engine } = window.__archon
    const buggy = currentBuggy()
    // Chromium cannot restore pointer lock across a reload; restore the gameplay input gate for this scripted route.
    useGame.setState({ locked: true, paused: false })
    X.world.setQuality(1, false)
    Input.keys.add('KeyS')
    let steps = 0
    for (; steps < 5000; steps++) {
      engine.fixedStep(1 / 60)
      if (steps % 10 === 0) {
        X.world.update(buggy.current.x, buggy.current.z, 4)
        engine.chunkActivations.update(64)
      }
      if (buggy.current.x < 128 && X.world.chunks.has('0,0') && X.props.some((prop) => prop.id === 'hub:s286')) break
    }
    Input.keys.delete('KeyS')
    const crate = X.props.find((prop) => prop.id === 'hub:s286')
    const t = crate?.body.translation()
    return {
      steps,
      x: buggy.current.x,
      z: buggy.current.z,
      velocity: buggy.physics.body.linvel(),
      suspended: buggy.suspended,
      dormant: buggy.dormant,
      occupied: buggy.occupied,
      sourceChunkLoaded: X.world.chunks.has('0,0'),
      pickedItemReappeared: X.props.some((prop) => prop.id === 'hub:s367'),
      pickedItemInteractableReappeared: X.interactables.some((item) => item.id === 'pk:hub:s367'),
      cratePosition: t ? { x: t.x, y: t.y, z: t.z } : null,
      propOverride: X.propMods['hub:s286'],
    }
  })
  assert.ok(returned.steps < 5000, `the buggy should physically drive back into the origin streaming area: ${JSON.stringify(returned)}`)
  assert.ok(returned.x < 128, 'reverse drive should reach the origin chunk neighborhood')
  assert.equal(returned.occupied, true, 'the restored driver should remain seated while crossing back')
  assert.equal(returned.sourceChunkLoaded, true, 'the origin chunk should stream in naturally along the return route')
  assert.equal(returned.pickedItemReappeared, false, 'the collected ration should not respawn when the source chunk returns')
  assert.equal(returned.pickedItemInteractableReappeared, false, 'the collected ration interaction should remain absent after streaming')
  assert.ok(returned.cratePosition, 'the streamed source chunk should instantiate its moved procedural crate')
  assert.deepEqual(returned.propOverride, restored.prop, 'the crate modification should remain stable on return')
  assert.ok(Math.hypot(returned.cratePosition.x - restored.prop[0], returned.cratePosition.y - restored.prop[1], returned.cratePosition.z - restored.prop[2]) < 1e-4, 'the naturally streamed crate should use its saved authored transform')
  assert.deepEqual(errors, [], 'browser should report no page or console errors')

  await page.evaluate(() => window.__archon.engine.quitToTitle())
  await page.waitForFunction(() => window.__archon.G().screen === 'title')
  assert.equal(await page.evaluate(() => localStorage.getItem('archon.game.recovery.active.v1')), null, 'intentional return to title must stop auto-resume')

  // A same-origin second tab races a newer checkpoint against an older one in the shared IndexedDB slot.
  const peer = await browser.newPage()
  await peer.setRequestInterception(true)
  peer.on('request', (request) => {
    if (new URL(request.url()).pathname === '/src/main.tsx') request.abort().catch(() => {})
    else request.continue().catch(() => {})
  })
  await peer.goto(new URL('/', url).href, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  const raceSlot = 'qa:two-tab-recovery'
  await page.evaluate(async (slot) => (await import('/src/engine/saves.ts')).deleteSave(slot), raceSlot)
  const raceTime = Date.now() + 60_000
  const concurrentWriters = await Promise.all([
    page.evaluate(async ({ slot, ts }) => {
      const { writeSave } = await import('/src/engine/saves.ts')
      const realNow = Date.now
      Date.now = () => ts
      const pending = writeSave(slot, { character: { level: 2 }, hp: 101 }, 'Вкладка A · старый checkpoint')
      Date.now = realNow
      await pending
      return 'A'
    }, { slot: raceSlot, ts: raceTime + 1 }),
    peer.evaluate(async ({ slot, ts }) => {
      const { writeSave } = await import('/src/engine/saves.ts')
      const realNow = Date.now
      Date.now = () => ts
      const pending = writeSave(slot, { character: { level: 7 }, hp: 202 }, 'Вкладка B · новый checkpoint')
      Date.now = realNow
      await pending
      return 'B'
    }, { slot: raceSlot, ts: raceTime + 2 }),
  ])
  assert.deepEqual(concurrentWriters.sort(), ['A', 'B'])
  const [readA, readB] = await Promise.all([
    page.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), raceSlot),
    peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), raceSlot),
  ])
  assert.equal(readA?.data.hp, 202, 'tab A should observe the newest concurrent checkpoint')
  assert.equal(readB?.data.hp, 202, 'tab B should observe the newest concurrent checkpoint')

  const equalTimestamp = raceTime + 3
  await Promise.all([
    page.evaluate(async ({ slot, ts }) => {
      const { writeSave } = await import('/src/engine/saves.ts')
      const realNow = Date.now
      Date.now = () => ts
      const pending = writeSave(slot, { character: { level: 4 }, hp: 303 }, 'Вкладка A · collision')
      Date.now = realNow
      await pending
    }, { slot: raceSlot, ts: equalTimestamp }),
    peer.evaluate(async ({ slot, ts }) => {
      const { writeSave } = await import('/src/engine/saves.ts')
      const realNow = Date.now
      Date.now = () => ts
      const pending = writeSave(slot, { character: { level: 5 }, hp: 404 }, 'Вкладка B · collision')
      Date.now = realNow
      await pending
    }, { slot: raceSlot, ts: equalTimestamp }),
  ])
  const [equalReadA, equalReadB] = await Promise.all([
    page.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), raceSlot),
    peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), raceSlot),
  ])
  assert.ok([303, 404].includes(equalReadA?.data.hp), 'one intact writer should win a same-timestamp collision')
  assert.equal(equalReadA?.data.hp, equalReadB?.data.hp, 'both tabs must observe the same collision winner')
  await page.evaluate(async (slot) => (await import('/src/engine/saves.ts')).deleteSave(slot), raceSlot)
  assert.equal(await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), raceSlot), null, 'deleting the shared QA slot in one tab should be visible in the other')

  // Abort a real browser IndexedDB write and verify that the newer localStorage fallback wins.
  const abortSlot = 'qa:browser-idb-abort-fallback'
  await peer.evaluate(async (slot) => {
    const { deleteSave, writeSave } = await import('/src/engine/saves.ts')
    await deleteSave(slot)
    await writeSave(slot, { character: { level: 2 }, hp: 701 }, 'durable checkpoint before injected abort')
  }, abortSlot)
  const browserAbort = await peer.evaluate(async (slot) => {
    const [{ rawPut, rawGet }, { fnv }, { SAVE_VERSION }] = await Promise.all([
      import('/src/engine/saves/storage.ts'),
      import('/src/engine/saves/checksum.ts'),
      import('/src/engine/saves/types.ts'),
    ])
    const oldRecord = await rawGet(slot)
    if (!oldRecord) throw new Error('browser abort QA requires a durable checkpoint to preserve')
    const databasePrototype = IDBDatabase.prototype
    const originalTransaction = databasePrototype.transaction
    window.__qaAbortNextWrite = true
    window.__qaObservedAbort = false
    window.__qaAbortCallError = null
    databasePrototype.transaction = function (...args) {
      const transaction = originalTransaction.apply(this, args)
      if (window.__qaAbortNextWrite && args[1] === 'readwrite') {
        window.__qaAbortNextWrite = false
        transaction.addEventListener('abort', () => { window.__qaObservedAbort = true }, { once: true })
        queueMicrotask(() => {
          try { transaction.abort() } catch (error) { window.__qaAbortCallError = String(error) }
        })
      }
      return transaction
    }
    const json = JSON.stringify({ character: { level: 8 }, hp: 702, v: SAVE_VERSION })
    try {
      await rawPut({ slot, json, sum: fnv(json), ts: oldRecord.ts + 1, label: 'browser transaction abort', level: 8 })
    } finally {
      databasePrototype.transaction = originalTransaction
    }
    await new Promise((resolve) => setTimeout(resolve, 30))
    return { observedAbort: window.__qaObservedAbort, abortWasInjected: !window.__qaAbortNextWrite, abortCallError: window.__qaAbortCallError }
  }, abortSlot)
  assert.equal(browserAbort.abortWasInjected, true, `browser QA must target the next IDB write transaction: ${JSON.stringify(browserAbort)}`)
  assert.equal(browserAbort.observedAbort, true, `browser QA should observe the real IndexedDB transaction abort: ${JSON.stringify(browserAbort)}`)
  assert.equal(browserAbort.abortCallError, null)
  assert.equal(await peer.evaluate(async (slot) => (await (await import('/src/engine/saves.ts')).readSave(slot))?.data.hp, abortSlot), 702, 'newer localStorage fallback should beat stale durable checkpoint after browser IDB abort')
  await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).deleteSave(slot), abortSlot)

  // Serialize an aborted writer's localStorage fallback before a competing durable write in another tab.
  const abortRaceSlot = 'qa:cross-tab-abort-race'
  await peer.evaluate(async (slot) => {
    const { deleteSave, writeSave } = await import('/src/engine/saves.ts')
    await deleteSave(slot)
    await writeSave(slot, { character: { level: 2 }, hp: 711 }, 'durable checkpoint before cross-tab abort race')
  }, abortRaceSlot)
  const abortRaceBase = await page.evaluate(async (slot) => (await (await import('/src/engine/saves/storage.ts')).rawGet(slot))?.ts, abortRaceSlot)
  assert.equal(typeof abortRaceBase, 'number', 'cross-tab abort race requires an existing durable checkpoint')
  const abortLockOwner = await browser.newPage()
  await abortLockOwner.setRequestInterception(true)
  abortLockOwner.on('request', (request) => {
    if (new URL(request.url()).pathname === '/src/main.tsx') request.abort().catch(() => {})
    else request.continue().catch(() => {})
  })
  await abortLockOwner.goto(new URL('/', url).href, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await abortLockOwner.evaluate(async (slot) => {
    let announceLock
    const acquired = new Promise((resolve) => { announceLock = resolve })
    window.__qaAbortRaceLockTask = navigator.locks.request(`archon-save:${slot}`, async () => {
      announceLock()
      await new Promise((resolve) => { window.__qaReleaseAbortRaceLock = resolve })
    })
    await acquired
  }, abortRaceSlot)
  const abortedWriterQueued = await page.evaluate(async ({ slot, ts }) => {
    const [{ rawPut }, { fnv }, { SAVE_VERSION }] = await Promise.all([
      import('/src/engine/saves/storage.ts'),
      import('/src/engine/saves/checksum.ts'),
      import('/src/engine/saves/types.ts'),
    ])
    const databasePrototype = IDBDatabase.prototype
    const originalTransaction = databasePrototype.transaction
    window.__qaAbortNextRaceWrite = true
    window.__qaRaceAbortObserved = false
    databasePrototype.transaction = function (...args) {
      const transaction = originalTransaction.apply(this, args)
      if (window.__qaAbortNextRaceWrite && args[1] === 'readwrite') {
        window.__qaAbortNextRaceWrite = false
        transaction.addEventListener('abort', () => {
          window.__qaRaceAbortObserved = true
          databasePrototype.transaction = originalTransaction
        }, { once: true })
        queueMicrotask(() => {
          try { transaction.abort() } catch { /* already completed or aborted */ }
        })
      }
      return transaction
    }
    const json = JSON.stringify({ character: { level: 8 }, hp: 712, v: SAVE_VERSION })
    window.__qaAbortedRaceWriteSettled = false
    window.__qaAbortedRaceWrite = rawPut({ slot, json, sum: fnv(json), ts: ts + 1, label: 'aborted cross-tab writer', level: 8 }).then(
      () => { window.__qaAbortedRaceWriteSettled = true },
      (error) => { window.__qaAbortedRaceWriteSettled = true; window.__qaAbortedRaceWriteError = String(error) },
    )
    await new Promise((resolve) => setTimeout(resolve, 80))
    return { writePending: !window.__qaAbortedRaceWriteSettled, lockState: await navigator.locks.query() }
  }, { slot: abortRaceSlot, ts: abortRaceBase })
  assert.equal(abortedWriterQueued.writePending, true, 'aborted writer should queue on the held slot lock before touching IndexedDB')
  assert.ok(abortedWriterQueued.lockState.pending.some((lock) => lock.name === `archon-save:${abortRaceSlot}`))
  const durableWriterQueued = await peer.evaluate(async ({ slot, ts }) => {
    const [{ rawPut }, { fnv }, { SAVE_VERSION }] = await Promise.all([
      import('/src/engine/saves/storage.ts'),
      import('/src/engine/saves/checksum.ts'),
      import('/src/engine/saves/types.ts'),
    ])
    const json = JSON.stringify({ character: { level: 9 }, hp: 713, v: SAVE_VERSION })
    window.__qaDurableRaceWriteSettled = false
    window.__qaDurableRaceWrite = rawPut({ slot, json, sum: fnv(json), ts: ts + 2, label: 'newer durable cross-tab writer', level: 9 }).then(
      () => { window.__qaDurableRaceWriteSettled = true },
      (error) => { window.__qaDurableRaceWriteSettled = true; window.__qaDurableRaceWriteError = String(error) },
    )
    await new Promise((resolve) => setTimeout(resolve, 80))
    return { writePending: !window.__qaDurableRaceWriteSettled, lockState: await navigator.locks.query() }
  }, { slot: abortRaceSlot, ts: abortRaceBase })
  assert.equal(durableWriterQueued.writePending, true, 'a competing durable writer must queue behind the aborted writer')
  assert.ok(durableWriterQueued.lockState.pending.filter((lock) => lock.name === `archon-save:${abortRaceSlot}`).length >= 2, 'both cross-tab writes must serialize on one slot lock')
  await abortLockOwner.close()
  await Promise.all([
    page.evaluate(() => window.__qaAbortedRaceWrite),
    peer.evaluate(() => window.__qaDurableRaceWrite),
  ])
  const abortRaceFinal = await page.evaluate(() => ({ settled: window.__qaAbortedRaceWriteSettled, abortObserved: window.__qaRaceAbortObserved, error: window.__qaAbortedRaceWriteError ?? null }))
  const durableRaceFinal = await peer.evaluate(() => ({ settled: window.__qaDurableRaceWriteSettled, error: window.__qaDurableRaceWriteError ?? null }))
  assert.deepEqual(abortRaceFinal, { settled: true, abortObserved: true, error: null }, 'first writer should fall back successfully after its real IDB abort')
  assert.deepEqual(durableRaceFinal, { settled: true, error: null }, 'queued durable writer should commit after the fallback writer releases the slot')
  const delayedFallback = await page.evaluate((slot) => {
    const raw = localStorage.getItem('archon.save.' + slot)
    return raw ? JSON.parse(raw) : null
  }, abortRaceSlot)
  assert.ok(delayedFallback, `the aborted writer should eventually persist its local fallback: ${JSON.stringify(delayedFallback)}`)
  assert.equal(delayedFallback.ts, abortRaceBase + 1, 'the aborted writer should eventually persist its older fallback record')
  assert.equal(JSON.parse(delayedFallback.json).hp, 712)
  const abortRaceReads = await Promise.all([
    page.evaluate(async (slot) => (await (await import('/src/engine/saves.ts')).readSave(slot))?.data.hp, abortRaceSlot),
    peer.evaluate(async (slot) => (await (await import('/src/engine/saves.ts')).readSave(slot))?.data.hp, abortRaceSlot),
  ])
  assert.deepEqual(abortRaceReads, [713, 713], 'newer durable cross-tab checkpoint must beat the delayed stale localStorage fallback')
  await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).deleteSave(slot), abortRaceSlot)

  // Repeat the race with IDB disabled in both tabs to exercise shared localStorage fallback.
  const fallbackSlot = 'qa:two-tab-local-fallback'
  await page.evaluate(async (slot) => {
    await (await import('/src/engine/saves.ts')).deleteSave(slot)
    window.__qaOriginalIndexedDb = window.indexedDB
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })
    ;(await import('/src/engine/saves/storage.ts')).resetDbConnection()
  }, fallbackSlot)
  await peer.evaluate(async () => {
    window.__qaOriginalIndexedDb = window.indexedDB
    Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })
    ;(await import('/src/engine/saves/storage.ts')).resetDbConnection()
  })
  const [fallbackWriterA, fallbackWriterB] = await Promise.all([
    page.evaluate(async ({ slot, ts }) => {
      const { writeSave } = await import('/src/engine/saves.ts')
      const realNow = Date.now
      Date.now = () => ts
      const pending = writeSave(slot, { character: { level: 6 }, hp: 501 }, 'local fallback A')
      Date.now = realNow
      await pending
      return 'A'
    }, { slot: fallbackSlot, ts: raceTime + 4 }),
    peer.evaluate(async ({ slot, ts }) => {
      const { writeSave } = await import('/src/engine/saves.ts')
      const realNow = Date.now
      Date.now = () => ts
      const pending = writeSave(slot, { character: { level: 7 }, hp: 502 }, 'local fallback B')
      Date.now = realNow
      await pending
      return 'B'
    }, { slot: fallbackSlot, ts: raceTime + 5 }),
  ])
  assert.deepEqual([fallbackWriterA, fallbackWriterB], ['A', 'B'])
  const [fallbackReadA, fallbackReadB] = await Promise.all([
    page.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), fallbackSlot),
    peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), fallbackSlot),
  ])
  assert.equal(fallbackReadA?.data.hp, 502, 'localStorage fallback should retain the newer cross-tab checkpoint')
  assert.equal(fallbackReadB?.data.hp, 502, 'both tabs should observe the latest localStorage fallback')

  const fallbackEqualTimestamp = raceTime + 6
  await Promise.all([
    page.evaluate(async ({ slot, ts }) => {
      const { writeSave } = await import('/src/engine/saves.ts')
      const realNow = Date.now
      Date.now = () => ts
      const pending = writeSave(slot, { character: { level: 8 }, hp: 503 }, 'local fallback A · collision')
      Date.now = realNow
      await pending
    }, { slot: fallbackSlot, ts: fallbackEqualTimestamp }),
    peer.evaluate(async ({ slot, ts }) => {
      const { writeSave } = await import('/src/engine/saves.ts')
      const realNow = Date.now
      Date.now = () => ts
      const pending = writeSave(slot, { character: { level: 9 }, hp: 504 }, 'local fallback B · collision')
      Date.now = realNow
      await pending
    }, { slot: fallbackSlot, ts: fallbackEqualTimestamp }),
  ])
  const [fallbackEqualReadA, fallbackEqualReadB] = await Promise.all([
    page.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), fallbackSlot),
    peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), fallbackSlot),
  ])
  assert.ok([503, 504].includes(fallbackEqualReadA?.data.hp), 'one valid equal-timestamp local fallback should win')
  assert.equal(fallbackEqualReadA?.data.hp, fallbackEqualReadB?.data.hp, 'both tabs should observe the same local fallback winner')

  // Closing the tab that owns the fallback lock must release it so the other tab can finish its save.
  const closeSlot = 'qa:tab-close-lock-release'
  await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).deleteSave(slot), closeSlot)
  const closeLockOwner = await browser.newPage()
  await closeLockOwner.setRequestInterception(true)
  closeLockOwner.on('request', (request) => {
    if (new URL(request.url()).pathname === '/src/main.tsx') request.abort().catch(() => {})
    else request.continue().catch(() => {})
  })
  await closeLockOwner.goto(new URL('/', url).href, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await closeLockOwner.evaluate(async (slot) => {
    let announceLock
    const acquired = new Promise((resolve) => { announceLock = resolve })
    window.__qaHeldLockTask = navigator.locks.request(`archon-save:${slot}`, async () => {
      announceLock()
      await new Promise((resolve) => { window.__qaReleaseLock = resolve })
    })
    await acquired
  }, closeSlot)
  const queuedBehindTabLock = await peer.evaluate(async (slot) => {
    const [{ rawPut }, { fnv }, { SAVE_VERSION }] = await Promise.all([
      import('/src/engine/saves/storage.ts'),
      import('/src/engine/saves/checksum.ts'),
      import('/src/engine/saves/types.ts'),
    ])
    const json = JSON.stringify({ character: { level: 4 }, hp: 601, v: SAVE_VERSION })
    const record = { slot, json, sum: fnv(json), ts: Date.now() + 1, label: 'Save waiting on another tab lock', level: 4 }
    window.__qaSaveSettled = false
    window.__qaPendingSave = rawPut(record).then(
      () => { window.__qaSaveSettled = true },
      (error) => { window.__qaSaveSettled = true; window.__qaSaveError = String(error) },
    )
    await new Promise((resolve) => setTimeout(resolve, 80))
    return { waiting: !window.__qaSaveSettled, lockState: await navigator.locks.query() }
  }, closeSlot)
  assert.equal(queuedBehindTabLock.waiting, true, `the localStorage write should queue behind the first tab lock: ${JSON.stringify(queuedBehindTabLock)}`)
  assert.ok(queuedBehindTabLock.lockState.pending.some((lock) => lock.name === `archon-save:${closeSlot}`), 'the second tab should be pending on the fallback lock')
  await closeLockOwner.close()
  const afterOwnerClosed = await peer.evaluate(async () => {
    await window.__qaPendingSave
    return (await (await import('/src/engine/saves.ts')).readSave('qa:tab-close-lock-release'))?.data.hp
  })
  assert.equal(afterOwnerClosed, 601, 'closing a lock-owning tab should release and complete the waiting fallback write')

  // A delete queued after a fallback write must run after it, preventing a stale save from reappearing.
  const deleteRaceSlot = 'qa:fallback-delete-race'
  await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).deleteSave(slot), deleteRaceSlot)
  const deleteLockOwner = await browser.newPage()
  await deleteLockOwner.setRequestInterception(true)
  deleteLockOwner.on('request', (request) => {
    if (new URL(request.url()).pathname === '/src/main.tsx') request.abort().catch(() => {})
    else request.continue().catch(() => {})
  })
  await deleteLockOwner.goto(new URL('/', url).href, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await deleteLockOwner.evaluate(async (slot) => {
    let announceLock
    const acquired = new Promise((resolve) => { announceLock = resolve })
    window.__qaHeldDeleteLock = navigator.locks.request(`archon-save:${slot}`, async () => {
      announceLock()
      await new Promise((resolve) => { window.__qaReleaseDeleteLock = resolve })
    })
    await acquired
  }, deleteRaceSlot)
  const queuedDeleteRace = await peer.evaluate(async (slot) => {
    const [{ rawPut }, { fnv }, { SAVE_VERSION }, { deleteSave }] = await Promise.all([
      import('/src/engine/saves/storage.ts'),
      import('/src/engine/saves/checksum.ts'),
      import('/src/engine/saves/types.ts'),
      import('/src/engine/saves.ts'),
    ])
    const json = JSON.stringify({ character: { level: 2 }, hp: 602, v: SAVE_VERSION })
    window.__qaPutSettled = false
    window.__qaRacingPut = rawPut({ slot, json, sum: fnv(json), ts: Date.now() + 2, label: 'write before delete', level: 2 }).then(
      () => { window.__qaPutSettled = true },
      (error) => { window.__qaPutSettled = true; window.__qaPutError = String(error) },
    )
    await new Promise((resolve) => setTimeout(resolve, 80))
    window.__qaDeleteSettled = false
    window.__qaRacingDelete = deleteSave(slot).then(
      () => { window.__qaDeleteSettled = true },
      (error) => { window.__qaDeleteSettled = true; window.__qaDeleteError = String(error) },
    )
    await new Promise((resolve) => setTimeout(resolve, 80))
    return {
      putPending: !window.__qaPutSettled,
      deletePending: !window.__qaDeleteSettled,
      putError: window.__qaPutError ?? null,
      deleteError: window.__qaDeleteError ?? null,
      locks: await navigator.locks.query(),
    }
  }, deleteRaceSlot)
  assert.equal(queuedDeleteRace.putPending, true, 'fallback write should wait behind the held lock')
  assert.equal(queuedDeleteRace.deletePending, true, 'fallback delete should wait behind the queued write')
  assert.equal(queuedDeleteRace.putError, null)
  assert.equal(queuedDeleteRace.deleteError, null)
  assert.ok(queuedDeleteRace.locks.pending.filter((lock) => lock.name === `archon-save:${deleteRaceSlot}`).length >= 2, 'both the write and delete should be queued on the same fallback lock')
  await deleteLockOwner.close()
  await peer.evaluate(async () => Promise.all([window.__qaRacingPut, window.__qaRacingDelete]))
  assert.equal(await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), deleteRaceSlot), null, 'a delete queued behind a fallback write must leave no resurrected save')
  await peer.evaluate(async (slot) => {
    const { deleteSave } = await import('/src/engine/saves.ts')
    await deleteSave(slot)
    await deleteSave('qa:two-tab-local-fallback')
    await deleteSave('qa:tab-close-lock-release')
    Object.defineProperty(window, 'indexedDB', { value: window.__qaOriginalIndexedDb, configurable: true })
    ;(await import('/src/engine/saves/storage.ts')).resetDbConnection()
  }, deleteRaceSlot)
  await page.evaluate(async () => {
    Object.defineProperty(window, 'indexedDB', { value: window.__qaOriginalIndexedDb, configurable: true })
    ;(await import('/src/engine/saves/storage.ts')).resetDbConnection()
  })
  assert.equal(await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), fallbackSlot), null)
  assert.equal(await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), closeSlot), null)
  assert.equal(await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), deleteRaceSlot), null)

  // The same per-slot lock covers IDB primary+backup writes and delete as one ordered operation.
  const idbDeleteRaceSlot = 'qa:idb-save-delete-order'
  await peer.evaluate(async (slot) => {
    const { deleteSave, writeSave } = await import('/src/engine/saves.ts')
    await deleteSave(slot)
    await writeSave(slot, { character: { level: 2 }, hp: 801 }, 'durable before ordered delete')
  }, idbDeleteRaceSlot)
  const idbDeleteLockOwner = await browser.newPage()
  await idbDeleteLockOwner.setRequestInterception(true)
  idbDeleteLockOwner.on('request', (request) => {
    if (new URL(request.url()).pathname === '/src/main.tsx') request.abort().catch(() => {})
    else request.continue().catch(() => {})
  })
  await idbDeleteLockOwner.goto(new URL('/', url).href, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await idbDeleteLockOwner.evaluate(async (slot) => {
    let announceLock
    const acquired = new Promise((resolve) => { announceLock = resolve })
    window.__qaIdbDeleteLockTask = navigator.locks.request(`archon-save:${slot}`, async () => {
      announceLock()
      await new Promise((resolve) => { window.__qaReleaseIdbDeleteLock = resolve })
    })
    await acquired
  }, idbDeleteRaceSlot)
  const queuedIdbWrite = await peer.evaluate(async (slot) => {
    window.__qaIdbWriteSettled = false
    window.__qaIdbWritePromise = (await import('/src/engine/saves.ts')).writeSave(slot, { character: { level: 3 }, hp: 802 }, 'durable writer queued before delete').then(
      () => { window.__qaIdbWriteSettled = true },
      (error) => { window.__qaIdbWriteSettled = true; window.__qaIdbWriteError = String(error) },
    )
    await new Promise((resolve) => setTimeout(resolve, 80))
    return { pending: !window.__qaIdbWriteSettled, locks: await navigator.locks.query() }
  }, idbDeleteRaceSlot)
  const queuedIdbDelete = await page.evaluate(async (slot) => {
    window.__qaIdbDeleteSettled = false
    window.__qaIdbDeletePromise = (await import('/src/engine/saves.ts')).deleteSave(slot).then(
      () => { window.__qaIdbDeleteSettled = true },
      (error) => { window.__qaIdbDeleteSettled = true; window.__qaIdbDeleteError = String(error) },
    )
    await new Promise((resolve) => setTimeout(resolve, 80))
    return { pending: !window.__qaIdbDeleteSettled, locks: await navigator.locks.query() }
  }, idbDeleteRaceSlot)
  assert.equal(queuedIdbWrite.pending, true)
  assert.equal(queuedIdbDelete.pending, true)
  assert.ok(queuedIdbDelete.locks.pending.filter((lock) => lock.name === `archon-save:${idbDeleteRaceSlot}`).length >= 2, 'IDB save and delete should queue on the same slot lock')
  await idbDeleteLockOwner.close()
  await Promise.all([
    peer.evaluate(() => window.__qaIdbWritePromise),
    page.evaluate(() => window.__qaIdbDeletePromise),
  ])
  assert.equal(await peer.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), idbDeleteRaceSlot), null, 'delete queued after full IDB writeSave transaction must remove primary and backup')
  assert.equal(await page.evaluate(async (slot) => (await import('/src/engine/saves.ts')).readSave(slot), idbDeleteRaceSlot), null)

  // Closing the gameplay writer during a lock-blocked save must preserve its live snapshot via pagehide emergency recovery.
  await page.evaluate(() => document.querySelector('.title-menu button').click())
  await page.waitForFunction(() => localStorage.getItem('archon.game.recovery.active.v1') === 'true' && window.__archon?.G().screen === 'game', { timeout: 60_000 })
  await new Promise((resolve) => setTimeout(resolve, 300))
  await peer.evaluate(async () => {
    const { deleteSave } = await import('/src/engine/saves.ts')
    await deleteSave('recovery')
  })
  await page.evaluate(() => { window.__archon.G().flags.qa_writer_close_recovery = true })
  await peer.evaluate(async () => {
    let announceLock
    const acquired = new Promise((resolve) => { announceLock = resolve })
    window.__qaWriterCloseLockTask = navigator.locks.request('archon-save:recovery', async () => {
      announceLock()
      await new Promise((resolve) => { window.__qaReleaseWriterCloseLock = resolve })
    })
    await acquired
  })
  const closeWriterSave = await page.evaluate(async () => {
    window.__qaClosingSaveSettled = false
    window.__qaClosingSave = window.__archon.engine.saveGame('recovery').then(
      (result) => { window.__qaClosingSaveSettled = true; window.__qaClosingSaveResult = result },
      (error) => { window.__qaClosingSaveSettled = true; window.__qaClosingSaveError = String(error) },
    )
    await new Promise((resolve) => setTimeout(resolve, 80))
    return {
      savePending: !window.__qaClosingSaveSettled,
      error: window.__qaClosingSaveError ?? null,
      lockState: await navigator.locks.query(),
    }
  })
  assert.equal(closeWriterSave.savePending, true, 'writer save must still be waiting on the other tab lock')
  assert.equal(closeWriterSave.error, null)
  assert.ok(closeWriterSave.lockState.pending.some((lock) => lock.name === 'archon-save:recovery'), 'writer save must be blocked before the writer tab closes')
  await page.close()
  const afterWriterClosed = await peer.evaluate(async () => {
    const { readSave } = await import('/src/engine/saves.ts')
    const { readEmergencyGameSave, isGameRecoveryActive } = await import('/src/engine/saves/session-recovery.ts')
    const recovered = await readSave('recovery')
    return {
      hp: recovered?.data.hp,
      flag: recovered?.data.flags?.qa_writer_close_recovery,
      restoredFromEmergency: recovered?.restoredFromEmergency === true,
      emergencyPresent: !!readEmergencyGameSave(),
      sessionStillMarkedActive: isGameRecoveryActive(),
    }
  })
  assert.equal(afterWriterClosed.flag, true, `pagehide should preserve the live writer snapshot: ${JSON.stringify(afterWriterClosed)}`)
  assert.equal(afterWriterClosed.restoredFromEmergency, true, 'closing writer tab should recover from its synchronous emergency checkpoint')
  assert.equal(afterWriterClosed.emergencyPresent, true)
  assert.equal(afterWriterClosed.sessionStillMarkedActive, true, 'an unintentional tab close must retain the active-session marker')
  await peer.evaluate(async () => {
    window.__qaReleaseWriterCloseLock()
    await window.__qaWriterCloseLockTask
    const { deleteSave } = await import('/src/engine/saves.ts')
    const { setGameRecoveryActive } = await import('/src/engine/saves/session-recovery.ts')
    await deleteSave('recovery')
    setGameRecoveryActive(false)
  })
  await peer.close()

  // The regular QA browser is single-process. Use a separate multiprocess browser to crash only a writer renderer.
  const hardCrashBrowser = await puppeteer.launch({
    args: chromium.args.filter((arg) => arg !== '--single-process' && arg !== '--in-process-gpu' && !arg.startsWith('--renderer-process-limit')).concat(['--no-sandbox', '--disable-dev-shm-usage']),
    defaultViewport: { width: 900, height: 650, deviceScaleFactor: 1 },
    executablePath: await chromium.executablePath(),
    headless: true,
    protocolTimeout: 30_000,
  })
  try {
    const setup = await hardCrashBrowser.newPage()
    await setup.setRequestInterception(true)
    setup.on('request', (request) => {
      if (new URL(request.url()).pathname === '/src/main.tsx') request.abort().catch(() => {})
      else request.continue().catch(() => {})
    })
    await setup.goto(new URL('/', url).href, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    const hardCrashBaseline = await setup.evaluate(async () => {
      const [{ deleteSave, writeSave }, { rawGet }] = await Promise.all([
        import('/src/engine/saves.ts'),
        import('/src/engine/saves/storage.ts'),
      ])
      const { setGameRecoveryActive, writeEmergencyGameSave } = await import('/src/engine/saves/session-recovery.ts')
      const data = { character: { level: 3 }, hp: 51, flags: { qa_hard_crash_checkpoint: true } }
      await deleteSave('recovery')
      await writeSave('recovery', data, 'confirmed checkpoint before hard renderer crash')
      const durable = await rawGet('recovery')
      writeEmergencyGameSave(data, 'emergency checkpoint before hard renderer crash', undefined, durable.ts + 1)
      setGameRecoveryActive(true)
      return durable.ts
    })
    await setup.close()

    const crashWriter = await hardCrashBrowser.newPage()
    await crashWriter.setRequestInterception(true)
    crashWriter.on('request', (request) => {
      if (new URL(request.url()).pathname === '/src/main.tsx') request.abort().catch(() => {})
      else request.continue().catch(() => {})
    })
    await crashWriter.goto(new URL('/', url).href, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    const crashSession = await crashWriter.createCDPSession()
    const targetCrashed = new Promise((resolve) => crashSession.once('Inspector.targetCrashed', resolve))
    let writeReadyResolve, writeReadyReject
    const writeReady = new Promise((resolve, reject) => { writeReadyResolve = resolve; writeReadyReject = reject })
    crashWriter.on('console', (message) => {
      if (message.text() !== 'ARCHON_QA_RENDERER_CRASH_READY') return
      try {
        const browserPid = hardCrashBrowser.process()?.pid
        if (!browserPid) throw new Error('multiprocess Chromium process id is unavailable')
        const processes = execFileSync('ps', ['-eo', 'pid=,ppid=,args='], { encoding: 'utf8' }).trim().split(String.fromCharCode(10))
        const rendererPids = processes
          .map((line) => line.trim().match(/^([0-9]+)[ ]+([0-9]+)[ ]+(.*)$/))
          .filter((match) => match && Number(match[2]) === browserPid && match[3].includes('--type=renderer'))
          .map((match) => Number(match[1]))
        if (!rendererPids.length) throw new Error('no renderer process found for the blocked crash writer')
        for (const pid of rendererPids) {
          try { process.kill(pid, 'SIGKILL') } catch (error) {
            if (error?.code !== 'ESRCH') throw error
          }
        }
        writeReadyResolve(rendererPids)
      } catch (error) { writeReadyReject(error) }
    })
    const pendingHardCrashWrite = crashWriter.evaluate(async (ts) => {
      const { rawPut, rawGet } = await import('/src/engine/saves/storage.ts')
      const { fnv } = await import('/src/engine/saves/checksum.ts')
      const { SAVE_VERSION } = await import('/src/engine/saves/types.ts')
      await rawGet('recovery') // ensure the database is open before instrumenting the next write transaction
      localStorage.removeItem('qa.renderer-crash.pagehide')
      window.addEventListener('pagehide', () => localStorage.setItem('qa.renderer-crash.pagehide', 'called'), { once: true })
      const databasePrototype = IDBDatabase.prototype
      const originalTransaction = databasePrototype.transaction
      window.__qaCrashNextWrite = true
      databasePrototype.transaction = function (...args) {
        const transaction = originalTransaction.apply(this, args)
        if (window.__qaCrashNextWrite && args[1] === 'readwrite') {
          window.__qaCrashNextWrite = false
          console.log('ARCHON_QA_RENDERER_CRASH_READY')
          while (true) { /* hold the renderer before the transaction can enqueue a write request */ }
        }
        return transaction
      }
      const json = JSON.stringify({ character: { level: 9 }, hp: 99, flags: { qa_uncommitted_crash_write: true }, v: SAVE_VERSION })
      await rawPut({ slot: 'recovery', json, sum: fnv(json), ts: ts + 2, label: 'uncommitted at renderer crash', level: 9 })
    }, hardCrashBaseline).catch(() => {})
    await Promise.race([
      writeReady,
      new Promise((_, reject) => setTimeout(() => reject(new Error('renderer did not reach the in-flight IDB transaction')), 15_000)),
    ])
    await Promise.race([
      targetCrashed,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Chromium did not report the crashed writer renderer')), 15_000)),
    ])
    await crashSession.detach().catch(() => {})

    const hardCrashObserver = await hardCrashBrowser.newPage()
    await hardCrashObserver.setRequestInterception(true)
    hardCrashObserver.on('request', (request) => {
      if (new URL(request.url()).pathname === '/src/main.tsx') request.abort().catch(() => {})
      else request.continue().catch(() => {})
    })
    await hardCrashObserver.goto(new URL('/', url).href, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    const hardCrashRecovery = await hardCrashObserver.evaluate(async () => {
      const [{ readSave }, { rawGet }] = await Promise.all([
        import('/src/engine/saves.ts'),
        import('/src/engine/saves/storage.ts'),
      ])
      const { isGameRecoveryActive, readEmergencyGameSave } = await import('/src/engine/saves/session-recovery.ts')
      const [recovered, durable] = await Promise.all([readSave('recovery'), rawGet('recovery')])
      return {
        durableHp: durable ? JSON.parse(durable.json).hp : null,
        hp: recovered?.data.hp,
        checkpointFlag: recovered?.data.flags?.qa_hard_crash_checkpoint,
        uncommittedFlagPresent: recovered?.data.flags?.qa_uncommitted_crash_write === true,
        restoredFromEmergency: recovered?.restoredFromEmergency === true,
        emergencyStillValid: !!readEmergencyGameSave(),
        activeSession: isGameRecoveryActive(),
        pagehideCalled: localStorage.getItem('qa.renderer-crash.pagehide'),
      }
    })
    assert.deepEqual(hardCrashRecovery, {
      durableHp: 51,
      hp: 51,
      checkpointFlag: true,
      uncommittedFlagPresent: false,
      restoredFromEmergency: true,
      emergencyStillValid: true,
      activeSession: true,
      pagehideCalled: null,
    }, `hard renderer crash must preserve the last confirmed checkpoint without pagehide: ${JSON.stringify(hardCrashRecovery)}`)
    await hardCrashObserver.evaluate(async () => {
      const { deleteSave } = await import('/src/engine/saves.ts')
      const { setGameRecoveryActive } = await import('/src/engine/saves/session-recovery.ts')
      await deleteSave('recovery')
      setGameRecoveryActive(false)
    })
    await hardCrashObserver.close()
  } finally {
    await hardCrashBrowser.close().catch(() => {})
  }
  console.log('GAME RECOVERY BROWSER QA OK: physical round trip, chunk prop + pickup restore, writer-close and hard-crash recovery, IDB/localStorage races')
} finally {
  await browser.close()
}
