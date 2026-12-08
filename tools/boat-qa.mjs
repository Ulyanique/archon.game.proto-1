// Chromium: первый транспорт — настоящее управление, физика, посадка и сохранение.
// node --import tsx tools/boat-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/boat')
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
const report = { errors: [], states: [], trace: [] }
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
    G().set({ intro: false, paused: false, locked: true })
    for (let i = 0; i < 90; i++) engine.fixedStep(1 / 60)
  })
  if (process.env.SOUND_QA) {
    const chunk = readdirSync('dist/assets').find((n) => /^audio-.*\.js$/.test(n))
    assert.ok(chunk)
    const { unlockVehicleAudio } = await import('./audio/unlock.mjs')
    await unlockVehicleAudio(page, chunk)
  }
  const { capturePointerForQA } = await import('./browser-session.mjs')
  await capturePointerForQA(page)
  const { HARBORS, berth } = await import('../src/engine/harbor/layout.ts')
  const { heightAt } = await import('../src/engine/terrain/height.ts')
  const h = HARBORS[0],
    a = berth(h)
  // Separate cold-approach stress fixture, NOT part of the continuous sea route.
  report.preparation = await page.evaluate(
    ({ x, y, z }) => {
      const { engine, X, G } = window.__archon
      engine.reset({ x, y, z, yaw: -Math.PI / 2, pitch: 0 }, {})
      G().set({ intro: false, locked: true, paused: false, time: 12 })
      let warmCalls = 0,
        active = 0,
        frames = 0,
        maxUnits = 0,
        peakMs = 0,
        spawned = false
      const originalWarm = X.world.warm,
        originalActivate = X.world.onActivate
      X.world.warm = function (...args) {
        warmCalls++
        return originalWarm.apply(this, args)
      }
      X.world.onActivate = function (c) {
        active++
        originalActivate(c)
      }
      try {
        for (; frames < 150; frames++) {
          engine.fixedStep(1 / 60)
          const before = new Set(X.world.chunks.keys()),
            acts = active,
            t = performance.now()
          X.world.update(X.player.pos.x, X.player.pos.z, 1)
          peakMs = Math.max(peakMs, performance.now() - t)
          const built = [...X.world.chunks.keys()].filter((k) => !before.has(k)).length
          maxUnits = Math.max(maxUnits, built + active - acts)
          if ([...X.phys.owners.values()].some((o) => o.part === 'boat')) {
            spawned = true
            break
          }
        }
        return { warmCalls, frames, maxUnits, peakMs, spawned }
      } finally {
        X.world.warm = originalWarm
        X.world.onActivate = originalActivate
      }
    },
    { x: h.x - 145, y: heightAt(h.x - 145, h.z), z: h.z },
  )
  assert.equal(report.preparation.warmCalls, 0)
  assert.ok(report.preparation.spawned && report.preparation.maxUnits <= 1)
  // One regional starting fixture; not a claim of continuous arrival from the desert.
  await page.evaluate(
    ({ x, y, z }) => {
      const { engine, G } = window.__archon
      engine.reset({ x, y, z, yaw: -Math.PI / 2, pitch: 0 }, {})
      G().set({ intro: false, locked: true, paused: false, time: 12 })
      for (let i = 0; i < 90; i++) engine.fixedStep(1 / 60)
      for (let i = 0; i < 70; i++) window.__archon.X.world.update(x, z, 1)
    },
    { x: h.x - 11, y: heightAt(h.x - 11, h.z), z: h.z },
  )
  const state = () =>
    page.evaluate(() => {
      const { X, G } = window.__archon,
        b = [...X.phys.owners.values()].find((o) => o.part === 'boat')?.ref
      return {
        player: X.player.pos.toArray(),
        boat: b?.save(),
        velocity: b?.physics.body.linvel(),
        yawRate: b?.physics.body.angvel().y,
        suspended: b?.suspended,
        bodyEnabled: b?.physics.body.isEnabled(),
        forward: b?.local(0, 0, 1).sub(b.current).toArray(),
        up: b ? 1 - 2 * (b.currentQ.x ** 2 + b.currentQ.z ** 2) : null,
        wet: b?.physics.wet,
        motor: b?.physics.signals,
        engineSound: window.__vehicleAudioQA
          ? {
              active: !!window.__vehicleAudioQA.engineVoice,
              profile: window.__vehicleAudioQA.engineVoice?.profile,
              frequency: window.__vehicleAudioQA.engineVoice?.primary.frequency.value ?? 0,
            }
          : null,
        prompt: G().interactPrompt,
        hud: G().hudMsg,
        air: X.player.air,
        lastRenderPass: { calls: X.renderer.info.render.calls, triangles: X.renderer.info.render.triangles, ...X.renderer.info.memory },
        chunks: X.world.chunks.size,
        owners: X.phys.owners.size,
      }
    })
  const shot = async (name) => {
    await page.evaluate(() => {
      const { engine } = window.__archon
      engine.hudT = 0
      engine.interactT = 0
      engine.render(1 / 60, 1, false)
    })
    if (process.env.SOUND_QA && name === 'outbound') {
      // Manual physics can advance seconds within one JS task; WebAudio's
      // smoothed AudioParam still needs real audio time to reach the new pitch.
      await page.waitForFunction(() => window.__vehicleAudioQA.engineVoice?.primary.frequency.value > 80, { timeout: 5000 })
    }
    const s = await state()
    report.states.push({ name, ...s })
    await page.screenshot({ path: join(out, name + '.png') })
    console.log(name, JSON.stringify(s))
    return s
  }
  const walk = async (x, z) => {
    await page.keyboard.down('KeyW')
    await page.evaluate(
      ({ x, z }) => {
        const { X, engine } = window.__archon
        for (let n = 0; n < 1800; n++) {
          const dx = x - X.player.pos.x,
            dz = z - X.player.pos.z
          if (Math.hypot(dx, dz) < 0.2) return
          X.player.yaw = Math.atan2(-dx, -dz)
          engine.fixedStep(1 / 60)
        }
        throw Error('Walking route blocked')
      },
      { x, z },
    )
    await page.keyboard.up('KeyW')
  }
  await shot('shore-overview')
  await walk(h.x + 3.7, h.z)
  await page.evaluate(() => {
    const { X, engine } = window.__archon,
      it = X.interactables.find((i) => i.id === 'coast:0:notice'),
      p = it.pos(),
      d = p.clone().sub(X.player.pos)
    X.player.yaw = Math.atan2(-d.x, -d.z)
    X.player.pitch = Math.atan2(d.y - 0.7, Math.hypot(d.x, d.z))
    engine.interactT = 0
    engine.render(1, 1, false)
  })
  let s = await shot('landing-notice')
  assert.ok(s.prompt?.includes('Прочесть'))
  await page.keyboard.press('KeyE')
  assert.ok(await page.evaluate(() => window.__archon.G().flags['coast:directions']))
  await walk(h.x + 13.2, h.z)
  await page.evaluate(() => {
    const { X, engine } = window.__archon,
      it = X.interactables.find((i) => i.id === 'boat:coastal-work'),
      p = it.pos(),
      d = p.clone().sub(X.player.pos)
    X.player.yaw = Math.atan2(-d.x, -d.z)
    X.player.pitch = Math.atan2(d.y - 0.7, Math.hypot(d.x, d.z))
    engine.interactT = 0
    engine.render(1, 1, false)
  })
  s = await shot('boarding-approach')
  assert.ok(s.prompt?.includes('Сесть в рабочий катер'))
  await page.keyboard.press('KeyE')
  s = await shot('boarded-moored')
  assert.ok(s.boat.occupied && s.boat.moored)
  if (process.env.EGRESS_QA) {
    const { blockedEgressFixture } = await import('./vehicle-egress-fixture.mjs')
    report.egress = await blockedEgressFixture(page, shot, 'boat', h)
  }
  const cameraKey = await page.evaluate(() => window.__archon.G().settings.bindings.vehicleCamera)
  await page.keyboard.press(cameraKey)
  s = await shot('cockpit')
  assert.equal(s.boat.cameraMode, 'cockpit')
  await page.keyboard.press(cameraKey)
  await page.keyboard.press('Space')
  assert.equal((await state()).boat.moored, false)
  await page.keyboard.press('KeyE')
  assert.equal((await state()).boat.occupied, true, 'No unsafe exit at sea')
  await page.keyboard.down('KeyW')
  await page.evaluate(() => {
    for (let i = 0; i < 480; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyW')
  s = await shot('outbound')
  assert.ok(s.boat.pos[0] > a.x + 24, 'Actual propeller-driven trip out from the landing')
  const moving = await state()
  assert.ok(Math.hypot(moving.velocity.x, moving.velocity.z) > 3)
  assert.ok(await page.evaluate(() => window.__archon.engine.saveGame('slot2')))
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot2')))
  await capturePointerForQA(page)
  s = await shot('loaded-under-way')
  assert.ok(s.boat.occupied && !s.boat.moored)
  assert.ok(
    Math.hypot(s.velocity.x - moving.velocity.x, s.velocity.y - moving.velocity.y, s.velocity.z - moving.velocity.z) < 1e-5,
    'under-way load preserves linear momentum',
  )
  assert.ok(Math.abs(s.yawRate - moving.yawRate) < 1e-5, 'under-way load preserves angular momentum')
  if (process.env.SOUND_QA) {
    // Load has no contact history until its first real physics tick. Keep the
    // exact momentum assertion above before advancing the simulation.
    await page.evaluate(() => window.__archon.engine.fixedStep(1 / 60))
    await shot('audio-loaded-under-way')
  }
  // Inject a missing-collider event while under way. No body pose or velocity writes.
  await page.evaluate(() => {
    const { X, engine } = window.__archon
    X.world.clearAll()
    engine.fixedStep(1 / 60)
  })
  s = await shot('waiting-for-collision')
  assert.ok(s.suspended && !s.bodyEnabled && s.hud.includes('ГОТОВИТСЯ БЕРЕГ'))
  const heldPose = s.boat.pos
  await page.evaluate(() => {
    for (let i = 0; i < 60; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  s = await state()
  assert.ok(Math.hypot(...s.boat.pos.map((v, i) => v - heldPose[i])) < 1e-6, 'missing colliders do not make the hull fall')
  await page.evaluate(() => {
    const { X, engine } = window.__archon
    for (let i = 0; i < 60; i++) {
      X.world.update(X.player.pos.x, X.player.pos.z, 1)
      engine.fixedStep(1 / 60)
    }
  })
  s = await shot('collision-ready-resumed')
  assert.ok(!s.suspended && s.bodyEnabled && Math.hypot(s.velocity.x, s.velocity.z) > 0.5)
  let left = false,
    right = false,
    forward = false,
    reverse = false
  async function key(code, want, old) {
    if (want !== old) await page.keyboard[want ? 'down' : 'up'](code)
    return want
  }
  async function navigate(path, backwards = false) {
    let target = 0
    for (let n = 0; n < 2200; n++) {
      const s = await state(),
        p = s.boat.pos,
        v = s.velocity,
        dx = path[target][0] - p[0],
        dz = path[target][1] - p[2],
        d = Math.hypot(dx, dz)
      const speed = v.x * s.forward[0] + v.z * s.forward[2]
      const tolerance = target === path.length - 1 ? (backwards ? 0.45 : 3) : 4
      if (d < tolerance && (!backwards || Math.hypot(v.x, v.z) < 0.35)) {
        target++
        if (target === path.length) break
        continue
      }
      const desired = Math.atan2(dx, dz) + (backwards ? Math.PI : 0),
        yaw = Math.atan2(s.forward[0], s.forward[2]),
        error = Math.atan2(Math.sin(desired - yaw), Math.cos(desired - yaw))
      const desiredSpeed = (backwards ? -1 : 1) * Math.min(backwards ? 1.1 : 2.3, d * (backwards ? 0.45 : 0.7))
      let throttle = speed < desiredSpeed - 0.15 ? 1 : speed > desiredSpeed + 0.15 ? -1 : 0
      // Reduce forward thrust while turning tightly; no direct body angle/velocity changes.
      if (!backwards && Math.abs(error) > 0.8 && speed > 1.1) throttle = 0
      const turn = error * 1.5 - s.yawRate * 3
      left = await key('KeyA', backwards ? turn < -0.06 : turn > 0.06, left)
      right = await key('KeyD', backwards ? turn > 0.06 : turn < -0.06, right)
      forward = await key('KeyW', throttle > 0, forward)
      reverse = await key('KeyS', throttle < 0, reverse)
      await page.evaluate(() => {
        for (let i = 0; i < 6; i++) window.__archon.engine.fixedStep(1 / 60)
        const { X } = window.__archon
        X.world.update(X.player.pos.x, X.player.pos.z, 1)
      })
      report.trace.push({ p, up: s.up, speed, backwards, target })
      assert.ok(s.up > 0.8 && p[1] > -24.2 && p[1] < -23, 'Unstable hull or loss of buoyancy')
      if (n % 130 === 0) await shot(`route-${backwards ? 'reverse' : 'forward'}-${n}`)
    }
    for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) await page.keyboard.up(code)
    left = right = forward = reverse = false
    assert.equal(target, path.length, `Could not complete ${backwards ? 'reverse berth approach' : 'sea route'}`)
  }
  await navigate([
    [h.x + 55, 28],
    [h.x + 27, 32],
    [h.x + 27, 2.25],
    [h.x + 40, 2.25],
  ])
  await shot('return-aligned')
  await navigate([[a.x, a.z]], true)
  await shot('returned-before-mooring')
  await page.keyboard.press('Space')
  s = await shot('moored-return')
  assert.ok(s.boat.moored)
  await page.evaluate(() => {
    for (let i = 0; i < 180; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  const saved = await state()
  assert.ok(await page.evaluate(() => window.__archon.engine.saveGame('slot3')))
  await page.evaluate(() => window.__archon.engine.newGame(window.__archon.G().character))
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot3')))
  await capturePointerForQA(page)
  s = await shot('loaded-aboard')
  assert.ok(s.boat.occupied && s.boat.moored)
  if (process.env.EGRESS_QA) {
    const { blockedEgressFixture } = await import('./vehicle-egress-fixture.mjs')
    report.egress = await blockedEgressFixture(page, shot, 'boat', h)
  }
  assert.ok(Math.hypot(...s.boat.pos.map((v, i) => v - saved.boat.pos[i])) < 0.01)
  await page.evaluate(() => {
    for (let i = 0; i < 90; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.press('KeyE')
  s = await shot('safe-deck-exit')
  assert.equal(s.boat.occupied, false)
  assert.ok(Math.abs(s.player[1] - h.y - 0.95) < 0.2)
  await walk(h.x - 10, h.z)
  await shot('back-on-shore')
  // Continue the same player journey to the second real landing; no repositioning.
  await walk(h.x + 13.2, h.z)
  await page.evaluate(() => {
    const { X, engine } = window.__archon,
      it = X.interactables.find((i) => i.id === 'boat:coastal-work'),
      d = it.pos().sub(X.player.pos)
    X.player.yaw = Math.atan2(-d.x, -d.z)
    X.player.pitch = Math.atan2(d.y - 0.7, Math.hypot(d.x, d.z))
    engine.interactT = 0
    engine.render(1, 1, false)
  })
  await page.keyboard.press('KeyE')
  assert.ok((await state()).boat.occupied)
  await page.keyboard.press('Space')
  const south = HARBORS[1],
    sa = berth(south)
  await navigate([
    [h.x + 65, 30],
    [h.x + 95, 120],
    [south.x + 50, 210],
    [south.x + 45, 220],
    [south.x + 45, sa.z],
    [south.x + 65, sa.z],
  ])
  await navigate([[sa.x, sa.z]], true)
  await page.keyboard.press('Space')
  s = await shot('southern-landing-moored')
  assert.ok(s.boat.moored && s.boat.port === 1)
  await page.evaluate(() => {
    for (let i = 0; i < 180; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.press('KeyE')
  assert.equal((await state()).boat.occupied, false)
  await walk(south.x - 10, south.z)
  await shot('southern-shore-arrival')
  await page.keyboard.press('KeyM')
  await page.screenshot({ path: join(out, 'learned-harbor-map.png') })
  await page.keyboard.press('Escape')
  await capturePointerForQA(page)
  // On-foot streaming hole: preserve the player's pose/fall history too.
  const footBefore = await state()
  await page.evaluate(() => {
    const { X, engine } = window.__archon
    X.world.clearAll()
    engine.fixedStep(1 / 60)
  })
  s = await shot('waiting-for-terrain-on-foot')
  assert.ok(s.hud.includes('ГОТОВИТСЯ МЕСТНОСТЬ'))
  await page.evaluate(() => {
    for (let i = 0; i < 30; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  s = await state()
  assert.ok(Math.hypot(...s.player.map((v, i) => v - footBefore.player[i])) < 1e-5)
  await page.evaluate(() => {
    const { X, engine } = window.__archon
    for (let i = 0; i < 80; i++) {
      X.world.update(X.player.pos.x, X.player.pos.z, 1)
      engine.fixedStep(1 / 60)
    }
  })
  s = await shot('terrain-ready-on-foot')
  assert.ok(!s.hud?.includes('ГОТОВИТСЯ МЕСТНОСТЬ'))
  await page.evaluate(() => {
    const { X, G, engine } = window.__archon
    G().set({ time: 22 })
    X.player.yaw = -Math.PI / 2
    X.player.pitch = -0.08
    engine.render(1, 1, false)
  })
  await shot('shore-night')
  if (process.env.SOUND_QA) {
    const stateNamed = (name) => report.states.find((s) => s.name === name)
    assert.ok(stateNamed('boarded-moored').engineSound.active)
    assert.equal(stateNamed('boarded-moored').engineSound.profile, 'outboard')
    assert.ok(stateNamed('outbound').engineSound.frequency > stateNamed('boarded-moored').engineSound.frequency + 10)
    assert.ok(stateNamed('audio-loaded-under-way').engineSound.active)
    report.audioLifecycle = await page.evaluate(async () => {
      const { engine, G } = window.__archon,
        a = window.__vehicleAudioQA
      const render = () => engine.render(1 / 60, 1, false)
      const ensure = (v, m) => {
        if (!v) throw new Error(m)
      }
      render()
      await new Promise((r) => setTimeout(r, 250))
      render()
      ensure(!a.engineVoice, 'on-foot exit releases outboard voice')
      for (let i = 0; i < 4; i++) {
        ensure(await engine.loadGame('slot3'), 'occupied boat load')
        ensure(!a.engineVoice, 'load releases old voice before render')
        for (let j = 0; j < 2; j++) engine.fixedStep(1 / 60)
        render()
        ensure(a.engineVoice?.profile === 'outboard', 'loaded boat restarts outboard, never buggy timbre')
        G().set({ paused: true })
        render()
        await new Promise((r) => setTimeout(r, 250))
        render()
        ensure(!a.engineVoice, 'pause releases outboard')
        G().set({ paused: false })
        render()
        ensure(a.engineVoice?.profile === 'outboard', 'resume')
      }
      engine.newGame(G().character)
      ensure(!a.engineVoice, 'new game resets outboard voice')
      return { onFootSilent: true, occupiedLoads: 4, pauseResume: true, newGame: true }
    })
  }
  assert.deepEqual(report.errors, [])
} catch (e) {
  report.failure = String(e)
  throw e
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
  await browser.close()
}
console.log(
  'BOAT QA OK: shore walk / board / mooring / propulsion / continuous round trip / reverse docking / save-load / safe exit / return to shore',
)
