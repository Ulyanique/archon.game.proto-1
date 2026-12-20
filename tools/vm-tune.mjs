import { capturePointerForQA } from './browser-session.mjs'
// Подбор посадки view-model: один запуск браузера — серия вариантов.
// Параметры читаются из window.__archon.tune (VM_TUNE в player.ts), поэтому стенд
// меняет именно то, что использует игра, а не «примерно похожие» числа.
// node tools/vm-tune.mjs [outDir]
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { existsSync, mkdirSync } from 'node:fs'

const outDir = process.argv[2] || '/tmp/vm'
mkdirSync(outDir, { recursive: true })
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
  defaultViewport: { width: 1024, height: 640 }, executablePath: await chromium.executablePath(), headless: true, protocolTimeout: 600_000,
})
const page = await browser.newPage()
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120_000 })
await page.waitForFunction(() => !!window.__archon?.tune, { timeout: 120_000 })
await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Новая игра'))?.click() })
await new Promise((r) => setTimeout(r, 800))
await page.waitForSelector('#create-tab-3')
await page.click('#create-tab-3')
await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Войти в мир'))?.click() })
await capturePointerForQA(page)
await new Promise((r) => setTimeout(r, 2500))

// [fov, scale, hipX, hipY, hipZ, rotY]
const variants = process.env.VARIANTS ? JSON.parse(process.env.VARIANTS) : [
  [54, 0.7, 0.17, -0.16, -0.42, 0.1],
  [54, 0.55, 0.17, -0.16, -0.42, 0.1],
  [60, 0.6, 0.18, -0.17, -0.45, 0.12],
  [50, 0.62, 0.17, -0.16, -0.4, 0.1],
  [54, 0.62, 0.2, -0.2, -0.46, 0.14],
  [54, 0.62, 0.17, -0.16, -0.42, 0.22],
]
for (const [fov, scale, x, y, z, ry] of variants) {
  const tag = (`f${fov}-s${scale}-${x}_${y}_${z}_r${ry}`).replace(/\./g, 'p')
  const measure = await page.evaluate(([fov, scale, x, y, z, ry]) => {
    const A = window.__archon, X = A.X
    A.tune.fov = fov; A.tune.scale = scale; A.tune.hip = [x, y, z]; A.tune.rot = [0.02, ry, 0.02]
    X.vmCam.fov = fov; X.vmCam.updateProjectionMatrix()
    const vmRoot = X.camera.children.find((c) => c.type === 'Group')
    const gun = vmRoot?.children[0]?.children[0]
    if (!gun) return null
    gun.scale.setScalar(scale)
    // экранный bbox модели (по слою 2, камерой оружия)
    const box = new (Object.getPrototypeOf(gun).constructor.name === 'Group' ? X.camera.position.constructor : Object)()
    void box
    return { scale: gun.scale.x }
  }, [fov, scale, x, y, z, ry])
  await new Promise((r) => setTimeout(r, 5000))
  // измеряем долю кадра, занятую моделью: считаем пиксели, где gun отличается от фона
  const shot = await page.screenshot({ path: join(outDir, `${tag}.png`) })
  const share = await page.evaluate(() => {
    const A = window.__archon, X = A.X
    const gun = X.camera.children.find((c) => c.type === 'Group')?.children[0]?.children[0]
    if (!gun) return null
    const THREEBox = gun.children[0].constructor
    void THREEBox
    // проекция восьми углов bbox на экран камеры оружия
    gun.updateWorldMatrix(true, true)
    const bb = new (X.camera.position.constructor)().constructor === Object ? null : null
    void bb
    let minX = 1, maxX = -1, minY = 1, maxY = -1
    const v = new (X.camera.position.constructor)()
    const box = new (X.scene.constructor === Object ? Object : Object)()
    void box
    const b3 = gun.geometry?.boundingBox
    void b3
    X.scene.updateMatrixWorld(true)
    const pts = []
    gun.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; for (const sx of [b.min.x, b.max.x]) for (const sy of [b.min.y, b.max.y]) for (const sz of [b.min.z, b.max.z]) { v.set(sx, sy, sz).applyMatrix4(o.matrixWorld); v.project(X.vmCam); pts.push([v.x, v.y]) } } })
    for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y) }
    return { w: +((maxX - minX) / 2).toFixed(3), h: +((maxY - minY) / 2).toFixed(3), right: +maxX.toFixed(2), bottom: +(-minY).toFixed(2) }
  })
  console.log(tag, JSON.stringify(measure), JSON.stringify(share), '→', join(outDir, `${tag}.png`))
  void shot
}
await browser.close()
