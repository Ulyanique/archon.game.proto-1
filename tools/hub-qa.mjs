import { capturePointerForQA } from './browser-session.mjs'
// Приёмная-9: одинаковые камеры до/после, день и вечер.
// node tools/hub-qa.mjs [outDir] [comma-separated-scene-ids]
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { PNG } from 'pngjs'

const out = resolve(process.argv[2] ?? 'preview/hub')
const selected = process.argv[3]?.split(',')
const allScenes = [
  { id:'arrival', eye:[0,1.7,58], target:[0,2.2,35] },
  { id:'plaza', eye:[4,1.7,27], target:[-14,2,-12] },
  { id:'admin', eye:[-15,1.7,-5], target:[-19,1.6,-16] },
  { id:'clinic', eye:[8,1.7,9], target:[18,1.7,18] },
  { id:'clinic-inside', eye:[18,1.7,16], target:[15,1.1,20] },
  { id:'clinic-court', eye:[19,1.7,5], target:[14.7,1.65,12.5] },
  { id:'clinic-service', eye:[12,2.1,11.8], target:[15.1,2.7,13.6] },
  { id:'clinic-wear', eye:[10.5,1.6,15.2], target:[13.4,1.1,16] },
  { id:'clinic-threshold', eye:[18.9,1.25,11.2], target:[18.4,.25,14.4] },
  { id:'vending-detail', eye:[13.5,1.6,17.1], target:[11,1.1,17] },
  { id:'medical-detail', eye:[19.2,1.7,19], target:[21,1.1,21] },
  { id:'workshop-entry', eye:[19,1.7,-4.8], target:[22,1.7,-14] },
  { id:'generator-detail', eye:[22.5,1.7,-13.5], target:[24.4,1.1,-16.4] },
  { id:'workbench-detail', eye:[20.5,1.7,-14.3], target:[17.9,1.2,-11.85] },
  { id:'workshop-passage', eye:[22,1.7,-15.2], target:[22,1.5,-19.5] },
  { id:'night-market', eye:[-5,1.7,27], target:[-15,1.7,15], time:21 },
].map((s)=>({...s,origin:[0,0,0]}))
if (selected?.some((id) => !allScenes.some((s) => s.id === id))) throw new Error('Неизвестный ID сцены')
const scenes = allScenes.filter((s) => !selected || selected.includes(s.id))
mkdirSync(out, { recursive: true })
const libDir = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libDir, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--js-flags=--max-old-space-size=768', '--renderer-process-limit=1'],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(), headless: true, protocolTimeout: 600_000,
})
const results = []
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120_000 })
  await page.waitForFunction(() => !!window.__archon?.engine?.ready, { timeout: 120_000 })
  const click = (label) => page.evaluate((l) => {
    const b = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(l))
    if (!b) throw new Error(`Нет кнопки ${l}`)
    b.click()
  }, label)
  await click('Новая игра')
  await page.waitForSelector('#create-tab-3')
  await page.click('#create-tab-3')
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Войти в мир')))
  await click('Войти в мир')
  await capturePointerForQA(page)
  // Вступление относится к первому входу, а не к сравнению освещения помещений.
  await page.addStyleTag({ content: '.intro-gate { display: none !important; }' })
  await page.evaluate(() => {
    // Кадры ставятся вручную: AI, ход часов и автоадаптация не меняют сравнение.
    window.__archon.engine.ready = false
  })
  for (const scene of scenes) {
    const info = await page.evaluate((s) => {
      const { X, G, engine } = window.__archon
      X.world.clearAll()
      X.world.viewR = 2
      X.world.warm(s.origin[0], s.origin[2], 1)
      const p = X.player, [ox, oy, oz] = s.origin
      p.pos.set(ox + s.eye[0], oy + s.eye[1] - 0.7, oz + s.eye[2]); p.prev.copy(p.pos)
      p.body.setTranslation(p.pos, true); p.vel.set(0, 0, 0); p.swap = 0; p.moving = false
      const dx = s.target[0] - s.eye[0], dy = s.target[1] - s.eye[1], dz = s.target[2] - s.eye[2]
      p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz))
      X.phys.step()
      G().time = s.time ?? 9.5; G().flags.power = 0.35; X.now = 0.25
      engine.eyeY = 0.7; engine.combat = false; engine.lightT = 0
      // Один синхронный кадр; за dt=1 интерполяция света успевает установиться.
      engine.render(1, 1, true)
      return {
        ...s, time: G().time, power: G().flags.power, indoor: engine.isIndoor(),
        assigned: engine.assigned.map((l) => ({ ...l })),
        lights: engine.lamps.filter((l) => l.intensity > 0).map((l) => ({ position: l.position.toArray(), intensity: l.intensity, distance: l.distance })),
        chunks: X.world.chunks.size,
      }
    }, scene)
    const path = join(out, `${scene.id}.png`)
    await page.screenshot({ path })
    const png = PNG.sync.read(readFileSync(path))
    // Центральная область без HUD. Это диагностика, не оценка красоты картинки.
    let sum = 0, dark = 0, n = 0
    for (let y = 180; y < 440; y++) for (let x = 220; x < 740; x++) {
      const i = (y * png.width + x) * 4
      const l = 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]
      sum += l; dark += Number(l < 12); n++
    }
    info.pixels = { mean: +(sum / n).toFixed(2), darkPercent: +(100 * dark / n).toFixed(2) }
    results.push(info)
    writeFileSync(join(out, 'report.json'), JSON.stringify({ viewport: [1024, 640], errors, scenes: results }, null, 2) + '\n')
    console.log(scene.id, JSON.stringify(info.pixels), '→', path)
    if (errors.length) throw new Error(errors.join('\n'))
  }
} finally { await browser.close() }
