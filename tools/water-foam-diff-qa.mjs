// Сравнение кадров: катер в одной точке, скорость 0 и 4.4 м/с. Различия в пикселях воды — след пены.
// node tools/water-foam-diff-qa.mjs [outDir]. Снимки: still.png, moving.png, diff.png (красным — отличия).
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { PNG } from 'pngjs'

const out = resolve(process.argv[2] ?? 'preview/water-foam-diff')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const { HARBORS, berth } = await import('../src/engine/harbor/layout.ts')
const h = HARBORS[0]
const a = berth(h)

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
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 120000 })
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
  await page.evaluate(({ x, y, z }) => {
    const { engine, G } = window.__archon
    engine.reset({ x, y, z, yaw: -Math.PI / 2, pitch: 0 }, {})
    G().set({ intro: false, locked: true, paused: false, time: 12 })
    for (let i = 0; i < 120; i++) engine.fixedStep(1 / 60)
  }, { x: h.x + 13.2, y: a.y + 2, z: h.z })
  await page.evaluate(() => {
    const { X, engine } = window.__archon
    const it = X.interactables.find((i) => i.id === 'boat:coastal-work')
    const p = it.pos(), d = p.clone().sub(X.player.pos)
    X.player.yaw = Math.atan2(-d.x, -d.z)
    X.player.pitch = Math.atan2(d.y - 0.7, Math.hypot(d.x, d.z))
    engine.interactT = 0
    engine.render(1, 1, false)
  })
  await page.keyboard.press('KeyE')
  await page.evaluate(() => { for (let i = 0; i < 30; i++) window.__archon.engine.fixedStep(1 / 60) })
  await page.keyboard.press('Space') // отчалить
  await page.evaluate(() => { for (let i = 0; i < 30; i++) window.__archon.engine.fixedStep(1 / 60) })
  // Скорость меняем без шага физики: позиция лодки и камера одинаковы в обоих кадрах.
  const setSpeed = (v) => page.evaluate(async (v) => {
    const { currentBoat } = await import('/src/engine/vehicles/boat/runtime.ts')
    const b = currentBoat()
    if (!b) {
      const hud = window.__archon.G().hudMsg
      const { X, engine } = window.__archon
      const it = X.interactables.find((i) => i.id === 'boat:coastal-work')
      const dist = it ? it.pos().distanceTo(X.player.pos) : -1
      throw new Error(`лодка не создана; HUD: ${hud}; cur: ${engine.cur?.id ?? engine.cur}; расстояние до лодки: ${dist.toFixed(2)}; игрок: ${X.player.pos.x.toFixed(1)},${X.player.pos.z.toFixed(1)}`)
    }
    // Курс лодки: нос — локальная +Z (носовой контакт в physics.ts). Скорость идёт вдоль курса.
    const q = b.physics.body.rotation()
    // Поворот (0,0,1) кватернионом q: v + 2w(u×v) + 2u×(u×v).
    const u = { x: q.x, y: q.y, z: q.z }, w = q.w, cross = (a, c) => ({ x: a.y * c.z - a.z * c.y, y: a.z * c.x - a.x * c.z, z: a.x * c.y - a.y * c.x })
    const vz = { x: 0, y: 0, z: 1 }, uv = cross(u, vz), uuv = cross(u, uv)
    const f = { x: 2 * w * uv.x + 2 * uuv.x, z: 1 + 2 * w * uv.z + 2 * uuv.z }
    b.physics.body.setLinvel({ x: f.x * v, y: 0, z: f.z * v }, true)
    window.__archon.engine.render(1, 1, false)
    return { lin: b.physics.body.linvel(), pos: b.physics.body.translation() }
  }, v)
  const still = await setSpeed(0)
  await page.screenshot({ path: join(out, 'still.png') })
  const moving = await setSpeed(4.4)
  await page.screenshot({ path: join(out, 'moving.png') })
  // Вид сверху: отрисовка той же сцены другой камерой. Контакты пены уже выставлены кадром на ходу.
  const topView = (name) => page.evaluate(async () => {
    const { currentBoat } = await import('/src/engine/vehicles/boat/runtime.ts')
    const { X } = window.__archon
    const b = currentBoat()
    const p = b.physics.body.translation()
    X.camera.position.set(p.x, p.y + 28, p.z + 0.01)
    X.camera.lookAt(p.x, p.y, p.z)
    X.renderer.render(X.scene, X.camera)
  })
  await topView('top-moving')
  await page.screenshot({ path: join(out, 'top-moving.png') })
  const contacts = await page.evaluate(async () => {
    const m = await import('/src/engine/water/contacts.ts')
    return m.waterContactUniform.value[0].w
  })
  console.log('СИЛА ПЕНЫ: стоит', still.lin.x.toFixed(2), 'на ходу', moving.lin.x.toFixed(2), '→ w =', contacts.toFixed(3))
  assert.ok(contacts > 0.5, 'на ходу сила пены в uniform')
  // Контроль: тот же кадр без скорости, но позже по времени. Отличия здесь — только от волн.
  // Полсекунды симуляции без скорости: волны уходят вперёд, корпус почти не двигается.
  await page.evaluate(() => { for (let i = 0; i < 30; i++) window.__archon.engine.fixedStep(1 / 60) })
  await setSpeed(0)
  await page.screenshot({ path: join(out, 'control.png') })
  await topView('top-still')
  await page.screenshot({ path: join(out, 'top-still.png') })
  assert.ok(Math.hypot(still.pos.x - moving.pos.x, still.pos.z - moving.pos.z) < 1e-6, 'позиция лодки не менялась')
  assert.deepEqual(errors, [], 'ошибок в консоли нет')
} finally {
  console.log('ОШИБКИ СТРАНИЦЫ:', JSON.stringify(errors.slice(0, 5)).slice(0, 1500))
  await browser.close()
}

