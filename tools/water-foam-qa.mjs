// Chromium: катер на ходу оставляет пену вокруг корпуса (uContacts в шейдере воды).
// node tools/water-foam-qa.mjs [outDir]; SHOT_URL — адрес игры (по умолчанию dev-сервер 5173).
// Снимки: moored.png (у причала, пены нет), underway.png (на ходу, пена у борта).
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/water-foam')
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
const report = { errors: [] }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()) })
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
  // Подойти к лодке и сесть по подсказке (как в boat-qa).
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
  const boardedState = await page.evaluate(() => window.__archon.G().hudMsg)
  await page.evaluate(() => window.__archon.engine.render(1, 1, false))
  await page.screenshot({ path: join(out, 'moored.png') })
  await page.keyboard.press('Space') // отчалить
  await page.evaluate(() => { for (let i = 0; i < 30; i++) window.__archon.engine.fixedStep(1 / 60) })
  await page.keyboard.down('KeyW')
  await page.evaluate(() => { for (let i = 0; i < 600; i++) window.__archon.engine.fixedStep(1 / 60) })
  await page.evaluate(() => window.__archon.engine.render(1, 1, false))
  await page.screenshot({ path: join(out, 'underway.png') })
  await page.keyboard.up('KeyW')
  // Данные, которые читает шейдер: тот же модуль, что использует рендер (dev-сервер отдаёт один экземпляр).
  const contacts = await page.evaluate(async () => {
    const m = await import('/src/engine/water/contacts.ts')
    return m.waterContactUniform.value.map((v) => [v.x, v.y, v.z, v.w])
  })
  console.log('CONTACTS', JSON.stringify(contacts))
  assert.ok(contacts[0][3] > 0.5, `пена у борта на ходу: ${JSON.stringify(contacts[0])}`)
  console.log('HUD при посадке:', boardedState)
  assert.deepEqual(report.errors, [], 'ошибок в консоли нет')
  console.log('WATER FOAM QA: снимки записаны в', out)
} finally {
  await browser.close()
}
