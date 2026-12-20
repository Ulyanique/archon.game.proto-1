import { capturePointerForQA } from './browser-session.mjs'
// Реальный редактор → движок → отказ / выдача захвата курсора.
// node tools/creation-qa.mjs [outDir]
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/creation')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--js-flags=--max-old-space-size=768', '--renderer-process-limit=1'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(), headless: true, protocolTimeout: 600_000,
})
const report = { errors: [], sizes: [], entered: false, deniedCapturePaused: false, grantedCaptureRuns: false }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()) })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120_000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120_000 })
  await page.evaluate(() => { window.__archon.engine.ready = false })
  const click = async (text) => {
    await page.evaluate((label) => {
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(label))
      assertButton(button, label)
      function assertButton(b, l) { if (!b || b.disabled) throw new Error(`Недоступна кнопка ${l}`); b.click() }
    }, text)
  }
  await click('Новая игра')
  await page.waitForSelector('.creator')
  for (const [name, width, height] of [['desktop',1440,900],['laptop',1024,640],['portrait',390,844],['landscape',844,390]]) {
    await page.setViewport({ width, height, deviceScaleFactor: 1 })
    for (const step of [0,1,2,3]) {
      await page.click(`#create-tab-${step}`)
      const metrics = await page.evaluate(() => {
        const p = document.querySelector('.creator'), body = p.querySelector('.creator-body')
        const r = p.getBoundingClientRect(), f = p.querySelector('.creator-footer').getBoundingClientRect()
        return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, footerBottom:f.bottom, width:p.clientWidth, scroll:p.scrollWidth,
          contentWidth:body.clientWidth, contentScroll:body.scrollWidth,
          overflowing:[...p.querySelectorAll('button,input,section,aside')].filter((e) => e.scrollWidth > e.clientWidth + 2).map((e) => e.className) }
      })
      assert.ok(metrics.left >= 0 && metrics.top >= 0 && metrics.right <= width+1 && metrics.bottom <= height+1, `${name}/${step}: панель за краем`)
      assert.ok(metrics.scroll <= metrics.width+1 && metrics.contentScroll <= metrics.contentWidth+1, `${name}/${step}: переполнение`)
      assert.deepEqual(metrics.overflowing, [], `${name}/${step}: содержимое обрезано`)
      assert.ok(metrics.footerBottom <= height+1)
      report.sizes.push({ name, width, height, step, ...metrics })
      if (step === 0 || step === 3) await page.screenshot({ path:join(out,`${name}-${step === 0 ? 'archetypes' : 'stats'}.png`) })
    }
    console.log('ok',name,'4 шага')
  }
  await page.setViewport({ width:390,height:844,deviceScaleFactor:1 })
  await page.click('#create-tab-0'); await click('Ручная настройка'); await page.click('#create-tab-3')
  assert.ok(await page.$eval('.creator-start',(b) => b.disabled))
  for (let n=0;n<5;n++) await page.click('button[aria-label="Увеличить: Сила"]')
  assert.ok(await page.$eval('button[aria-label="Увеличить: Сила"]',(b) => b.disabled))
  assert.equal(await page.$eval('output[aria-label="Сила"]',(e) => e.textContent),'10')
  await page.click('button[aria-label="Уменьшить: Сила"]')
  assert.ok(await page.$eval('.creator-start',(b) => b.disabled))
  await page.click('button[aria-label="Увеличить: Интеллект"]')
  await page.$$eval('.creator-skill',(buttons) => buttons.slice(0,3).forEach((b) => b.click()))
  assert.equal(await page.$$eval('.creator-skill[aria-pressed="true"]',(buttons) => buttons.length),3)
  await page.screenshot({ path:join(out,'portrait-custom.png') })
  await page.click('#create-tab-2')
  await page.type('#character-name','Мира')
  await click('Женский'); await page.click('button[aria-label="Оттенок 4"]')
  await page.click('#create-tab-1'); await click('Техник-ремонтник')
  await page.click('#create-tab-3')
  assert.equal(await page.$eval('output[aria-label="Сила"]',(e) => e.textContent),'9')
  await page.setViewport({ width:1440,height:900,deviceScaleFactor:1 })
  await page.evaluate(() => { document.querySelector('.creator-body').scrollTop=0 })
  await page.screenshot({ path:join(out,'desktop-custom.png') })
  await page.evaluate(() => {
    // Реальная ветка отказа браузера; production-обработчик не должен выдать ложный locked.
    document.getElementById('game').requestPointerLock = () => Promise.reject(new DOMException('Denied for QA','NotAllowedError'))
  })
  await click('Войти в мир')
  await page.waitForSelector('.play-gate')
  await page.keyboard.press('Tab')
  assert.match(await page.evaluate(() => document.activeElement.textContent), /Вернуться в меню/)
  await page.keyboard.press('Tab')
  assert.match(await page.evaluate(() => document.activeElement.textContent), /Начать управление/)
  await click('Начать управление')
  assert.ok(await page.$('.play-gate'))
  const denied = await page.evaluate(() => {
    const {engine,X,G}=window.__archon
    const now=X.now, intro=engine.introRemaining
    const raf=window.requestAnimationFrame; window.requestAnimationFrame=()=>0
    try { engine.ready=true; engine.frame(performance.now()+100) } finally { engine.ready=false; window.requestAnimationFrame=raf }
    return { locked:G().locked, nowBefore:now, nowAfter:X.now, introBefore:intro, introAfter:engine.introRemaining, ch:G().character, inventory:G().inventory, money:G().money }
  })
  assert.equal(denied.locked,false); assert.equal(denied.nowAfter,denied.nowBefore); assert.equal(denied.introAfter,denied.introBefore)
  assert.equal(denied.ch.name,'Мира'); assert.equal(denied.ch.gender,'f'); assert.equal(denied.ch.look,3)
  assert.equal(denied.ch.archetype,'custom'); assert.equal(denied.ch.background,'technician')
  assert.equal(denied.ch.special.S,9); assert.equal(denied.ch.special.I,6); assert.equal(denied.ch.tagged.length,3)
  assert.equal(denied.inventory.t_toolkit,1); assert.equal(denied.inventory.c_circuit,3); assert.equal(denied.money,140)
  report.entered=true; report.deniedCapturePaused=true
  await page.screenshot({ path:join(out,'capture-denied.png') })
  await capturePointerForQA(page)
  await page.waitForFunction(() => !document.querySelector('.play-gate'))
  const advanced=await page.evaluate(() => {
    const {engine,X}=window.__archon, now=X.now
    const raf=window.requestAnimationFrame; window.requestAnimationFrame=()=>0
    try { engine.ready=true; engine.frame(performance.now()+100) } finally { engine.ready=false; window.requestAnimationFrame=raf }
    return X.now>now
  })
  assert.ok(advanced,'мир должен ожить после выдачи захвата')
  report.grantedCaptureRuns=true
  await page.screenshot({ path:join(out,'first-frame.png') })
  assert.deepEqual(report.errors,[])
  console.log('CREATION BROWSER OK: ручная настройка → отказ захвата → управление')
} finally {
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