// Сравнение пикселей: отличия вокруг корпуса — след пены.
const A = PNG.sync.read(readFileSync(join(out, 'still.png')))
const B = PNG.sync.read(readFileSync(join(out, 'moving.png')))
const C = PNG.sync.read(readFileSync(join(out, 'control.png')))
const countDiff = (P, Q) => { let n = 0; for (let y = Math.floor(P.height * 0.45); y < P.height; y++) for (let x = 0; x < P.width; x++) { const i = (y * P.width + x) * 4; if (Math.max(Math.abs(P.data[i] - Q.data[i]), Math.abs(P.data[i + 1] - Q.data[i + 1]), Math.abs(P.data[i + 2] - Q.data[i + 2])) > 18) n++ } return n }
console.log('КОНТРОЛЬ (стоит vs стоит позже):', countDiff(A, C), 'пикселей; (стоит vs на ходу):', countDiff(A, B))
const D = new PNG({ width: A.width, height: A.height })
let changed = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1
const TH = 18
for (let y = 0; y < A.height; y++) for (let x = 0; x < A.width; x++) {
  const i = (y * A.width + x) * 4
  const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]))
  // Серый фон и HUD — не сравниваем: только нижняя половина, где вода.
  if (y > A.height * 0.45 && d > TH) {
    changed++
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y)
    D.data.set([255, 0, 0, 255], i)
  } else {
    const g = (A.data[i] + A.data[i + 1] + A.data[i + 2]) / 3 * 0.35
    D.data.set([g, g, g, 255], i)
  }
}
writeFileSync(join(out, 'diff.png'), PNG.sync.write(D))
console.log(`ОТЛИЧИЯ В ВОДЕ: ${changed} пикселей, область x ${minX}–${maxX}, y ${minY}–${maxY}`)
console.log('FOAM DIFF QA ЗАВЕРШЁН, ошибок консоли:', errors.length)
