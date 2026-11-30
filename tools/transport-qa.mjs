// Chromium: первый транспорт — настоящее управление, физика, посадка и сохранение.
// node tools/transport-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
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
  // Real key input, contact-driven forward drive. No changes of the car's translation/rotation.
  await page.keyboard.down('KeyW')
  await page.evaluate(() => {
    const { engine } = window.__archon
    for (let i = 0; i < 150; i++) engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyW')
  s = await shot('driving')
  assert.ok(s.pos[2] > 80 && s.velocity.z > 7)
  await page.keyboard.press('KeyE')
  assert.equal((await state()).occupied, true, 'Нельзя выходить на ходу')
  await page.keyboard.down('Space')
  await page.evaluate(() => {
    for (let i = 0; i < 150; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('Space')
  s = await shot('stopped')
  assert.ok(Math.hypot(s.velocity.x, s.velocity.y, s.velocity.z) < 0.5)
  const stop = s.pos[2]
  await page.keyboard.down('KeyS')
  await page.evaluate(() => {
    for (let i = 0; i < 75; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await page.keyboard.up('KeyS')
  s = await shot('reverse')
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
  const exit = s.player
  assert.ok(Math.hypot(exit[0] - s.pos[0], exit[2] - s.pos[2]) > 1, 'Игрок выходит сбоку, не внутрь кузова')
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
