// Проверяет звук в настоящем браузере: рабочий поток, отзвук мест, петли ландшафтов и живой сигнал.
// npm run qa:sound; SOUND_URL
import { launchQaBrowser } from './browser-launch.mjs'

const PLACES = {
  steppe: { x: 150, z: 210, time: 13 }, mesa: { x: -350, z: 1050, time: 13 }, dunes: { x: -520, z: -560, time: 13 },
  craters: { x: 600, z: -350, time: 13 }, salt: { x: -560, z: 470, time: 13 }, deadwood: { x: 1000, z: -470, time: 23.5 },
  bunker: { x: 8.4, z: 13, y: -10, time: 12, bunker: true },
}
const browser = await launchQaBrowser({ width: 320, height: 180, args: ['--autoplay-policy=no-user-gesture-required'] }), errors = []
let failed = false
try {
  const page = await browser.newPage()
  page.on('pageerror', (error) => errors.push(`PAGE ${error.message}`))
  page.on('console', (message) => { if (['error', 'warn', 'warning'].includes(message.type()) && /audio|worker|sound/i.test(message.text())) errors.push(message.text().slice(0, 400)) })
  await page.goto(process.env.SOUND_URL ?? 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 180000 })
  const bank = await page.evaluate(async () => {
    const { engine, G, audio } = window.__archon
    engine.ready = false
    G().set({ settings: { ...G().settings, quality: 'low', noShake: true } })
    engine.applyQuality()
    engine.newGame(G().character)
    audio.init()
    const started = performance.now()
    let worst = 0, last = started
    while (audio.bank && audio.bank.size < 40 && performance.now() - started < 20000) { await new Promise((done) => setTimeout(done, 4)); const now = performance.now(); worst = Math.max(worst, now - last); last = now }
    await audio.ctx.resume()
    return { context: audio.ctx.state, rate: audio.ctx.sampleRate, sounds: audio.bank?.size ?? 0, ready: Math.round(performance.now() - started), worst: Math.round(worst) }
  })
  console.log('банк:', JSON.stringify(bank))
  if (bank.sounds < 40 || bank.context !== 'running') failed = true
  for (const [name, view] of Object.entries(PLACES)) {
    const result = await page.evaluate(async (view) => {
      const { engine, G, X, audio } = window.__archon
      G().set({ flags: { ...G().flags, bunker_mode: view.bunker === true, tut_done: true } })
      engine.reset({ x: view.x, z: view.z, y: view.y ?? 0, yaw: 0, pitch: 0 }, {})
      G().set({ intro: false, locked: true, paused: false, time: view.time })
      const { worldPipeline } = engine, { renderer } = X, draw = renderer.render
      engine.worldPipeline = undefined; renderer.render = () => {}
      for (let i = 0; i < 30; i++) engine.fixedStep(1 / 60)
      const wait = (ms) => new Promise((done) => setTimeout(done, ms))
      for (let i = 0; i < 40; i++) { engine.render(0.05, 1, false); await wait(20) }
      const ear = audio.ctx.createAnalyser(), data = new Float32Array(ear.fftSize = 8192)
      audio.master.connect(ear)
      const loud = async (play, ms) => { play(); let peak = 0; for (let t = 0; t < ms; t += 40) { await wait(40); ear.getFloatTimeDomainData(data); for (const v of data) peak = Math.max(peak, Math.abs(v)) } return +peak.toFixed(3) }
      const point = X.camera.position.clone(); point.x += 4
      const far = X.camera.position.clone(); far.x += 90
      const out = {
        land: audio.state.land, space: audio.space.current, beds: Object.keys(audio.beds),
        quiet: await loud(() => {}, 400),
        step: await loud(() => audio.footstep({ dunes: 'sand', salt: 'salt', deadwood: 'litter', craters: 'ash' }[audio.state.land] ?? 'dust'), 400),
        shot: await loud(() => audio.shot('rifle', null), 700),
        metal: await loud(() => audio.impact(point, 'metal'), 600),
        farShot: await loud(() => audio.shot('rifle', far), 900),
        blast: await loud(() => audio.explosion(point), 900),
      }
      audio.master.disconnect(ear)
      renderer.render = draw; engine.worldPipeline = worldPipeline
      return out
    }, view)
    console.log(`${name}:`, JSON.stringify(result))
    if (name === 'bunker' ? !['room', 'hall'].includes(result.space) : result.land !== name) { failed = true; console.log('  ОШИБКА: звук не заметил, где стоит игрок') }
    if (!(result.shot > result.quiet && result.shot > result.farShot && result.step < result.shot) || Object.values(result).some((v) => Number.isNaN(v))) { failed = true; console.log('  ОШИБКА: громкости идут не в том порядке') }
  }
} finally {
  if (errors.length) { failed = true; console.log(errors.slice(0, 6).join('\n')) }
  await browser.close()
}
console.log(failed ? 'SOUND QA FAILED' : 'SOUND QA OK')
process.exitCode = failed ? 1 : 0
