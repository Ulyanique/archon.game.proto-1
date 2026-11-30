import { evictCollisionDuringMotionQA } from './buggy-fall-fixture.mjs'
// Chromium: первый транспорт — настоящее управление, физика, посадка и сохранение.
// node tools/transport-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/transport')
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
const report = { errors: [], states: [] }

try {
  const page = await browser.newPage()
  page.on('error', (e) => report.errors.push('PAGE CRASH: ' + e.message))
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
  let soundChunk
  if (process.env.SOUND_QA) {
    soundChunk = readdirSync('dist/assets').find((n) => /^audio-.*\.js$/.test(n))
    assert.ok(soundChunk)
    const { unlockVehicleAudio } = await import('./audio/unlock.mjs')
    await unlockVehicleAudio(page, soundChunk)
  }
  const { capturePointerForQA } = await import('./browser-session.mjs')
  await capturePointerForQA(page)
  const state = () =>
    page.evaluate(() => {
      const { engine, X, G } = window.__archon,
        b = [...X.phys.owners.values()].find((o) => o.kind === 'vehicle')?.ref
      return {
        pos: b.current.toArray(),
        player: X.player.pos.toArray(),
        velocity: b.physics.body.linvel(),
        angularVelocity: b.physics.body.angvel(),
        look: [X.player.yaw, X.player.pitch],
        steering: b.physics.steering,
        wheels: [0, 1, 2, 3].map((i) => b.physics.wheelState(i)),
        suspended: b.suspended,
        bodyEnabled: b.physics.body.isEnabled(),
        rotation: b.currentQ.toArray(),
        occupied: b.occupied,
        engineSound: window.__vehicleAudioQA
          ? {
              active: !!window.__vehicleAudioQA.engineVoice,
              frequency: window.__vehicleAudioQA.engineVoice?.primary.frequency.value ?? 0,
              gain: window.__vehicleAudioQA.engineVoice?.gain.gain.value ?? 0,
              context: window.__vehicleAudioQA.ctx.state,
            }
          : null,
        lights: {
          emitters: b.model.lighting.beams.map((beam) => ({
            origin: beam.getWorldPosition(X.player.pos.clone()).toArray(),
            target: beam.target.getWorldPosition(X.player.pos.clone()).toArray(),
            intensity: beam.intensity,
            cookie: !!beam.map,
          })),
          selected: b.headlights,
          on: b.model.lighting.beam.visible,
          intensity: b.model.lighting.beam.intensity,
          front: b.model.lighting.front.emissiveIntensity,
          rear: b.model.lighting.rear.emissiveIntensity,
          reverse: b.model.lighting.reverse.emissiveIntensity,
          origin: b.model.lighting.beam.getWorldPosition(X.player.pos.clone()).toArray(),
          target: b.model.lighting.beam.target.getWorldPosition(X.player.pos.clone()).toArray(),
        },
        cameraMode: b.cameraMode,
        camera: X.camera.position.toArray(),
        forward: b.local(0, 0, 1).sub(b.current).toArray(),
        contacts: [0, 1, 2, 3].map((i) => b.physics.controller.wheelIsInContact(i)),
        suspension: [0, 1, 2, 3].map((i) => b.physics.controller.wheelSuspensionLength(i)),
        prompt: G().interactPrompt,
        hud: G().hudMsg,
        hp: G().hp,
        snapshot: engine.snapshot().vehicle,
      }
    })
  const shot = async (name) => {
    await page.evaluate(() => {
      const { engine } = window.__archon
      engine.hudT = 0
      engine.interactT = 0
      engine.render(1 / 60, 1, false)
    })
    if (process.env.SOUND_QA && name === 'driving') {
      const { waitForEngineEnvelope } = await import('./audio/unlock.mjs')
      await waitForEngineEnvelope(page)
    }
    const s = await state()
    if (s.occupied) {
      const hud = await page.evaluate(() => {
        const panel = document.querySelector('[data-vehicle-hud]'),
          tutorial = document.querySelector('.tut-card')
        if (!panel) return null
        const a = panel.getBoundingClientRect(),
          b = tutorial?.getBoundingClientRect()
        return {
          visible: a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight,
          overlap: b
            ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
              Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
            : 0,
        }
      })
      assert.ok(hud?.visible && hud.overlap === 0, 'Подсказка V должна быть видна, не под карточкой обучения')
    }
    report.states.push({ name, ...s })
    await page.screenshot({ path: join(out, name + '.png') })
    console.log(name, JSON.stringify(s))
    return s
  }
  await shot('spawn')
  // Continuous walk from the original spawn to the driver's side.
  await page.keyboard.down('KeyW')
  await page.evaluate(() => {
    const { engine, X } = window.__archon,
      p = X.player
    for (let i = 0; i < 300; i++) {
      const dx = 3.3 - p.pos.x,
        dz = 67.6 - p.pos.z
      if (Math.hypot(dx, dz) < 0.2) break
      p.yaw = Math.atan2(-dx, -dz)
      engine.fixedStep(1 / 60)
    }
  })
  await page.keyboard.up('KeyW')
  await page.evaluate(() => {
    const { engine, X } = window.__archon,
      p = X.player,
      it = X.interactables.find((i) => i.kind === 'vehicle'),
      target = it.pos()
    p.yaw = Math.atan2(-(target.x - p.pos.x), -(target.z - p.pos.z))
    p.pitch = Math.atan2(target.y - p.pos.y - 0.7, Math.hypot(target.x - p.pos.x, target.z - p.pos.z))
    engine.interactT = 0
    engine.render(1, 1, false)
  })
  let s = await shot('buggy-approach')
  assert.ok(s.prompt?.includes('Сесть в багги'), 'Нет настоящей подсказки посадки')
  await page.keyboard.press('KeyE')
  s = await shot('cockpit')
  assert.equal(s.occupied, true)
  const cameraKey = await page.evaluate(() => window.__archon.G().settings.bindings.vehicleCamera)
  await page.keyboard.press(cameraKey)
  s = await shot('third-person')
  assert.equal(s.cameraMode, 'chase')
  assert.ok(Math.hypot(...s.camera.map((v, i) => v - s.pos[i])) > 3, 'Камера не вышла из кабины')
  await page.keyboard.press(cameraKey)
  s = await shot('cockpit-again')
  assert.equal(s.cameraMode, 'cockpit')
  assert.ok(Math.hypot(...s.camera.map((v, i) => v - s.pos[i])) < 1, 'Не вернулся вид из кабины')
  await page.keyboard.press(cameraKey)
  // Real key input, contact-driven forward drive. No changes of the car's translation/rotation.
  await page.keyboard.down('KeyW')
  await page.evaluate(() => {
    const { engine } = window.__archon
    for (let i = 0; i < 150; i++) engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyW')
  s = await shot('driving')
  assert.ok(s.pos[2] > 80 && s.velocity.z > 7)
  assert.equal(s.lights.rear, 0)
  assert.equal(s.lights.reverse, 0)
  if (process.env.LIGHTS_QA) {
    // Continue the same driven route. Freeze only manual simulation between paired
    // images, so on/off comparisons use an identical chassis/camera pose.
    await page.evaluate(() => window.__archon.G().set({ time: 23 }))
    await page.keyboard.press(cameraKey)
    const off = await shot('night-headlights-off')
    assert.equal(off.cameraMode, 'cockpit')
    assert.ok(!off.lights.on)
    const lightKey = await page.evaluate(() => window.__archon.G().settings.bindings.flash)
    await page.keyboard.press(lightKey)
    const on = await shot('night-headlights-on')
    assert.ok(on.lights.selected && on.lights.on && on.lights.intensity > 0)
    const mean = (name) => {
      const p = PNG.sync.read(readFileSync(join(out, name + '.png')))
      let sum = 0,
        count = 0
      // Ahead of the seat; excludes sky, HUD and most of the car body.
      for (let y = 360; y < 520; y++)
        for (let x = 300; x < 724; x++) {
          const i = (y * p.width + x) * 4
          sum += 0.2126 * p.data[i] + 0.7152 * p.data[i + 1] + 0.0722 * p.data[i + 2]
          count++
        }
      return sum / count
    }
    const dark = mean('night-headlights-off'),
      lit = mean('night-headlights-on')
    report.nightLuminance = { off: dark, on: lit }
    assert.ok(lit > dark * 1.2 && lit - dark > 3, 'headlamps must actually light the road, not only emissive lenses')
    await page.evaluate(() => {
      window.__archon.X.player.yaw += 0.5
    })
    const look = await shot('night-independent-look')
    assert.deepEqual(look.lights.origin, on.lights.origin)
    assert.deepEqual(look.lights.target, on.lights.target)
    await page.evaluate(() => {
      window.__archon.X.player.yaw -= 0.5
    })
    await page.keyboard.press(cameraKey)
    await shot('night-chase')
  }

  await page.keyboard.press('KeyE')
  assert.equal((await state()).occupied, true, 'Нельзя выходить на ходу')
  await page.keyboard.down('Space')
  await page.evaluate(() => {
    for (let i = 0; i < 150; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('Space')
  s = await shot('stopped')
  assert.equal(s.lights.rear, 3, 'physical service brake lights rear lamps')
  assert.equal(s.lights.reverse, 0)
  assert.ok(Math.hypot(s.velocity.x, s.velocity.y, s.velocity.z) < 0.5)
  if (process.env.EGRESS_QA) {
    const { blockedEgressFixture } = await import('./vehicle-egress-fixture.mjs')
    report.egress = await blockedEgressFixture(page, shot, 'buggy')
  }
  const stop = s.pos[2]
  await page.keyboard.down('KeyS')
  await page.evaluate(() => {
    for (let i = 0; i < 75; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyS')
  s = await shot('reverse')
  assert.equal(s.lights.reverse, 2, 'reverse command lights the white rear signal')
  assert.ok(s.lights.rear < 3)
  assert.ok(s.pos[2] < stop - 1)
  await page.keyboard.down('Space')
  await page.evaluate(() => {
    for (let i = 0; i < 150; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('Space')
  const beforeTurn = await state()
  await page.keyboard.down('KeyW')
  await page.keyboard.down('KeyA')
  await page.evaluate(() => {
    for (let i = 0; i < 75; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyA')
  await page.keyboard.up('KeyW')
  s = await shot('steering')
  const lateral = (a, b) => (a.pos[0] - b.pos[0]) * -b.forward[2] + (a.pos[2] - b.pos[2]) * b.forward[0]
  assert.ok(lateral(s, beforeTurn) < -0.3, 'A должен поворачивать ВЛЕВО от водителя, не к мировому −X')
  assert.equal(s.cameraMode, 'chase', 'переключение камеры работает и при движении')
  await page.keyboard.down('Space')
  await page.evaluate(() => {
    for (let i = 0; i < 150; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('Space')
  const beforeRight = await state()
  await page.keyboard.down('KeyW')
  await page.keyboard.down('KeyD')
  await page.evaluate(() => {
    for (let i = 0; i < 75; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyD')
  await page.keyboard.up('KeyW')
  s = await shot('steering-right')
  assert.ok(lateral(s, beforeRight) > 0.3, 'D должен поворачивать ВПРАВО от водителя')
  // Underway load through the real slot API, with a deliberately independent look.
  await page.evaluate(() => {
    window.__archon.X.player.yaw += 0.31
    window.__archon.X.player.pitch = 0.12
  })
  const underway = await shot('underway-before-load')
  assert.ok(Math.hypot(...Object.values(underway.velocity)) > 3)
  assert.ok(Math.abs(underway.steering) > 0.001)
  assert.ok(await page.evaluate(() => window.__archon.engine.saveGame('slot2')))
  await page.evaluate(() => window.__archon.engine.newGame(window.__archon.G().character))
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot2')))
  await capturePointerForQA(page)
  s = await shot('underway-after-load')
  assert.ok(s.occupied && s.bodyEnabled && !s.suspended)
  assert.equal(s.lights.selected, underway.lights.selected)
  assert.equal(s.lights.on, underway.lights.on)
  for (const key of ['pos', 'rotation', 'look']) assert.ok(Math.hypot(...s[key].map((v, i) => v - underway[key][i])) < 1e-5, key)
  for (const key of ['velocity', 'angularVelocity'])
    assert.ok(Math.hypot(...Object.keys(s[key]).map((k) => s[key][k] - underway[key][k])) < 1e-5, key)
  assert.ok(Math.abs(s.steering - underway.steering) < 1e-6)
  for (let i = 0; i < 4; i++) for (const k of ['length', 'rotation']) assert.ok(Math.abs(s.wheels[i][k] - underway.wheels[i][k]) < 1e-6)

  await page.keyboard.down('Space')
  await page.evaluate(() => {
    for (let i = 0; i < 150; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('Space')
  const moved = (await state()).pos
  assert.ok(await page.evaluate(() => window.__archon.engine.saveGame('slot3')))
  await page.evaluate(() => window.__archon.engine.newGame(window.__archon.G().character))
  assert.ok(Math.abs((await state()).pos[2] - 68) < 1, 'Новая игра сбрасывает транспорт')
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot3')))
  await capturePointerForQA(page)
  s = await shot('restored')
  assert.equal(s.occupied, true)
  assert.equal(s.cameraMode, 'chase', 'Сохранение должно восстанавливать выбранную камеру')
  assert.ok(Math.hypot(...s.pos.map((v, i) => v - moved[i])) < 0.01, 'Сохранение восстанавливает позу транспорта')
  await page.evaluate(() => {
    for (let i = 0; i < 90; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.press('KeyE')
  s = await shot('safe-exit')
  assert.equal(s.occupied, false)
  if (process.env.LIGHTS_QA) {
    await page.evaluate(() => {
      const { engine } = window.__archon
      engine.fixedStep(1 / 60)
    })
    s = await shot('night-parked-after-exit')
    assert.ok(s.lights.on)
    assert.ok(s.lights.rear < 3 && s.lights.reverse === 0)
  }
  const exit = s.player
  assert.ok(Math.hypot(exit[0] - s.pos[0], exit[2] - s.pos[2]) > 1, 'Игрок выходит сбоку, не внутрь кузова')
  // Explicit fault-injection fixture AFTER the continuous route: no claim that
  // clearing all live world chunks is a natural traversal or visually seamless.
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot2')))
  await capturePointerForQA(page)
  const held = await state()
  report.collisionContinuity = await evictCollisionDuringMotionQA(page)
  s = await shot('fault-collision-continuity')
  assert.deepEqual(report.collisionContinuity.violations, [])
  assert.ok(report.collisionContinuity.chunks > 0 && report.collisionContinuity.chunks <= 4)
  assert.ok(s.occupied && !s.suspended && s.bodyEnabled)
  assert.ok(Math.hypot(...s.pos.map((v, i) => v - held.pos[i])) > 1, 'active motion continues after collision data eviction')
  assert.ok(Math.abs(s.pos[1] - held.pos[1]) < 1.5 && s.velocity.y > -3, 'no fall through missing terrain')
  await page.keyboard.press('KeyE')
  assert.ok((await state()).occupied, 'Collision recovery must not bypass the ordinary moving-exit gate')
  await page.evaluate(() => {
    const { engine, X } = window.__archon
    X.world.update = window.__restoreWorldUpdate
    delete window.__restoreWorldUpdate
    for (let i = 0; i < 100; i++) {
      // The normal game pumps world.update from render(), not fixedStep().
      X.world.update(X.player.pos.x, X.player.pos.z, 1)
      engine.fixedStep(1 / 60)
    }
  })
  s = await shot('fault-prefetch-restored')
  assert.ok(s.occupied && !s.suspended && s.bodyEnabled)
  assert.ok(Math.hypot(...s.pos.map((v, i) => v - held.pos[i])) > 1)
  if (process.env.LIGHTS_QA) {
    report.lightCleanup = []
    for (let i = 0; i < 4; i++) {
      assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot3')))
      await capturePointerForQA(page)
      report.lightCleanup.push(
        await page.evaluate(() => {
          const { engine, X } = window.__archon
          for (let j = 0; j < 3; j++) engine.render(1 / 60, 1, false)
          const tracked = (window.__trackedLightQA ??= new Map()),
            alive = new Set()
          X.scene.traverse((o) => {
            if (!o.geometry) return
            const g = o.geometry
            alive.add(g.uuid)
            if (!tracked.has(g.uuid)) {
              const path = []
              for (let p = o; p; p = p.parent) path.push(p.name || p.type)
              tracked.set(g.uuid, { g, path: path.join('/') })
              g.addEventListener('dispose', () => tracked.delete(g.uuid))
            }
          })
          return {
            ...X.renderer.info.memory,
            stale: [...tracked]
              .filter(([id]) => !alive.has(id))
              .map(([id, v]) => ({ id, path: v.path, vertices: v.g.attributes.position.count })),
          }
        }),
      )
    }
    assert.deepEqual(
      report.lightCleanup[3],
      report.lightCleanup[2],
      'repeated occupied loads must not grow renderer geometry/texture counts',
    )
  }
  if (process.env.SOUND_QA) {
    const { renderEngineAudioCases, assertEnginePcm } = await import('./audio/engine-cases.mjs')
    const { verifyBuggyAudioLifecycle } = await import('./buggy-sound-fixture.mjs')
    const byName = (name) => report.states.find((s) => s.name === name)
    assert.ok(byName('cockpit').engineSound.active)
    assert.ok(byName('driving').engineSound.frequency > byName('cockpit').engineSound.frequency + 10)
    assert.ok(byName('reverse').engineSound.active)
    report.engineAudioLifecycle = await verifyBuggyAudioLifecycle(page)
    report.engineAudioPcm = await page.evaluate(renderEngineAudioCases, { chunk: soundChunk })
    assertEnginePcm(report.engineAudioPcm)
  }
  // Reopen the already proven parked state solely for the inspection camera.
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot3')))
  // Move only the inspection camera AFTER the continuous gameplay proof.
  const overview = await page.evaluate(() => {
    const { X, engine } = window.__archon
    X.world.warm(0, 112, 2)
    X.camera.position.set(-28, 31, 160)
    X.camera.lookAt(0, 0, 112)
    if (engine.worldPipeline) engine.worldPipeline.render(1 / 60)
    else X.renderer.render(X.scene, X.camera)
    return X.renderer.domElement.toDataURL('image/png').split(',')[1]
  })
  writeFileSync(join(out, 'road-crossroads.png'), Buffer.from(overview, 'base64'))
  await page.close()
  if (process.env.TRANSPORT_LAB_URL) {
    report.engineering = []
    for (const kind of ['bridge', 'tunnel']) {
      const lab = await browser.newPage(),
        url = new URL(process.env.TRANSPORT_LAB_URL)
      url.searchParams.set('kind', kind)
      lab.on('pageerror', (e) => report.errors.push(e.message))
      await lab.goto(url.href, { waitUntil: 'networkidle2', timeout: 120000 })
      await lab.waitForFunction(() => window.__transportLab?.ready, { timeout: 120000 })
      for (const view of kind === 'bridge' ? ['overview', 'under'] : ['overview', 'portal']) {
        await lab.evaluate((view) => window.__transportLab.shot(view), view)
        await lab.screenshot({ path: join(out, kind + '-' + view + '.png') })
      }
      const pass = await lab.evaluate(() => window.__transportLab.run())
      assert.ok(pass.pos.z > 184, kind + ': не пройден инженерный стенд')
      report.engineering.push({ kind, ...pass })
      await lab.close()
    }
  }
  assert.deepEqual(report.errors, [])
  console.log('TRANSPORT QA OK: подход/E, V в обе стороны, тяга/тормоз/реверс, A влево/D вправо, save/load камеры, безопасный выход')
} catch (e) {
  report.failure = String(e)
  throw e
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
