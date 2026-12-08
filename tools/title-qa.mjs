// Живой WebGL2 + проверка компоновки и клавиатуры, без ожидания игрового X.now.
// node tools/title-qa.mjs [outDir]
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/title')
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
const report = { errors: [], sizes: [], keyboard: false, dialog: false, saves: false, fallback: false, skippedDraw: false }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()) })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120_000 })
  await page.waitForFunction(() => window.__archon?.engine?.titleBg?.ready, { timeout: 120_000 })
  await page.waitForFunction(() => { const img = document.querySelector('.title-art'); return img?.complete && img.naturalWidth > 0 && window.__archon.engine.titleArtVisible })
  report.skippedDraw = await page.evaluate(async () => {
    const { X } = window.__archon, frame = X.renderer.info.render.frame
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    return X.renderer.info.render.frame === frame
  })
  assert.ok(report.skippedDraw, 'невидимая WebGL-сцена продолжает рисоваться под иллюстрацией')
  await page.evaluate(() => { window.__archon.engine.ready = false })
  for (const [name, width, height] of [['reference', 1568, 830], ['desktop', 1440, 900], ['laptop', 1024, 640], ['portrait', 390, 844], ['landscape', 844, 390]]) {
    await page.setViewport({ width, height, deviceScaleFactor: 1 })
    await page.evaluate(({ width, height }) => {
      const { X, engine } = window.__archon
      const bg = engine.titleBg
      bg.setReducedMotion(true); bg.resize(width, height); bg.update(1)
      X.renderer.setSize(width, height); X.renderer.render(bg.scene, bg.cam)
    }, { width, height })
    const metrics = await page.evaluate(() => {
      const shell = document.querySelector('.title-shell'), logo = document.querySelector('.title-name')
      const buttons = [...document.querySelectorAll('nav[aria-label="Главное меню"] button')]
      return {
        width: innerWidth, height: innerHeight, scrollWidth: shell.scrollWidth,
        logoWidth: logo.clientWidth, logoScroll: logo.scrollWidth,
        buttons: buttons.map((b) => { const r = b.getBoundingClientRect(); return { text: b.textContent, left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, disabled: b.disabled } }),
      }
    })
    assert.ok(metrics.scrollWidth <= width + 1, `${name}: горизонтальное переполнение`)
    assert.ok(metrics.logoScroll <= metrics.logoWidth + 2, `${name}: логотип обрезан`)
    assert.equal(metrics.buttons.length, 6)
    for (const b of metrics.buttons) {
      assert.ok(b.left >= 0 && b.right <= width + 1 && b.width >= 44, `${name}: кнопка за краем`)
      assert.ok(b.top >= 0 && b.bottom <= height + 1, `${name}: кнопка не помещается по высоте`)
    }
    if(width>=1024)assert.ok(metrics.buttons.every(b=>b.width<=350), `${name}: меню снова растянуто`)
    report.sizes.push({ name, ...metrics })
    await page.screenshot({ path: join(out, `${name}.png`) })
    console.log('ok', name, `${width}×${height}`)
  }
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  assert.match(await page.evaluate(() => document.activeElement.textContent), /Настройки/)
  await page.keyboard.press('Enter')
  await page.waitForSelector('[role="dialog"][aria-label="Настройки"]')
  await page.evaluate(() => {
    const buttons = document.querySelector('[role="dialog"]').querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')
    buttons[buttons.length - 1].focus()
  })
  await page.keyboard.press('Tab')
  assert.ok(await page.evaluate(() => document.querySelector('[role="dialog"]').contains(document.activeElement)))
  await page.keyboard.press('Escape')
  assert.equal(await page.$('[role="dialog"]'), null)
  assert.match(await page.evaluate(() => document.activeElement.textContent), /Настройки/)
  report.keyboard = true
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 })
  await page.keyboard.press('n')
  await page.waitForSelector('[role="dialog"][aria-label="Новая игра"]')
  assert.ok(await page.evaluate(() => {
    const p = document.querySelector('[role="dialog"] > .panel')
    const grid = p.querySelector('.creator-body')
    return p.getBoundingClientRect().right <= innerWidth && p.scrollWidth <= p.clientWidth + 1
      && grid.children.length === 2
      && [...grid.children].every((c) => c.scrollWidth <= c.clientWidth + 1)
  }), 'создание персонажа не помещается на узком экране')
  await page.screenshot({ path: join(out, 'create-portrait.png') })
  await page.keyboard.press('Escape')
  report.dialog = true
  for(const [key,name] of [['h','Управление'],['a','О проекте']]){
    await page.keyboard.press(key)
    await page.waitForSelector(`[role="dialog"][aria-label="${name}"]`)
    if(key==='h')await page.screenshot({path:join(out,'controls-portrait.png')})
    await page.keyboard.press('Escape')
  }
  // Создаём настоящее сохранение, не подменяем metadata ради красивой кнопки.
  await page.keyboard.press('n')
  await page.waitForSelector('#create-tab-3');await page.click('#create-tab-3')
  await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Войти в мир')).click())
  await page.waitForFunction(()=>window.__archon.G().screen==='game')
  assert.ok(await page.evaluate(()=>window.__archon.engine.saveGame('slot1')))
  await page.evaluate(()=>window.__archon.engine.quitToTitle())
  await page.waitForFunction(()=>[...document.querySelectorAll('nav button')].some(b=>b.getAttribute('aria-label')==='Продолжить' && !b.disabled))
  await page.setViewport({width:1568,height:830,deviceScaleFactor:1})
  await page.waitForFunction(()=>document.querySelector('.title-art')?.naturalWidth>0)
  await page.keyboard.press('Home')
  await page.screenshot({path:join(out,'with-save.png')})
  await page.keyboard.press('l')
  await page.waitForSelector('[role="dialog"][aria-label="Загрузка"]')
  assert.ok(await page.evaluate(()=>document.querySelector('[role="dialog"]').textContent.includes('slot1')))
  await page.screenshot({path:join(out,'load.png')})
  await page.keyboard.press('Escape');await page.keyboard.press('c')
  await page.waitForFunction(()=>window.__archon.G().screen==='game')
  await page.evaluate(()=>window.__archon.engine.quitToTitle())
  await page.waitForFunction(()=>!!window.__archon.engine.titleBg?.ready)
  report.saves=true
  // Реальная ошибка декодирования img (без ожидаемых 404 в console.error).
  await page.evaluate(()=>{document.querySelector('.title-art').src='data:image/webp;base64,AAAA'})
  await page.waitForFunction(()=>!window.__archon.engine.titleArtVisible && !document.querySelector('.title-art').classList.contains('is-ready'))
  await page.evaluate(()=>{
    const {engine,X}=window.__archon,bg=engine.titleBg
    bg.setReducedMotion(true);bg.resize(innerWidth,innerHeight);bg.update(1)
    X.renderer.setSize(innerWidth,innerHeight);X.renderer.render(bg.scene,bg.cam)
  })
  await page.screenshot({path:join(out,'fallback.png')})
  await page.keyboard.press('o');await page.waitForSelector('[role="dialog"][aria-label="Настройки"]');await page.keyboard.press('Escape')
  report.fallback=true
  assert.deepEqual(report.errors, [])
  console.log('TITLE BROWSER OK: размеры, клавиатура, диалоги, сохранение/продолжение, отказ изображения и отсутствие скрытого WebGL-pass')
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
