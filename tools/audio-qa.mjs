// Настоящий WebAudio: PCM-рендер процедурных рецептов production-сборки.
// node tools/audio-qa.mjs [outDir]; SHOT_URL — адрес production preview.
// Эталон: Sparticuz Chromium 153, Linux, Float32 stereo 22050 Hz, 70560 frames.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { gzipSync } from 'node:zlib'
import { renderAudioCases } from './audio/render-cases.mjs'
import { comparePcm, pcmPath } from './audio/compare-pcm.mjs'

const out = resolve(process.argv[2] ?? 'preview/audio')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
const browser = await puppeteer.launch({
  args: [
    ...chromium.args,
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--js-flags=--max-old-space-size=768',
    '--renderer-process-limit=1',
  ],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600000,
})
const report = { errors: [], samples: {} }
try {
  const page = await browser.newPage()
  await page.exposeFunction('__qaEnginePcmProgress', (progress) => console.log('ENGINE PCM', progress))
  await page.exposeFunction('__qaAudioPcm', (name, base64) => writeFileSync(pcmPath(out, name), gzipSync(Buffer.from(base64, 'base64'))))
  page.on('pageerror', (e) => report.errors.push(e.message))
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  await page.evaluate(() => {
    window.__archon.engine.ready = false
  })
  // Это настоящий production-чанк, не отдельная тестовая копия менеджера.
  const chunk = readdirSync(join(process.env.AUDIO_DIST ?? 'dist', 'assets')).find((n) => /^audio-.*\.js$/.test(n))
  assert.ok(chunk, 'Не найден production audio chunk')
  report.sourceChunk = chunk
  if (process.env.ENGINE_PCM_QA) {
    // Engine PCM uses the actual user-unlocked realtime HRTF graph. The brief
    // initial voice verifies advancing audio time; legacy PCM stays offline.
    const { unlockVehicleAudio, waitForEngineEnvelope } = await import('./audio/unlock.mjs')
    await unlockVehicleAudio(page, chunk)
    await page.evaluate(() => window.__vehicleAudioQA.vehicleEngine({ frequency: 28, gain: 0.025, position: { x: 0, y: 0, z: -1 } }))
    await waitForEngineEnvelope(page)
    await page.evaluate(() => window.__vehicleAudioQA.vehicleEngine(null, true))
    const { renderEngineAudioCases, assertEnginePcm } = await import('./audio/engine-cases.mjs')
    report.engineSamples = await page.evaluate(renderEngineAudioCases, { chunk })
    assertEnginePcm(report.engineSamples)
    report.outboardSamples = await page.evaluate(renderEngineAudioCases, { chunk, profile: 'outboard' })
    assertEnginePcm(report.outboardSamples, 'outboard')
  }
  report.samples = await page.evaluate(renderAudioCases, chunk)
  assert.equal(Object.keys(report.samples).length, 46)
  for (const [name, sample] of Object.entries(report.samples))
    if (name !== 'sfx:unknown') assert.ok(sample.peak > 0, name + ': тишина вместо звука')
  if (process.env.AUDIO_RECORD_PCM !== '1') {
    const before = JSON.parse(
      readFileSync(
        process.env.SHOT_BASELINE
          ? join(process.env.SHOT_BASELINE, 'report.json')
          : new URL('../tests/fixtures/audio-pcm.json', import.meta.url),
        'utf8',
      ),
    )
    comparePcm(report, before, process.env.SHOT_BASELINE, out)
  }
  assert.deepEqual(report.errors, [])
  if (process.env.ENGINE_PCM_QA) await page.evaluate(() => window.__vehicleAudioQA.ctx.close())
  console.log('AUDIO BROWSER OK:', Object.keys(report.samples).length, 'настоящих OfflineAudioContext PCM-рендеров')
} catch (e) {
  report.failure = String(e)
  throw e
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
