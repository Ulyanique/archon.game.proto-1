// Chromium: вертолёт в мире за флагом ?helicopter=1 — появление на площадке, посадка по подсказке,
// взлёт, ход вперёд, посадка и выход. Зависание на весе проверяется физикой (tests/helicopter-physics.ts). Состояние читается из строки HUD, которую видит игрок.
// node tools/helicopter-qa.mjs [outDir]; SHOT_URL — адрес игры (по умолчанию dev-сервер 5173).
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/helicopter')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const { HELIPAD } = await import('../src/engine/vehicles/helicopter/config.ts')
const { heightAt } = await import('../src/engine/terrain/height.ts')

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--renderer-process-limit=1'],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})
const report = { errors: [], steps: {} }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(fn, ms = 15000) {
  const end = Date.now() + ms
  let v = await fn()
  while (!v && Date.now() < end) {
    await wait(250)
    v = await fn()
  }
  return v
}
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:5173/?helicopter=1', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  const { capturePointerForQA } = await import('./browser-session.mjs')
  await capturePointerForQA(page)

  const gy = heightAt(HELIPAD.x, HELIPAD.z)
  // Подход к площадке: игрок у вертолёта, чанки подгружаются шагами X.world.update.
  await page.evaluate(({ x, y, z }) => {
    const { engine, G } = window.__archon
    engine.reset({ x, y, z, yaw: 0, pitch: 0 }, {})
    G().set({ intro: false, locked: true, paused: false, time: 12 })
  }, { x: HELIPAD.x + 3.2, y: gy + 1.5, z: HELIPAD.z })
  report.steps.interactable = await until(async () => {
    const ok = await page.evaluate(() => {
      const { X, engine } = window.__archon
      // Пакет шагов: подгрузка физики у площадки занимает сотни шагов.
      for (let i = 0; i < 30; i++) { engine.fixedStep(1 / 60); X.world.update(X.player.pos.x, X.player.pos.z, 1) }
      return X.interactables.some((i) => i.id === 'helicopter:pad')
    })
    return ok
  }, 240000)
  assert.ok(report.steps.interactable, 'у вертолёта нет интерактива')

  // Прицел на вертолёт и подсказка, затем E.
  await page.evaluate(() => {
    const { X, engine } = window.__archon
    const i = X.interactables.find((e) => e.id === 'helicopter:pad')
    const t = i.pos(), c = X.camera.position
    const dx = t.x - c.x, dy = t.y - c.y, dz = t.z - c.z, len = Math.hypot(dx, dy, dz)
    X.player.yaw = Math.atan2(-dx, -dz)
    X.player.pitch = Math.asin(dy / len)
    for (let k = 0; k < 10; k++) engine.fixedStep(1 / 60)
  })
  report.steps.prompt = await until(() => page.evaluate(() => window.__archon.engine.cur?.prompt ?? null), 30000)
  assert.ok(report.steps.prompt, 'подсказка вертолёта не появилась')
  await page.keyboard.press('KeyE')

  const hudText = () => page.evaluate(() => window.__archon.G().hudMsg?.match(/^ВЕРТОЛЁТ.*/)?.[0] ?? null)
  const sample = async () => {
    const hud = (await hudText()) ?? ''
    const num = (re) => {
      const m = hud.match(re)
      return m ? Number(m[1]) : null
    }
    return { alt: num(/высота (-?[\d.]+) м/), speed: num(/скорость (\d+) км\/ч/), collective: num(/шаг (\d+)%/), hud }
  }
  // Симуляция шагами 1/60 с: в headless кадры медленные, часы не годятся.
  const sim = (n) => page.evaluate((n) => {
    const { engine, X } = window.__archon
    for (let i = 0; i < n; i++) { engine.fixedStep(1 / 60); X.world.update(X.player.pos.x, X.player.pos.z, 1) }
  }, n)
  const pump = async (cond, ms, chunk = 30) => {
    const end = Date.now() + ms
    while (Date.now() < end) {
      await sim(chunk)
      if (await cond()) return true
    }
    return false
  }

  report.steps.boarded = await until(hudText, 15000)
  assert.ok(report.steps.boarded, 'после E HUD вертолёта не появился')
  await page.screenshot({ path: join(out, '1-boarded.png') })

  // Взлёт: Space держим до высоты 4 м.
  await page.keyboard.down('Space')
  report.steps.climb = await pump(async () => ((await sample()).alt ?? 0) > 4, 90000)
  await page.keyboard.up('Space')
  assert.ok(report.steps.climb, 'вертолёт не поднялся до 4 м')
  await page.screenshot({ path: join(out, '2-climb.png') })

  // Ход вперёд: W держим, ждём скорость.
  // Шаг держим, иначе тяги не хватает на вес: ход вперёд — с Space и W вместе.
  await page.keyboard.down('KeyW')
  await page.keyboard.down('Space')
  report.steps.forward = await pump(async () => ((await sample()).speed ?? 0) >= 30, 90000)
  await page.keyboard.up('Space')
  await page.keyboard.up('KeyW')
  assert.ok(report.steps.forward, 'вертолёт не набрал ход вперёд')
  await page.screenshot({ path: join(out, '3-forward.png') })

  // Посадка: Ctrl до земли, остановка движения.
  await page.keyboard.down('ControlLeft')
  report.steps.landed = await pump(async () => ((await sample()).alt ?? 99) < 0.4, 90000)
  await page.keyboard.up('ControlLeft')
  // Гасим инерцию без управления: ждём остановки.
  report.steps.stopped = await pump(async () => ((await sample()).speed ?? 99) < 2, 60000)
  assert.ok(report.steps.landed, 'вертолёт не сел')
  await page.screenshot({ path: join(out, '4-landed.png') })
  await page.keyboard.press('KeyE')
  report.steps.exit = await until(async () => (await hudText()) === null, 15000)
  assert.ok(report.steps.exit, 'выход из вертолёта не сработал')
  await page.screenshot({ path: join(out, '5-exit.png') })

  assert.deepEqual(report.errors, [], `ОШИБКИ СТРАНИЦЫ: ${report.errors.join(' | ')}`)
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
  console.log('HELICOPTER QA OK')
} catch (e) {
  console.error(e)
  process.exitCode = 1
} finally {
  await browser.close()
}
