// Настоящие React-действия инвентаря: использование, экипировка, quick, drop, scrap.
// node tools/item-actions-qa.mjs [outDir]; SHOT_URL/SHOT_BASELINE — preview/эталон.
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { PNG } from 'pngjs'
const out = resolve(process.argv[2] ?? 'preview/item-actions')
assert.notEqual(out, process.env.SHOT_BASELINE && resolve(process.env.SHOT_BASELINE), 'Нельзя перезаписывать эталон')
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
  protocolTimeout: 600000,
})
const report = { errors: [], states: [], exactMatches: [] }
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
    globalThis.__qaCharacter = structuredClone(G().character)
  })
  await page.addStyleTag({ content: '#game,#root>.pointer-events-none,.vignette,.intro-gate{visibility:hidden!important}body{background:#171a19!important}' })
  const setup = async (patch = {}) => {
    await page.evaluate(() => window.__archon.G().set({ menu: null }))
    await page.waitForFunction(() => !document.querySelector('input[placeholder="Поиск…"]'))
    await page.evaluate((patch) => {
      const { G, engine } = window.__archon
      G().set({
        intro: false,
        paused: false,
        locked: true,
        tactical: false,
        dialogue: null,
        terminal: null,
        character: { ...globalThis.__qaCharacter, invested: { engineering: 60 }, perks: [] },
        inventory: { w_pistol: 1, w_shotgun: 1, m_stim: 2, ar_plates: 1, q_package: 1, doc_recipe_ammo: 1, c_scrap: 8, c_powder: 5 },
        equipped: { weapon: 'w_shotgun', armor: null },
        quick: Array(8).fill(null),
        cond: {},
        hp: 10,
        ap: 2,
        bleeding: true,
        infection: false,
        money: 100,
        notes: [],
        log: [],
        lore: [],
        ...patch,
      })
      engine.openTab('inventory')
    }, patch)
    await page.waitForSelector('input[placeholder="Поиск…"]')
  }
  const select = async (text) => {
    await page.evaluate((text) => {
      const row = [...document.querySelectorAll('[draggable="true"]')].find((e) => e.textContent.includes(text))
      if (!row) throw Error('Нет предмета ' + text)
      row.click()
    }, text)
    await page.waitForSelector('input[type="number"]')
  }
  const click = async (text) => {
    await page.evaluate((text) => {
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
      if (!button || button.disabled) throw Error('Нет активной кнопки ' + text)
      button.click()
    }, text)
  }
  const shot = async (name) => {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await page.evaluate(async () => {
      const panel = document.querySelector('.panel')
      if (!panel) throw Error('Нет панели инвентаря')
      await Promise.allSettled(
        panel
          .getAnimations({ subtree: true })
          .filter((a) => a.effect.getComputedTiming().iterations !== Infinity)
          .map((a) => a.finished),
      )
    })
    const state = await page.evaluate(() => {
      const s = window.__archon.G()
      return {
        inventory: s.inventory,
        equipped: s.equipped,
        quick: s.quick,
        hp: s.hp,
        ap: s.ap,
        bleeding: s.bleeding,
        lore: s.lore,
        character: s.character,
        log: s.log,
      }
    })
    report.states.push({ name, ...state })
    const bytes = await page.screenshot({ path: join(out, name + '.png') })
    if (process.env.SHOT_BASELINE) {
      const before = PNG.sync.read(readFileSync(join(process.env.SHOT_BASELINE, name + '.png'))),
        after = PNG.sync.read(bytes)
      assert.equal(before.width, after.width)
      assert.equal(before.height, after.height)
      assert.ok(before.data.equals(after.data), name + ': изменились пиксели инвентаря')
      report.exactMatches.push(name)
    }
    return state
  }
  await setup()
  await select('Стимпак')
  await click('Использовать')
  let s = await shot('medicine')
  assert.ok(s.hp > 10)
  assert.equal(s.bleeding, false)
  assert.equal(s.inventory.m_stim, 1)
  await setup()
  await select('Бастион')
  await click('Надеть')
  s = await shot('armor')
  assert.equal(s.equipped.armor, 'ar_plates')
  await setup({ tactical: true, ap: 0 })
  await select('Скарабей')
  await click('Экипировать')
  s = await shot('equip-blocked')
  assert.equal(s.equipped.weapon, 'w_shotgun')
  assert.ok(s.log.some((t) => t.includes('Недостаточно AP')))
  await setup({ tactical: true, ap: 1 })
  await select('Скарабей')
  await click('Экипировать')
  s = await shot('equip-ap')
  assert.equal(s.equipped.weapon, 'w_pistol')
  assert.equal(s.ap, 0)
  await setup({ equipped: { weapon: 'w_pistol', armor: null } })
  await select('Скарабей')
  await click('Выбросить (разделить стек)')
  s = await shot('drop-last')
  assert.equal(s.equipped.weapon, 'fists')
  assert.equal(s.inventory.w_pistol, undefined)
  await setup()
  await select('Посылка')
  await click('Выбросить (разделить стек)')
  s = await shot('quest-guard')
  assert.equal(s.inventory.q_package, 1)
  assert.ok(s.log.some((t) => t.includes('нельзя выбросить')))
  await setup()
  await select('Стимпак')
  await click('8')
  s = await shot('quick-slot')
  assert.equal(s.quick[7], 'm_stim')
  await setup({ equipped: { weapon: 'w_pistol', armor: null } })
  await select('Скарабей')
  await click('Разобрать')
  s = await shot('scrap')
  assert.equal(s.equipped.weapon, 'fists')
  assert.equal(s.inventory.c_scrap, 10)
  await setup()
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Мастерская')).click())
  await page.waitForFunction(() => document.body.textContent.includes('Рецепты открываются'))
  await click('Создать')
  s = await shot('craft')
  assert.equal(s.inventory.a_9mm, 12)
  assert.equal(s.inventory.c_scrap, 7)
  if (process.env.SHOT_BASELINE) assert.deepEqual(report.states, JSON.parse(readFileSync(join(process.env.SHOT_BASELINE, 'report.json'), 'utf8')).states)
  assert.deepEqual(report.errors, [])
  console.log('ITEM ACTIONS BROWSER OK: 9 сценариев настоящего React-инвентаря, состояния и PNG')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
