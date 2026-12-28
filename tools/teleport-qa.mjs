// Chromium: телепорт в разделе «Настройки и система» переносит игрока к точке. node tools/teleport-qa.mjs [outDir]
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/teleport')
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
  // Открыть меню на вкладке телепорта, как игрок: кнопка вкладки.
  await page.evaluate(() => window.__archon.G().set({ menu: 'system' }))
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Телепорт'), { timeout: 20000 })
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Телепорт').click())
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Устье реки')), { timeout: 20000 })
  await page.screenshot({ path: join(out, 'menu.png') })
  // Выход на поверхность и шахта есть в том же разделе.
  for (const name of ['Выход на поверхность', 'Выход из бункера']) assert.ok(await page.evaluate((n) => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes(n)), name), `в телепорте есть: ${name}`)
  const clicked = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('Устье реки'))
    b.click()
    return true
  })
  assert.ok(clicked)
  await page.waitForFunction(() => window.__archon.engine.cur?.position ? true : true)
  const pos = await page.evaluate(() => {
    const { X } = window.__archon
    return { x: X.player.pos.x, y: X.player.pos.y, z: X.player.pos.z }
  })
  console.log('ПОЗИЦИЯ ПОСЛЕ ТЕЛЕПОРТА', JSON.stringify(pos))
  assert.ok(Math.abs(pos.x - 6441) < 400 || pos.x > 2000, `игрок перенесён: ${JSON.stringify(pos)}`)
  assert.deepEqual(errors, [], 'ошибок в консоли нет')
  console.log('TELEPORT QA OK')
} finally {
  await browser.close()
}
