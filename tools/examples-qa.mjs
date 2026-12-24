// Снимок каждого примера студии в настоящей игре и проверка, что его логика живёт без ошибок.
// SHOT_URL=http://127.0.0.1:5173/ node tools/examples-qa.mjs [outDir] [id,id]
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { launchQaBrowser } from './browser-launch.mjs'

const out = resolve(process.argv[2] ?? 'preview/examples'), only = process.argv[3]?.split(',')
mkdirSync(out, { recursive: true })
const browser = await launchQaBrowser({ width: 800, height: 450 })
const errors = []
try {
  const page = await browser.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error' && !/404/.test(message.text())) errors.push(message.text().slice(0, 600)) })
  await page.goto(new URL('?studioPlay', process.env.SHOT_URL ?? 'http://127.0.0.1:5173/').href, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120_000 })
  await page.addStyleTag({ content: '#root > *:not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' })
  const ids = await page.evaluate(async () => (await import('/src/engine/scene/create.ts')).SCENE_EXAMPLES.map((item) => item.id))
  for (const id of ids.filter((item) => !only || only.includes(item))) {
    const result = await page.evaluate(async (id) => {
      const { engine, G, X } = window.__archon
      const { createScene } = await import('/src/engine/scene/create.ts')
      engine.ready = false
      await engine.startScene(createScene(`qa-${id}`, id, `example:${id}`), () => Promise.reject(new Error('нет моделей')))
      G().set({ intro: false, locked: true, paused: false })
      for (let i = 0; i < 240; i++) engine.fixedStep(1 / 60)
      for (let i = 0; i < 6; i++) engine.render(0.1, 1, false) // лампы разгораются четверть секунды
      const p = X.player.pos
      return { y: Math.round(p.y * 100) / 100, stats: engine.sceneRuntime.stats(), notes: G().notes.map((note) => note.t ?? note.text) }
    }, id)
    if (result.stats.errors.length || result.stats.logicErrors.length) errors.push(`${id}: ${JSON.stringify([result.stats.errors, result.stats.logicErrors])}`)
    await page.screenshot({ path: join(out, `${id}.png`) })
    console.log(id, JSON.stringify(result))
  }
} finally { await browser.close() }
if (errors.length) { console.error(errors.slice(0, 8).join('\n')); process.exitCode = 1 }
