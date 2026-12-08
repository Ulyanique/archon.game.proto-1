// Chromium: дорожные узлы — непрерывный проезд от парковки и отдельные контрольные ракурсы.
// node tools/junction-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/junctions')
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
        rotation: b.currentQ.toArray(),
        occupied: b.occupied,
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
      const dx = -0.8 - p.pos.x,
        dz = 66.5 - p.pos.z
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
  await page.evaluate(() => window.__archon.G().set({ time: 12 }))
  await page.keyboard.down('KeyW')
  for (let i = 0; i < 7; i++) {
    await page.evaluate(() => {
      for (let n = 0; n < 50; n++) window.__archon.engine.fixedStep(1 / 60)
    })
    s = await shot(`cross-drive-${i}`)
    assert.ok(s.pos[1] > -1 && Math.abs(s.pos[0]) < 2, 'Узел не должен подбрасывать/уводить багги')
  }
  await page.keyboard.up('KeyW')
  assert.ok(s.pos[2] > 135, 'Непрерывный проезд от парковки через крестовину')
  await page.keyboard.down('Space')
  await page.evaluate(() => {
    for (let n = 0; n < 150; n++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('Space')
  // Separate fixture: place ONCE on the western approach, then drive by real key input.
  // Not presented as a continuous trip from spawn to the eastern junction.
  await page.evaluate(() => {
    const { X, engine } = window.__archon,
      b = [...X.phys.owners.values()].find((o) => o.kind === 'vehicle')?.ref
    X.world.warm(80, 112, 1)
    b.physics.body.setTranslation({ x: 80, y: 0, z: 112 }, true)
    b.physics.body.setRotation({ x: 0, y: Math.sin(Math.PI / 4), z: 0, w: Math.cos(Math.PI / 4) }, true)
    b.physics.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    b.physics.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    b.current.copy(b.physics.body.translation())
    b.prev.copy(b.current)
    b.currentQ.copy(b.physics.body.rotation())
    b.prevQ.copy(b.currentQ)
    b.heading = Math.PI / 2
    for (let n = 0; n < 120; n++) engine.fixedStep(1 / 60)
  })
  await shot('fork-approach')
  let left = false,
    right = false,
    gas = false,
    brake = false
  async function input(key, wanted, was) {
    if (wanted !== was) await page.keyboard[wanted ? 'down' : 'up'](key)
    return wanted
  }
  const path = [
      [101, 112],
      [109, 109],
      [120, 101],
      [136, 88],
    ],
    trace = []
  let target = 0
  for (let batch = 0; batch < 250; batch++) {
    const t = await state(),
      pos = t.pos,
      v = t.velocity
    if (Math.hypot(path[target][0] - pos[0], path[target][1] - pos[2]) < 4) {
      target++
      if (target === path.length) break
    }
    const desired = Math.atan2(path[target][0] - pos[0], path[target][1] - pos[2]),
      actual = Math.atan2(t.forward[0], t.forward[2])
    const error = Math.atan2(Math.sin(desired - actual), Math.cos(desired - actual)),
      speed = Math.hypot(v.x, v.z)
    left = await input('KeyA', error > 0.055, left)
    right = await input('KeyD', error < -0.055, right)
    gas = await input('KeyW', speed < 4.5, gas)
    brake = await input('Space', speed > 5.5, brake)
    await page.evaluate(() => {
      for (let n = 0; n < 6; n++) window.__archon.engine.fixedStep(1 / 60)
    })
    trace.push({ pos, speed, contacts: t.contacts })
    assert.ok(pos[1] > -2 && pos[1] < 1, 'Провал/подброс на восточной развилке')
    if (batch % 35 === 0) await shot(`fork-turn-${batch}`)
  }
  for (const key of ['KeyW', 'KeyA', 'KeyD', 'Space']) await page.keyboard.up(key)
  report.forkTrace = trace
  assert.equal(target, path.length, 'Багги должен непрерывно пройти поворот запад → архив')
  await shot('fork-complete')
  // Static inspection scenes; explicitly not route evidence. Human-height and high oblique,
  // noon and night use the same actual game geometry/materials/terrain/colliders.
  for (const scene of [
    { name: 'cross-overview', x: 14, z: 128, y: 10, yaw: 0.72, pitch: -0.52, time: 12 },
    { name: 'fork-overview', x: 128, z: 130, y: 11, yaw: 0.64, pitch: -0.65, time: 12 },
    { name: 'fork-human', x: 99, z: 115, y: 0, yaw: -1.35, pitch: -0.12, time: 12 },
    { name: 'fork-night', x: 99, z: 115, y: 0, yaw: -1.35, pitch: -0.12, time: 22 },
  ]) {
    await page.evaluate((scene) => {
      const { X, engine, G } = window.__archon
      engine.reset({ x: scene.x, y: scene.y, z: scene.z, yaw: scene.yaw, pitch: scene.pitch }, {})
      G().set({ time: scene.time, intro: false, paused: false, locked: true, hudMsg: null })
      for (let i = 0; i < 80; i++) X.world.update(scene.x, scene.z, 1)
      if (scene.y > 2) {
        X.player.pos.y = scene.y
        X.player.prev.copy(X.player.pos)
      }
      engine.hudT = 0
      engine.render(1, 1, false)
    }, scene)
    report.states.push({ name: scene.name, fixture: true, ...scene })
    await page.screenshot({ path: join(out, scene.name + '.png') })
  }
  assert.deepEqual(report.errors, [])
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
  await browser.close()
}
console.log('JUNCTION QA OK')
