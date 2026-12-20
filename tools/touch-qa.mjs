// Chromium (мобильный альбомный экран 844×390, touch): проверка пешего, транспортного и модального режимов TouchControls.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/touch')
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
  defaultViewport: { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true, isLandscape: true },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 300_000,
})

const errors = []
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', {
    waitUntil: 'networkidle2',
    timeout: 120_000,
  })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120_000 })

  // Запуск новой игры и вход через настоящую кнопку PlayGate на touch-экране (без capturePointerForQA!)
  await page.evaluate(() => {
    const { engine, G } = window.__archon
    engine.newGame(G().character)
    engine.introRemaining = 0
  })
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Начать управление'))
    btn?.click()
  })
  await page.waitForFunction(() => window.__archon.G().locked === true)
  await page.evaluate(() => {
    const { engine, X } = window.__archon
    engine.ready = false
    // Поворот к столу с ордером в квартире
    X.player.pos.set(-24.0, 7.32, 28.62)
    X.player.body.setTranslation(X.player.pos, true)
    X.player.yaw = 0.56
    X.player.pitch = -0.55
    engine.interactT = 0
    engine.hudT = 0
    engine.fixedStep(1 / 60)
    engine.render(1 / 60, 1, false)
  })
  await page.waitForSelector('[data-testid="touch-controls"][data-mode="foot"]')

  // Геометрическая проверка: все кнопки помещаются в 844×390 и не вываливаются за экран
  const bounds = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('[data-testid="touch-controls"] button')]
    return btns.map((b) => {
      const r = b.getBoundingClientRect()
      return {
        label: b.getAttribute('aria-label') || b.textContent?.trim(),
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        w: r.width,
        h: r.height,
      }
    })
  })
  for (const b of bounds) {
    assert.ok(
      b.left >= 0 && b.top >= 0 && b.right <= 844 && b.bottom <= 390,
      `Кнопка выходит за мобильный экран 844×390: ${JSON.stringify(b)}`,
    )
  }
  await page.screenshot({ path: join(out, 'foot.png') })

  // Переход за руль багги и включение фар касанием кнопки «Фары»
  await page.evaluate(() => {
    const { engine, X } = window.__archon
    X.player.pos.set(1.5, 1.0, 66.5)
    X.player.body.setTranslation(X.player.pos, true)
    X.player.yaw = Math.PI
    X.player.pitch = -0.1
    X.world.warm(1.5, 68, 1)
    for (let i = 0; i < 64 && engine.chunkActivations.size > 0; i++) engine.chunkActivations.update(64)
    const buggyIt = X.interactables.find((i) => i.id === 'buggy:reception-9')
    buggyIt?.act()
    engine.hudT = 0
    engine.fixedStep(1 / 60)
    engine.render(1 / 60, 1, false)
  })
  await page.waitForSelector('[data-testid="touch-controls"][data-mode="buggy"]')
  await page.tap('button[aria-label="Фары багги"]')
  const lightsPressed = await page.$eval('button[aria-label="Фары багги"]', (el) => el.getAttribute('aria-pressed'))
  assert.equal(lightsPressed, 'true', 'Тап по кнопке Фары должен включить фары багги ровно один раз')
  await page.evaluate(() => {
    const { engine } = window.__archon
    engine.hudT = 0
    engine.fixedStep(1 / 60)
    engine.render(1 / 60, 1, false)
  })
  await page.screenshot({ path: join(out, 'buggy.png') })

  // Открытие терминала скрывает TouchControls полностью
  await page.evaluate(() => {
    const { engine } = window.__archon
    engine.openTab('inventory')
  })
  await page.waitForFunction(() => !document.querySelector('[data-testid="touch-controls"]'))
  await page.screenshot({ path: join(out, 'menu-hidden.png') })

  assert.deepEqual(errors, [])
  console.log('TOUCH QA OK: 844×390 landscape, PlayGate touch-lock, пеший/багги/скрытие в меню без ошибок')
} finally {
  await browser.close()
}
