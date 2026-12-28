// Chromium: след пены у подлодки. На поверхности на ходу — след; на месте и под водой — пены нет.
// node tools/submarine-foam-qa.mjs [outDir]; SHOT_URL — адрес игры (по умолчанию dev-сервер 5173 с ?submarine=1).
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/submarine-foam')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const { subBerth } = await import('../src/engine/vehicles/submarine/config.ts')
const { HARBORS } = await import('../src/engine/harbor/layout.ts')
const sb = subBerth()
const h = HARBORS[0]

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--renderer-process-limit=1'],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})
const errors = []
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:5173/?submarine=1', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  const { capturePointerForQA } = await import('./browser-session.mjs')
  await capturePointerForQA(page)
  // Как в submarine-qa: игрок у причала, чанки подгружаются шагами X.world.update; подлодка появляется на стоянке.
  await page.evaluate(({ x, y, z }) => {
    const { engine, G } = window.__archon
    engine.reset({ x, y, z, yaw: Math.PI / 2, pitch: 0 }, {})
    G().set({ intro: false, locked: true, paused: false, time: 12 })
  }, { x: h.x + 14, y: h.y + 1.5, z: h.z })
  let ready = false
  for (let k = 0; k < 900 && !ready; k++) {
    ready = await page.evaluate(() => {
      const { X, engine } = window.__archon
      engine.fixedStep(1 / 60)
      X.world.update(X.player.pos.x, X.player.pos.z, 1)
      return [...X.phys.owners.values()].some((o) => o.part === 'submarine') && X.interactables.some((i) => i.id === 'submarine:harbor')
    })
    if (!ready && k % 20 === 19) await new Promise((r) => setTimeout(r, 100))
  }
  assert.ok(ready, 'подлодка появилась на стоянке')
  // Подойти к борту подлодки и дать чанкам догрузиться рядом.
  await page.evaluate(({ x, y, z }) => {
    const { engine, G } = window.__archon
    engine.reset({ x, y, z, yaw: Math.PI / 2, pitch: 0 }, {})
    G().set({ intro: false, locked: true, paused: false, time: 12 })
  }, { x: sb.x - 2.5, y: sb.y + 1, z: sb.z })
  for (let k = 0; k < 300; k++) {
    await page.evaluate(() => {
      const { engine, X } = window.__archon
      for (let i = 0; i < 10; i++) { engine.fixedStep(1 / 60); X.world.update(X.player.pos.x, X.player.pos.z, 1) }
    })
    if (k % 10 === 9) await new Promise((r) => setTimeout(r, 100))
  }
  // Сесть в подлодку: интерактив у люка, как в submarine-qa.
  await page.evaluate(() => {
    const { X, engine } = window.__archon
    const it = X.interactables.find((i) => i.id === 'submarine:harbor')
    const p = it.pos(), d = p.clone().sub(X.player.pos)
    X.player.yaw = Math.atan2(-d.x, -d.z)
    X.player.pitch = Math.atan2(d.y - 0.7, Math.hypot(d.x, d.z))
    engine.interactT = 0
    engine.render(1, 1, false)
  })
  await page.keyboard.press('KeyE')
  await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__archon.engine.fixedStep(1 / 60) })
  const inSub = await page.evaluate(async () => {
    const { isSubmarineRide } = await import('/src/engine/vehicles/submarine/runtime.ts')
    return isSubmarineRide()
  })
  assert.ok(inSub, 'игрок в подлодке')

  // Скорость по курсу (нос — локальная +Z), позиция не меняется между кадрами.
  const setSpeed = (v) => page.evaluate(async (v) => {
    const { currentSubmarine } = await import('/src/engine/vehicles/submarine/runtime.ts')
    const s = currentSubmarine()
    if (!s) throw new Error('подлодка не создана')
    const q = s.physics.body.rotation()
    const u = { x: q.x, y: q.y, z: q.z }, w = q.w
    const cross = (a, c) => ({ x: a.y * c.z - a.z * c.y, y: a.z * c.x - a.x * c.z, z: a.x * c.y - a.y * c.x })
    const vz = { x: 0, y: 0, z: 1 }, uv = cross(u, vz), uuv = cross(u, uv)
    const f = { x: 2 * w * uv.x + 2 * uuv.x, z: 1 + 2 * w * uv.z + 2 * uuv.z }
    s.physics.body.setLinvel({ x: f.x * v, y: 0, z: f.z * v }, true)
    window.__archon.engine.render(1, 1, false)
    // Сила пены сразу после кадра: реальный цикл игры гасит скорость линейным демпфированием.
    const m = await import('/src/engine/water/contacts.ts')
    const p = s.physics.body.translation()
    return { y: p.y, lin: s.physics.body.linvel(), w: m.waterContactUniform.value[0].w }
  }, v)
  // Верхний вид: кадр снимаем из canvas в той же задаче, что и рендер. Иначе игровой цикл перезаписывает камеру до скриншота.
  const topView = async (name) => {
    const url = await page.evaluate(async () => {
      const { currentSubmarine } = await import('/src/engine/vehicles/submarine/runtime.ts')
      const { X } = window.__archon
      const p = currentSubmarine().physics.body.translation()
      X.camera.position.set(p.x, p.y + 28, p.z + 0.01)
      X.camera.lookAt(p.x, p.y, p.z)
      X.renderer.render(X.scene, X.camera)
      return X.renderer.domElement.toDataURL('image/png')
    })
    writeFileSync(join(out, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'))
  }
  const still = await setSpeed(0)
  await page.screenshot({ path: join(out, 'still.png') })
  const moving = await setSpeed(3)
  const contacts = moving.w
  await page.screenshot({ path: join(out, 'moving.png') })
  await topView('top-moving')
  console.log('ПОДЛОДКА НА ПОВЕРХНОСТИ:', 'y', still.y.toFixed(2), 'скорость', moving.lin.z.toFixed(2), 'сила пены', contacts.toFixed(3))
  assert.ok(contacts > 0.3, `на поверхности на ходу есть след: ${contacts}`)

  // Под водой: тело переносится ниже уровня и сразу читается след в том же кадре (плавучесть иначе вернёт корпус к поверхности).
  const sub = await page.evaluate(async () => {
    const { currentSubmarine } = await import('/src/engine/vehicles/submarine/runtime.ts')
    const { SEA_LEVEL } = await import('/src/engine/geography/region.ts')
    const { vehicleWaterContacts } = await import('/src/engine/vehicles/index.ts')
    const s = currentSubmarine()
    const p = s.physics.body.translation()
    s.physics.body.setTranslation({ x: p.x, y: SEA_LEVEL - 4, z: p.z }, true)
    // Тот же расчёт, что у движка перед рендером: след подлодки считается по её позиции.
    const c = vehicleWaterContacts().find((e) => Math.abs(e.x - p.x) < 1e-3 && Math.abs(e.z - p.z) < 1e-3)
    return { w: c ? c.strength : 0, y: s.physics.body.translation().y }
  })
  console.log('ПОД ВОДОЙ: сила пены', sub.w, 'y', sub.y)
  assert.equal(sub.w, 0, `под водой пены нет: w=${sub.w}, y=${sub.y}`)
  assert.deepEqual(errors, [], 'ошибок в консоли нет')
  console.log('SUBMARINE FOAM QA OK')
} finally {
  console.log('ОШИБКИ СТРАНИЦЫ:', JSON.stringify(errors.slice(0, 5)).slice(0, 800))
  await browser.close()
}
