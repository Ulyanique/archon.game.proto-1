// Chromium: перенос к каждой точке телепорта. Для каждой точки: engine.reset, шаги симуляции и подгрузка,
// затем сравнение позиции игрока с точкой. Ошибки страницы — провал.
// node --import tsx tools/teleport-all-qa.mjs [outDir]; SHOT_URL — адрес игры (по умолчанию dev-сервер 5173).
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/teleport-all')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const { teleportPoints } = await import('../src/engine/debug/teleport-points.ts')
const points = teleportPoints()

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--renderer-process-limit=1'],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})
const report = { errors: [], points: {} }
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  const { capturePointerForQA } = await import('./browser-session.mjs')
  await capturePointerForQA(page)

  for (const p of points) {
    // Перенос, затем шаги симуляции и подгрузка мира вокруг игрока (как в других стендах: часы в headless медленные).
    await page.evaluate((p) => {
      const { engine, G } = window.__archon
      engine.reset({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: 0 }, {})
      G().set({ intro: false, locked: true, paused: false, time: 12 })
    }, p)
    let last = null
    for (let k = 0; k < 40; k++) {
      last = await page.evaluate(() => {
        const { X, engine } = window.__archon
        for (let i = 0; i < 20; i++) { engine.fixedStep(1 / 60); X.world.update(X.player.pos.x, X.player.pos.z, 1) }
        const q = X.player.pos
        return { x: q.x, y: q.y, z: q.z }
      })
      await new Promise((r) => setTimeout(r, 200))
    }
    const dh = Math.hypot(last.x - p.x, last.z - p.z)
    const dy = last.y - p.y
    report.points[p.id] = { name: p.name, group: p.group, dh: +dh.toFixed(2), dy: +dy.toFixed(2), pos: [last.x, last.y, last.z].map((n) => +n.toFixed(1)) }
    console.log(`${p.id}: ${p.name} — Δгор ${dh.toFixed(1)} м, Δверт ${dy.toFixed(1)} м`)
  }
  await page.screenshot({ path: join(out, 'last.png') })
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
  assert.deepEqual(report.errors, [], `ОШИБКИ СТРАНИЦЫ: ${report.errors.join(' | ')}`)
  for (const [id, r] of Object.entries(report.points)) assert.ok(r.dh < 4, `${id}: игрок не у точки (${r.dh} м)`)
  console.log('TELEPORT ALL QA OK')
} catch (e) {
  console.error(e)
  process.exitCode = 1
} finally {
  await browser.close()
}
