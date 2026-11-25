// Изолированный просмотр модели оружия от первого лица (без мира).
// node tools/gun-view.mjs [out.png]
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { existsSync } from 'node:fs'

const out = process.argv[2] || '/tmp/gun.png'
const libDir = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libDir, 'libnspr4.so'))) {
  // Абсолютный file URL: внутренний модуль не опубликован в package.exports.
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage'],
  defaultViewport: { width: 900, height: 600 }, executablePath: await chromium.executablePath(), headless: true, protocolTimeout: 600_000,
})
const page = await browser.newPage()
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120_000 })
await page.waitForFunction(() => !!window.__archon?.X?.camera, { timeout: 120_000 })

// берём живую модель из движка (после «Новой игры» view-model уже собрана)
await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Новая игра'))?.click() })
await new Promise((r) => setTimeout(r, 900))
await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Войти в мир'))?.click() })
await page.evaluate(() => document.dispatchEvent(new Event('pointerlockchange')))
await new Promise((r) => setTimeout(r, 2500))

await page.evaluate(() => {
  const A = window.__archon, X = A.X
  const THREE = X.scene.constructor
  const vmRoot = X.camera.children.find((c) => c.type === 'Group')
  const holder = vmRoot.children[0]
  window.__vmHolder = holder
  // отдельная сцена и камера
  const sc = new X.scene.constructor()
  sc.background = null
  holder.position.set(0, 0, 0); holder.rotation.set(0, 0, 0)
  // копию модели переносим в новую сцену со слоями по умолчанию
  const clone = holder.clone(true)
  clone.position.set(0, 0, 0)
  clone.traverse((o) => { o.layers.set(0) })
  sc.add(clone)
  sc.add(new X.scene.constructor().constructor === Object ? new Object() : new Object())
  const amb = new X.atmo.hemi.constructor(0xffffff, 0x445566, 2.2)
  sc.add(amb)
  const dir = new X.atmo.sun.constructor(0xffffff, 2.2)
  dir.position.set(2, 3, 2); sc.add(dir); sc.add(dir.target)
  const cam = new X.camera.constructor(40, 900 / 600, 0.01, 20)
  cam.position.set(0, 0, 0.9); cam.lookAt(0, 0, 0)
  window.__gunView = () => X.renderer.render(sc, cam)
  // рисуем в отдельном canvas поверх, чтобы не мешать игре
  const c2 = document.createElement('canvas'); c2.width = 900; c2.height = 600
  c2.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#e8e8e8'
  document.body.appendChild(c2)
  const r2 = new (X.renderer.constructor)({ canvas: c2, antialias: true })
  r2.toneMapping = 4; r2.toneMappingExposure = 1.15
  r2.setClearColor(0xdedede, 1)
  const loop = () => { r2.render(sc, cam); requestAnimationFrame(loop) }
  loop()
})
await new Promise((r) => setTimeout(r, 4000))
await page.screenshot({ path: out })
console.log('→', out)
await browser.close()
