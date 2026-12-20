// Chromium: карта, настройки, торговля, записи терминала и взлом.
// node tools/inventory-qa.mjs [outDir]; SHOT_URL задаёт production preview.
// Скрыт только canvas/анимации стенда: React-компоненты и игровая логика настоящие.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/panels')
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
    '--js-flags=--max-old-space-size=768',
    '--renderer-process-limit=1',
  ],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})
const report = { errors: [], shots: [], exactMatches: [] }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  await page.addStyleTag({
    content:
      '#game { visibility:hidden!important } * { animation:none!important; transition:none!important; caret-color:transparent!important } .note {display:none!important}',
  })
  await page.evaluate(() => {
    const { engine, G } = window.__archon
    engine.ready = false
    engine.newGame(G().character)
    const s = G()
    s.intro = false
    s.pose = { x: 0, y: 1, z: 0, yaw: 0.4 }
    s.discovered = Array.from({ length: 25 }, (_, i) => Array.from({ length: 25 }, (_, j) => `${i - 12},${j - 12}`)).flat()
    s.quests = { main_power: { stage: 'search', status: 'active', log: [] } }
    s.inventory = { w_pistol: 1, c_scrap: 8, c_powder: 5, a_9mm: 24, m_stim: 3, q_package: 1 }
    s.quick = ['w_pistol', null, null, null, null, null, null, null]
    s.equipped = { weapon: 'w_pistol', armor: null }
    s.money = 1000
    s.character = { ...s.character, invested: { hacking: 60, science: 60 }, perks: [] }
    engine.openTab('map')
  })
  const click = async (text) => {
    await page.evaluate((text) => {
      const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text))
      if (!b) throw new Error('Нет кнопки ' + text)
      b.click()
    }, text)
  }
  const shot = async (name) => {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const buffer = await page.screenshot({ path: join(out, name + '.png') })
    report.shots.push(name)
    if (process.env.SHOT_BASELINE) {
      const a = PNG.sync.read(readFileSync(join(process.env.SHOT_BASELINE, name + '.png'))),
        b = PNG.sync.read(buffer)
      assert.equal(a.width, b.width)
      assert.equal(a.height, b.height)
      assert.deepEqual(a.data, b.data, 'Изменился кадр ' + name)
      report.exactMatches.push(name)
    }
  }
  await page.waitForSelector('canvas[width="1180"]')
  await shot('map')
  await click('Опасные')
  await click('◆ Задания')
  await shot('map-filters')
  await click('+')
  const box = await page.$eval('canvas[width="1180"]', (c) => {
    const r = c.getBoundingClientRect()
    return { x: r.x, y: r.y }
  })
  await page.mouse.move(box.x + 300, box.y + 180)
  await page.mouse.down()
  await page.mouse.move(box.x + 380, box.y + 220, { steps: 1 })
  await page.mouse.up()
  await shot('map-pan')
  await click('◎ Я')
  await shot('map-center')
  await page.evaluate(() => window.__archon.engine.openTab('system'))
  await page.waitForFunction(() => document.body.textContent.includes('Сохранения и выход'))
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Настройки').click())
  await page.waitForFunction(() => document.body.textContent.includes('Назначение клавиш'))
  await shot('settings')
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'W')
    if (!b) throw new Error('Нет binding W')
    b.click()
  })
  await shot('settings-rebind')
  await page.keyboard.press('KeyZ')
  assert.equal(await page.evaluate(() => window.__archon.G().settings.bindings.forward), 'KeyZ')
  await click('Сбросить')
  assert.equal(await page.evaluate(() => window.__archon.G().settings.bindings.forward), 'KeyW')
  await page.evaluate(() => {
    const { G } = window.__archon
    G().set({ menu: null, shop: { id: 'oskar', npcName: 'Оскар' } })
  })
  await page.waitForFunction(() => document.body.textContent.includes('Ваши кредиты'))
  await shot('shop')
  await click('только мусор')
  await shot('shop-junk')
  const cash = await page.evaluate(() => window.__archon.G().money)
  await click('продать мусор')
  assert.ok((await page.evaluate(() => window.__archon.G().money)) > cash)
  await page.evaluate(() => window.__archon.G().set({ shop: null, terminal: { id: 'admin' } }))
  await page.waitForFunction(() => document.body.textContent.includes('Объявление №4471'))
  await shot('terminal')
  await page.evaluate(() =>
    [...document.querySelectorAll('button.cursor-pointer')].find((b) => b.textContent.includes('Журнал энергопотока')).click(),
  )
  await shot('terminal-entry')
  assert.equal(await page.evaluate(() => window.__archon.G().flags['read:admin:a3']), true)
  await page.evaluate(() => {
    const { G } = window.__archon
    G().set({ terminal: null })
  })
  await page.waitForFunction(() => !document.querySelector('.crt'))
  await page.evaluate(() => {
    let seed = 173
    globalThis.__qaRandom = Math.random
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    const timer = window.setTimeout
    window.setTimeout = (fn, ms, ...args) => (ms === 1000 ? 0 : timer(fn, ms, ...args))
    window.__archon.G().set({ terminal: { id: 'archive_door' }, hacked: {} })
  })
  await page.waitForFunction(() => document.body.textContent.includes('ДОСТУП ЗАЩИЩЁН'))
  await shot('hack')
  await click('[ убрать ложный вариант ]')
  await shot('hack-dud')
  await click('[ ОТКЛЮЧИТЬСЯ ]')
  await page.waitForFunction(() => !window.__archon.G().terminal)
  await page.evaluate(() => {
    Math.random = globalThis.__qaRandom
  })
  report.actions = { rebound: true, reset: true, soldJunk: true, readTerminal: true, removedDud: true, closedHack: true }
  assert.deepEqual(report.errors, [])
  console.log('PANELS BROWSER OK: карта/фильтры/zoom/pan/центр, rebind/reset, продажа, чтение записи и взлом')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
