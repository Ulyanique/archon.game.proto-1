// Chromium: физические съезды/заезды; настоящие игровые чанки и управление W.
// node tools/road-edge-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/road-edge/browser')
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
const report = { errors: [], states: [], crossings: [] }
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
  const fixtures = [
    { name: 'flat-enter-south', x: 50, z: 112, dx: 1, dz: 0, side: -1, angle: 90, entering: true },
    { name: 'flat-enter-north', x: 50, z: 112, dx: 1, dz: 0, side: 1, angle: 90, entering: true },
    { name: 'flat-exit-south', x: 50, z: 112, dx: 1, dz: 0, side: -1, angle: 45, entering: false },
    { name: 'flat-exit-north', x: 50, z: 112, dx: 1, dz: 0, side: 1, angle: 45, entering: false },
    { name: 'diagonal-enter-left', x: -216, z: 104, dx: -Math.SQRT1_2, dz: -Math.SQRT1_2, side: -1, angle: 90, entering: true },
    { name: 'diagonal-enter-right', x: -216, z: 104, dx: -Math.SQRT1_2, dz: -Math.SQRT1_2, side: 1, angle: 90, entering: true },
    { name: 'junction-exit-left', x: 0, z: 112, dx: Math.SQRT1_2, dz: Math.SQRT1_2, side: -1, angle: 90, entering: false },
    { name: 'junction-exit-right', x: 0, z: 112, dx: Math.SQRT1_2, dz: Math.SQRT1_2, side: 1, angle: 90, entering: false },
  ]
  for (const f of fixtures) {
    // One isolated starting fixture per trajectory, not a claim of travel from spawn.
    // From here to the end of each crossing only ordinary W input and fixedStep act.
    await page.evaluate((f) => {
      const { X, engine, G } = window.__archon,
        b = [...X.phys.owners.values()].find((o) => o.kind === 'vehicle')?.ref
      const nx = -f.dz,
        nz = f.dx,
        offset = f.entering ? f.side * (f.x === 50 ? 26 : 14) : 0,
        dir = f.entering ? -f.side : f.side,
        theta = (f.angle * Math.PI) / 180
      const dx = f.dx * Math.cos(theta) + nx * dir * Math.sin(theta),
        dz = f.dz * Math.cos(theta) + nz * dir * Math.sin(theta)
      const x = f.x + nx * offset,
        z = f.z + nz * offset,
        yaw = Math.atan2(dx, dz)
      X.world.warm(x, z, 1)
      X.phys.step() // Commit newly activated distant chunk colliders to the query broad phase.
      const hit = X.phys.raycast(
        X.player.pos.clone().set(x, 100, z),
        X.player.pos.clone().set(0, -1, 0),
        200,
        b.physics.body,
        (c) => X.phys.owners.get(c.handle)?.kind !== 'player',
      )
      if (!hit) throw Error('No fixture ground')
      b.physics.body.setTranslation({ x, y: hit.point.y + 0.9, z }, true)
      b.physics.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true)
      b.physics.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      b.physics.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      b.current.copy(b.physics.body.translation())
      b.prev.copy(b.current)
      b.currentQ.copy(b.physics.body.rotation())
      b.prevQ.copy(b.currentQ)
      b.heading = yaw
      G().set({ time: 12 })
      for (let n = 0; n < 120; n++) engine.fixedStep(1 / 60)
      window.__edgeRun = { trace: [], air: 0, maxAir: 0, maxTilt: 0, fixture: f }
    }, f)
    await shot(f.name + '-approach')
    await page.keyboard.down('KeyW')
    for (const target of f.entering ? [5, 3.5, 0, -7] : [2, 3.5, 6, 14]) {
      const result = await page.evaluate(
        ({ f, target }) => {
          const { X, engine } = window.__archon,
            b = [...X.phys.owners.values()].find((o) => o.kind === 'vehicle')?.ref,
            run = window.__edgeRun
          const nx = -f.dz,
            nz = f.dx
          for (let n = 0; n < 600; n++) {
            const p = b.current,
              offset = f.side * ((p.x - f.x) * nx + (p.z - f.z) * nz)
            if (f.entering ? offset <= target : offset >= target) return { reached: true, maxTilt: run.maxTilt }
            engine.fixedStep(1 / 60)
            const q = b.currentQ,
              up = 1 - 2 * (q.x * q.x + q.z * q.z),
              tilt = (Math.acos(Math.max(-1, Math.min(1, up))) * 180) / Math.PI
            run.maxTilt = Math.max(run.maxTilt, tilt)
            const contacts = [0, 1, 2, 3].map((i) => b.physics.controller.wheelIsInContact(i))
            run.air = contacts.some(Boolean) ? 0 : run.air + 1
            run.maxAir = Math.max(run.maxAir, run.air)
            run.trace.push({ pos: p.toArray(), up, contacts, speed: Math.hypot(...Object.values(b.physics.body.linvel())) })
            if (tilt > 35) return { reached: false, maxTilt: run.maxTilt, reason: 'rollover/launch' }
          }
          return { reached: false, maxTilt: run.maxTilt, reason: 'blocked' }
        },
        { f, target },
      )
      await shot(`${f.name}-offset-${target}`)
      if (f.name === 'flat-enter-south' && target === 3.5) {
        await page.keyboard.press(cameraKey)
        await shot('flat-enter-cockpit-edge')
        await page.keyboard.press(cameraKey)
      }
      assert.ok(result.reached, `${f.name} at ${target}: ${JSON.stringify(result)}`)
    }
    await page.keyboard.up('KeyW')
    const crossing = await page.evaluate(() => window.__edgeRun)
    report.crossings.push(crossing)
    assert.ok(crossing.maxTilt < 35)
  }
  await page.keyboard.down('Space')
  await page.evaluate(() => {
    for (let i = 0; i < 180; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('Space')
  await page.evaluate(() => window.__archon.G().set({ time: 22 }))
  await shot('road-edge-night')
  assert.deepEqual(report.errors, [])
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
  await browser.close()
}
console.log('ROAD EDGE QA OK: eight continuous keyboard-driven crossings, no body pose/velocity correction during driving')
