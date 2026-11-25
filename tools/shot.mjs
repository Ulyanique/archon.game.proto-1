import { capturePointerForQA } from './browser-session.mjs'
// Скриншот-стенд для визуальной проверки игры.
// Использует chromium из @sparticuz/chromium (все системные библиотеки в комплекте),
// поэтому работает в headless-песочнице без системного Chrome и без скачивания браузеров.
//
//   node tools/shot.mjs [url] [out.png] [title|create|game] [секунды]
//
// Примеры:
//   npm run shot                                  → /tmp/archon-title.png
//   node tools/shot.mjs http://127.0.0.1:4173/ /tmp/g.png game 12
//   6-й аргумент — JS, который выполняется в странице до съёмки (телепорт, время суток и т.п.):
//   node tools/shot.mjs u /tmp/n.png game 2 "X.player.pos.set(-18,3,-4); G().time = 21"
//   Переменные X и G доступны внутри выражения.
//
// Особенности headless-окружения:
//  * SwiftShader (программный GL) даёт ~5–10 FPS, поэтому тайминги в секундах «виртуальные»:
//    стенд ждёт, пока игровое время (X.now) реально продвинется вперёд.
//  * pointer lock в headless не выдаётся — событие pointerlockchange диспатчим вручную,
//    иначе HUD и view-model остаются «выключенными».
//  * Библиотеки Chromium на некоторых машинах не распаковываются сами (детект ОС падает),
//    поэтому архив al2023 распаковываем вручную и подставляем LD_LIBRARY_PATH.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { existsSync, mkdirSync } from 'node:fs'

const url = process.argv[2] || 'http://127.0.0.1:4173/'
const out = resolve(process.argv[3] || join(tmpdir(), `archon-${process.argv[4] || 'title'}.png`))
mkdirSync(dirname(out), { recursive: true })
const mode = process.argv[4] || 'title'
const seconds = Number(process.argv[5] ?? (mode === 'game' ? 2.5 : 2))
const setup = process.argv[6] || ''
const t0 = Date.now()
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a)

// ── библиотеки Chromium ───────────────────────────────────────────────
const libDir = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libDir, 'libnspr4.so'))) {
  log('распаковываю системные библиотеки chromium…')
  // Абсолютный file URL: внутренний модуль не опубликован в package.exports.
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
mkdirSync(join(tmpdir(), 'fonts'), { recursive: true })

const browser = await puppeteer.launch({
  // ВАЖНО: никаких extra '--use-gl=...' — chromium.args уже задаёт ANGLE/SwiftShader,
  // а ручной флаг ломает запуск («gl=none,angle=none not found in allowed implementations»).
  // В песочнице ~4 ГБ без swap: SwiftShader со сценой легко уходит в OOM-килл.
  // Жёсткий лимит кучи + один процесс держат пик ниже границы.
  args: [
    ...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions',
    '--js-flags=--max-old-space-size=768', '--renderer-process-limit=1',
    ...(process.env.SHOT_ARGS ? process.env.SHOT_ARGS.split(' ') : []),
  ],
  // размер кадра можно уменьшить для тяжёлых сцен: SHOT_W/SHOT_H
  defaultViewport: { width: Number(process.env.SHOT_W ?? 1024), height: Number(process.env.SHOT_H ?? 640), deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})
log('браузер запущен')

const page = await browser.newPage()
const logs = []
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`${m.type()}: ${m.text()}`) })
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message))
await page.goto(url, { waitUntil: 'networkidle2', timeout: 120_000 })
log('страница загружена')

const click = async (label) => {
  const ok = await page.evaluate((l) => {
    const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes(l))
    if (!b) return false
    b.click()
    return true
  }, label)
  if (!ok) log(`! кнопка «${label}» не найдена`)
  return ok
}

// ждём, пока приложение оживёт и отрисует первый кадр
await page.waitForFunction(() => !!window.__archon?.X?.camera, { timeout: 120_000 })
log('engine готов')

if (mode !== 'title') {
  await click('Новая игра')
  await new Promise((r) => setTimeout(r, 700))
  if (mode === 'game') {
    await page.click('#create-tab-3')
    await click('Войти в мир')
    // pointer lock в headless не выдаётся — включаем вид от первого лица вручную
    await capturePointerForQA(page)
    log('вошли в мир')
  }
}

if (setup) {
  await page.evaluate((code) => {
    const a = window.__archon
    // eslint-disable-next-line no-new-func
    new Function('X', 'G', 'engine', code)(a.X, a.G, a.engine)
  }, setup)
  log('применён setup:', setup)
}

// ждём реального прогресса игрового времени, а не «стенных» секунд
const target = seconds
const started = Date.now()
const logged = new Set()
let now0 = null
while (Date.now() - started < 240_000) {
  const now = await page.evaluate(() => window.__archon?.X?.now ?? null)
  if (now == null) break
  if (now0 == null) now0 = now
  if (now - now0 >= target) break
  if (!logged.has(Math.floor((now - now0) * 2)) && now - now0 > 0.4) {
    logged.add(Math.floor((now - now0) * 2))
    log(`  … игровое время +${(now - now0).toFixed(1)} из ${target}`)
  }
  await new Promise((r) => setTimeout(r, 250))
}
log(`игровое время: +${((await page.evaluate(() => window.__archon?.X?.now ?? 0)) - (now0 ?? 0)).toFixed(2)} c`)

// короткий замер частоты кадров (в headless это SwiftShader, значение заведомо низкое)
const fps = await page.evaluate(() => new Promise((res) => {
  let n = 0
  const t = performance.now()
  const tick = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(tick); else res(+(n / ((performance.now() - t) / 1000)).toFixed(1)) }
  requestAnimationFrame(tick)
}))

const info = await page.evaluate(() => {
  const a = window.__archon
  const c = document.getElementById('game')
  const gl = c?.getContext('webgl2') || c?.getContext('webgl')
  return {
    canvas: !!c,
    gl: gl ? (gl instanceof WebGL2RenderingContext ? 'webgl2' : 'webgl1') : 'none',
    screen: a?.G?.().screen ?? 'no-archon',
    hasPlayer: !!a?.X?.player,
    children: a?.X?.scene?.children?.length ?? 0,
    // info обнуляется на каждый render(), поэтому здесь — только второй проход (оружие)
    vmCalls: a?.X?.renderer?.info?.render?.calls ?? null,
    vmTris: a?.X?.renderer?.info?.render?.triangles ?? null,
    time: +(a?.X?.now ?? 0).toFixed(1),
  }
})
await page.screenshot({ path: out })
log('снимок:', out)
console.log('info:', JSON.stringify({ ...info, fps }))
if (logs.length) console.log('logs:\n' + logs.slice(0, 20).join('\n'))
await browser.close()
