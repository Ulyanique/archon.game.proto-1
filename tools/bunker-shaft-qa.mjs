// Chromium: служебный лифт бункера. Игрок встаёт на платформу в шлюзе, едет наверх (выход на поверхность),
// затем спускается обратно. Проверяется режим бункера, положение игрока и отсутствие ошибок.
// node tools/bunker-shaft-qa.mjs [outDir]; SHOT_URL — адрес игры (по умолчанию dev-сервер 5173).
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/bunker-shaft')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--renderer-process-limit=1'],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})
const errors = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(fn, ms = 60000) {
  const end = Date.now() + ms
  let v = await fn()
  while (!v && Date.now() < end) {
    await wait(20)
    v = await fn()
  }
  return v
}
// Ожидание состояния по шагам симуляции: до 60 с игрового времени.
async function simUntil(page, fn, maxSteps = 3600) {
  for (let done = 0; done < maxSteps; done += 30) {
    await sim(page, 30)
    const v = await fn()
    if (v) return v
  }
  return null
}
// Кадровый цикл в стенде не крутится: шаги симуляции (включая лифты) прокручиваем вручную.
const sim = (page, steps) =>
  page.evaluate((n) => {
    const { engine } = window.__archon
    for (let i = 0; i < n; i++) engine.fixedStep(1 / 60)
  }, steps)
// Кадр из canvas в той же задаче, что и рендер: игровой цикл в стенде не крутится, page.screenshot даёт пустой кадр.
const snapshot = async (page, name, height) => {
  const url = await page.evaluate((h) => {
    const { X, engine } = window.__archon
    engine.render(1, 1, false)
    X.camera.position.set(3.2, h, 9.1 + 0.01)
    X.camera.lookAt(3.2, h - 1, 9.1)
    X.renderer.render(X.scene, X.camera)
    return X.renderer.domElement.toDataURL('image/png')
  }, height)
  writeFileSync(join(out, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'))
}
const state = (page) =>
  page.evaluate(() => {
    const { X, G } = window.__archon
    const L = X.lifts.find((l) => l.key && l.x === 3.2 && l.z === 9.1)
    return {
      bunker: G().flags.bunker_mode === true,
      surfaceExit: G().flags.bunker_surface_exit === true,
      py: X.player.pos.y,
      px: X.player.pos.x,
      pz: X.player.pos.z,
      carY: L ? L.y : null,
      moving: L ? L.dy !== 0 : null,
    }
  })

try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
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

  // Игрок на платформе внизу: пол бункера — уровень платформы.
  await page.evaluate(() => {
    const { engine } = window.__archon
    engine.reset({ x: 3.2, y: -10, z: 9.1, yaw: 0, pitch: 0 }, {})
  })
  await sim(page, 120)
  const bottom = await until(async () => {
    const s = await state(page)
    return s.bunker && Math.abs(s.py - -9.05) < 0.3 ? s : null
  })
  assert.ok(bottom, `игрок стоит на платформе внизу: ${JSON.stringify(await state(page))}`)
  console.log('ВНИЗУ', JSON.stringify(bottom))

  // Вызов лифта — как у игрока: интерактив «Шахтный лифт».
  const pressed = await page.evaluate(() => {
    const { X } = window.__archon
    const it = X.interactables.find((i) => i.id === 'l:bunker-shaft')
    if (!it) return false
    it.act()
    return true
  })
  assert.ok(pressed, 'интерактив шахтного лифта найден')
  const up = await simUntil(page, async () => {
    const s = await state(page)
    return s.surfaceExit && !s.bunker && !s.moving ? s : null
  })
  assert.ok(up, `лифт доехал наверх и переключил режим: ${JSON.stringify(await state(page))}`)
  console.log('НАВЕРХУ', JSON.stringify(up))
  assert.ok(Math.abs(up.py - 0.97) < 0.3, `игрок на платформе у земли: y ${up.py}`)
  await wait(1500)
  const stayed = await state(page)
  assert.ok(Math.abs(stayed.py - up.py) < 0.1, `игрок не падает с платформы: ${up.py} → ${stayed.py}`)
  await snapshot(page, 'surface-top', 6)

  // Спуск обратно: игрок снова на платформе наверху.
  await page.evaluate(() => {
    const { X } = window.__archon
    X.interactables.find((i) => i.id === 'l:bunker-shaft').act()
  })
  const down = await simUntil(page, async () => {
    const s = await state(page)
    return s.bunker && !s.moving ? s : null
  })
  assert.ok(down, `лифт спустился и вернул режим бункера: ${JSON.stringify(await state(page))}`)
  console.log('ВНИЗУ СНОВА', JSON.stringify(down))
  assert.ok(Math.abs(down.py - -9.05) < 0.3, `игрок с платформой внизу: y ${down.py}`)
  await snapshot(page, 'bunker-bottom', -4)

  assert.deepEqual(errors, [], 'ошибок в консоли нет')
  console.log('BUNKER SHAFT QA OK')
} finally {
  await browser.close()
}
