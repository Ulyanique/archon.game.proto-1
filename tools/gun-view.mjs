import { capturePointerForQA } from './browser-session.mjs'
// Изолированный просмотр ЖИВОЙ модели оружия без мира.
// node tools/gun-view.mjs [out.png] [oblique|rear] [weapon-id]
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { join, dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { existsSync, mkdirSync } from 'node:fs'

const out = resolve(process.argv[2] || '/tmp/gun.png')
const angle = process.argv[3] || 'oblique'
const weapon = process.argv[4] || 'w_pistol'
mkdirSync(dirname(out), { recursive: true })
const libDir = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libDir, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--js-flags=--max-old-space-size=768', '--renderer-process-limit=1'],
  defaultViewport: { width: 900, height: 600 }, executablePath: await chromium.executablePath(), headless: true, protocolTimeout: 600_000,
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120_000 })
  await page.waitForFunction(() => !!window.__archon?.X?.camera, { timeout: 120_000 })
  const click = (label) => page.evaluate((l) => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes(l))
    if (!b) throw new Error(`Нет кнопки «${l}»`)
    b.click()
  }, label)
  await click('Новая игра')
  await page.waitForSelector('#create-tab-3')
  await page.click('#create-tab-3')
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Войти в мир')))
  await click('Войти в мир')
  await capturePointerForQA(page)
  await page.evaluate((id) => {
    window.__archon.G().equipped.weapon = id
  }, weapon)
  await page.waitForFunction((id) => window.__archon.X.camera.children.find((c) => c.type === 'Group')?.children[0]?.children[0]?.name === id, { timeout: 120_000 }, weapon)
  const info = await page.evaluate((angle) => {
    const { X, engine } = window.__archon
    // Останавливаем игровой рендер: один кадр отдельной сцены вместо двух
    // параллельных WebGL-циклов, которые приводили к OOM в SwiftShader.
    engine.ready = false
    const holder = X.camera.children.find((c) => c.type === 'Group').children[0]
    const clone = holder.children[0].clone(true)
    clone.position.set(0, 0, 0); clone.rotation.set(0, 0, 0); clone.scale.setScalar(1)
    let meshes = 0
    clone.traverse((o) => { o.layers.set(0); if (o.isMesh) meshes++ })
    const sc = new X.scene.constructor()
    sc.add(clone)
    sc.add(new X.atmo.hemi.constructor(0xfff4e5, 0x667788, 2.2))
    const dir = new X.atmo.sun.constructor(0xffffff, 2.2)
    dir.position.set(2, 3, 2); sc.add(dir); sc.add(dir.target)
    const cam = new X.camera.constructor(32, 900 / 600, 0.01, 20)
    if (angle === 'rear') cam.position.set(0.03, 0.12, 0.75)
    else cam.position.set(0.42, 0.22, 0.55)
    cam.lookAt(0, -0.05, -0.12)
    const c = document.createElement('canvas'); c.width = 900; c.height = 600
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'
    document.body.appendChild(c)
    const renderer = new X.renderer.constructor({ canvas: c, antialias: true, preserveDrawingBuffer: true })
    renderer.toneMapping = 4; renderer.toneMappingExposure = 1.15
    renderer.setClearColor(0xdedede, 1)
    renderer.render(sc, cam)
    return { meshes, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }
  }, angle)
  await page.screenshot({ path: out })
  console.log('→', out, JSON.stringify(info))
  if (errors.length) throw new Error(errors.join('\n'))
} finally { await browser.close() }
