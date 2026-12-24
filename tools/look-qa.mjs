// Опорные кадры вида: одни и те же камеры, время и погода. Снимает «до» и «после» для сравнения.
// npm run shot:look -- <папка> [имена через запятую]; LOOK_QUALITY, LOOK_SIZE=960x540, LOOK_URL
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launchQaBrowser } from './browser-launch.mjs'

const [folder = 'preview/look', only = ''] = process.argv.slice(2)
const quality = process.env.LOOK_QUALITY ?? 'high', [w, h] = (process.env.LOOK_SIZE ?? '960x540').split('x').map(Number)
/** Взгляд: yaw 0 — на север (−Z). `y` — высота пола; без неё игрок встаёт на рельеф. */
const VIEWS = {
  gate: { x: 8, z: 74, yaw: 0.12, pitch: 0.03, time: 9 },
  plaza: { x: 4, z: 34, yaw: 0.5, pitch: 0.02, time: 13 },
  street: { x: -6, z: 12, yaw: -2.3, pitch: 0.02, time: 17.8 },
  night: { x: 4, z: 34, yaw: 0.5, pitch: 0.04, time: 22.5 },
  desert: { x: 150, z: 210, yaw: 0.8, pitch: -0.02, time: 10.5 },
  dunes: { x: -320, z: 420, yaw: 2.4, pitch: 0, time: 18.4 },
  noon: { x: 420, z: -260, yaw: -0.9, pitch: -0.02, time: 13 },
  vista: { x: 2800, z: -700, yaw: 1.35, pitch: -0.1, time: 16.2 },
  coast: { x: 6035, z: -600, yaw: -1.0, pitch: -0.03, time: 8.2 },
  bunker: { x: 8.4, z: 13, y: -10, yaw: 3.6, pitch: -0.04, time: 12, bunker: true },
}
const names = only ? only.split(',') : Object.keys(VIEWS)
mkdirSync(folder, { recursive: true })
const browser = await launchQaBrowser({ width: w, height: h }), errors = []
try {
  const page = await browser.newPage()
  page.on('pageerror', (error) => errors.push(`PAGE ${error.message}`))
  page.on('console', (message) => { if (message.type() === 'error' && !/404/.test(message.text())) errors.push(message.text().slice(0, 600)) })
  await page.goto(process.env.LOOK_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 180000 })
  await page.evaluate((quality) => {
    const { engine, G } = window.__archon
    engine.ready = false
    G().set({ settings: { ...G().settings, quality, noShake: true } })
    engine.applyQuality()
    engine.newGame(G().character)
  }, quality)
  for (const name of names) {
    const started = Date.now()
    const shot = await page.evaluate((view) => {
      const { engine, G, X } = window.__archon
      G().set({ flags: { ...G().flags, bunker_mode: view.bunker === true, tut_done: true } })
      engine.reset({ x: view.x, z: view.z, y: view.y ?? 0, yaw: view.yaw, pitch: view.pitch }, {})
      G().set({ intro: false, locked: true, paused: false, time: view.time })
      const build = engine.worldPipeline?.composer ? 90 : 60
      for (let i = 0; i < build; i++) X.world.update(view.x, view.z, 2)
      for (let i = 0; i < 40; i++) engine.fixedStep(1 / 60)
      X.player.yaw = view.yaw; X.player.pitch = view.pitch
      // Атмосфера, лампы и море догоняют цель плавно: даём им время без отрисовки.
      const { worldPipeline } = engine, { renderer } = X, draw = renderer.render
      engine.worldPipeline = undefined; renderer.render = () => {}
      for (let i = 0; i < 90; i++) engine.render(0.1, 1, false)
      renderer.render = draw; engine.worldPipeline = worldPipeline
      engine.render(0.016, 1, false)
      const before = renderer.info.render.frame
      engine.render(0.016, 1, false)
      return { url: renderer.domElement.toDataURL('image/png'), frames: renderer.info.render.frame - before, calls: renderer.info.render.calls, programs: renderer.info.programs.length }
    }, VIEWS[name])
    writeFileSync(join(folder, `${name}.png`), Buffer.from(shot.url.split(',')[1], 'base64'))
    console.log(`${name}: ${((Date.now() - started) / 1000).toFixed(1)} с, программ ${shot.programs}`)
  }
} finally {
  if (errors.length) console.log(errors.slice(0, 6).join('\n'))
  await browser.close()
}
