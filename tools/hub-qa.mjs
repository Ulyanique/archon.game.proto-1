import { capturePointerForQA } from './browser-session.mjs'
// Приёмная-9: одинаковые камеры до/после, день и вечер.
// node tools/hub-qa.mjs [outDir] [comma-separated-scene-ids]
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { PNG } from 'pngjs'

const out = resolve(process.argv[2] ?? 'preview/hub')
const selected = process.argv[3]?.split(',')
const quality = process.env.SHOT_QUALITY ?? 'medium'
const aoEnabled = process.env.SHOT_AO !== '0'
// Для точного сравнения переносов: без начального игрового шага/отдачи/пыли.
const stable = process.env.SHOT_STABLE === '1'
// Для новых эталонов процедурных локаций; старые world-эталоны не меняем.
const cpuCanvas = process.env.SHOT_CANVAS_CPU === '1'
if (!['low','medium','high','ultra'].includes(quality)) throw new Error('Неизвестный SHOT_QUALITY')
// SHOT_SCENES позволяет тому же стабильному стенду снимать другие сайты.
const allScenes = process.env.SHOT_SCENES ? JSON.parse(readFileSync(process.env.SHOT_SCENES, 'utf8')) : [
  { id:'arrival', eye:[0,1.7,58], target:[0,2.2,35] },
  { id:'ground-entry', eye:[0,1.7,44], target:[-3,.35,28] },
  { id:'ground-crossing', eye:[8,1.7,28], target:[-7,.4,34] },
  { id:'unloading-detail', eye:[-4,1.7,33], target:[-8,.5,29.6] },
  { id:'market-yard', eye:[-3,1.7,28], target:[-13,1,19] },
  { id:'paving-detail', eye:[3.5,1.5,37], target:[1.6,.08,33] },
  { id:'square-east', eye:[10,1.7,13], target:[0,1,-2] },
  { id:'square-center', eye:[4,1.7,7], target:[-2,.25,-2] },
  { id:'square-seating', eye:[10,1.65,8], target:[6.8,.7,5.5] },
  { id:'noticeboard-detail', eye:[4,1.7,4.3], target:[6,1.45,.9] },
  { id:'square-bench-detail', eye:[5.2,1.3,6.9], target:[6.6,.6,9.6] },
  { id:'noticeboard-reverse', eye:[6,1.7,-2.3], target:[6,1.45,.9] },
  { id:'square-night', eye:[10,1.7,13], target:[0,1,-2], time:21 },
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
const baseline = process.env.SHOT_BASELINE
if (baseline) {
  assert.notEqual(out, resolve(baseline), 'Результат не должен перезаписывать эталон')
  assert.ok(stable, 'Для точного сравнения нужен SHOT_STABLE=1')
  const before = JSON.parse(readFileSync(join(baseline, 'report.json'), 'utf8'))
  assert.deepEqual(before.errors, [], 'Эталон содержит ошибки браузера')
  assert.deepEqual(scenes.map(s => s.id), before.scenes.map(s => s.id), 'Для сравнения нужен тот же порядок сцен')
}
const exactMatches = []
mkdirSync(out, { recursive: true })
const libDir = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libDir, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')
const browser = await puppeteer.launch({
  // Skia может выбирать GPU/CPU для Canvas2D-градиентов: даже старый бандл
  // при повторе давал разные concrete-текстуры и разницу PNG в 1/255.
  // Фиксируем только растеризацию Canvas2D в QA; WebGL остаётся настоящим.
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', ...(cpuCanvas ? ['--disable-accelerated-2d-canvas'] : []), '--js-flags=--max-old-space-size=768', '--renderer-process-limit=1'],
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
    if (l === 'Войти в мир' && globalThis.__qaStable) window.__archon.engine.ready = false
  }, label)
  await page.evaluate((value) => { globalThis.__qaStable = value }, stable)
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
  await page.evaluate(({quality, aoEnabled}) => {
    const {G,engine}=window.__archon
    G().settings = {...G().settings,quality}
    if (globalThis.__qaStable) {
      // GTAO создаёт SimplexNoise через Math.random. Фиксируем только его
      // инициализацию, иначе два одинаковых кадра имеют разный dithering AO.
      const random = Math.random
      let seed = 173
      Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
      try { engine.worldPipeline?.configure('low'); engine.applyQuality() }
      finally { Math.random = random }
    } else engine.applyQuality()
    if (engine.worldPipeline?.ao) engine.worldPipeline.ao.enabled = aoEnabled
  }, {quality,aoEnabled})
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
      if (globalThis.__qaStable) {
        p.recoil = 0; p.crouch = false; p.sprint = false; p.aiming = false; p.dead = false; p.held = null
        engine.dust.visible = false
        for (const actor of X.actors) actor.group.visible = false
      }
      // Один синхронный кадр; за dt=1 интерполяция света успевает установиться.
      const renderer=X.renderer, reset=renderer.info.autoReset
      renderer.info.autoReset=false; renderer.info.reset()
      // Даже при фиксированном X.now у ламп есть 6% случайный провал питания.
      // Устраняем его только в стабильном QA-кадре, не меняя код/случайность игры.
      const random = Math.random
      if (globalThis.__qaStable) Math.random = () => 0.5
      try { engine.render(1, 1, true) }
      finally { Math.random = random }
      const frame={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}
      renderer.info.autoReset=reset
      const pipeline=engine.worldPipeline, ao=pipeline?.ao
      return {
        quality:G().settings.quality, pipeline:pipeline?.status,
        ao:ao?{enabled:ao.enabled,width:ao.width,height:ao.height,samples:ao.gtaoMaterial.defines.SAMPLES}:null,
        frame,
        ...s, time: G().time, power: G().flags.power, indoor: engine.isIndoor(),
        assigned: engine.assigned.map((l) => ({ ...l })),
        lights: engine.lamps.filter((l) => l.intensity > 0).map((l) => ({ position: l.position.toArray(), intensity: l.intensity, distance: l.distance })),
        chunks: X.world.chunks.size,
        megaStructures: X.mega.built.size,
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
    if (baseline) {
      const before = PNG.sync.read(readFileSync(join(baseline, `${scene.id}.png`)))
      assert.equal(png.width, before.width)
      assert.equal(png.height, before.height)
      assert.ok(png.data.equals(before.data), `${scene.id}: изменились пиксели сцены`)
      exactMatches.push(scene.id)
    }
    console.log(scene.id, JSON.stringify(info.pixels), '→', path)
    // Строгое A/B: не двигаем камеру, AI, свет или оружие; меняется только AO.
    if (process.env.SHOT_COMPARE_AO === '1' && info.ao?.enabled) {
      await page.evaluate(() => {
        const {engine}=window.__archon
        engine.worldPipeline.ao.enabled=false
        engine.worldPipeline.render(0); engine.renderViewModel()
        engine.worldPipeline.ao.enabled=true
      })
      const noaoPath=join(out,`${scene.id}-noao.png`)
      await page.screenshot({path:noaoPath})
      const noao=PNG.sync.read(readFileSync(noaoPath))
      const difference=(x0,y0,x1,y1)=>{
        let sum=0,changed=0,n=0
        for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
          const i=(y*png.width+x)*4
          const d=(Math.abs(png.data[i]-noao.data[i])+Math.abs(png.data[i+1]-noao.data[i+1])+Math.abs(png.data[i+2]-noao.data[i+2]))/3
          sum+=d;changed+=Number(d>2);n++
        }
        return {meanAbsolute:+(sum/n).toFixed(4),changedPercent:+(100*changed/n).toFixed(2)}
      }
      info.comparison={world:difference(220,180,740,440),lowerRight:difference(700,450,1000,630),upperCenter:difference(350,10,650,100)}
      writeFileSync(join(out,'report.json'),JSON.stringify({viewport:[1024,640],errors,scenes:results},null,2)+'\n')
    }
    if (errors.length) throw new Error(errors.join('\n'))
  }
  if (stable) {
    const canvasTextures = await page.evaluate(async () => {
      const textures = new Set()
      window.__archon.X.scene.traverse((o) => {
        for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
          for (const value of Object.values(m)) if (value?.isTexture && value.image instanceof HTMLCanvasElement) textures.add(value)
        }
      })
      const results = []
      for (const t of textures) {
        const image = t.image, pixels = image.getContext('2d').getImageData(0, 0, image.width, image.height).data
        const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', pixels))].map(b => b.toString(16).padStart(2, '0')).join('')
        results.push({ width: image.width, height: image.height, wrapS: t.wrapS, wrapT: t.wrapT, repeat: t.repeat.toArray(), colorSpace: t.colorSpace, sha256 })
      }
      return results.sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    })
    writeFileSync(join(out, 'canvas-textures.json'), JSON.stringify(canvasTextures, null, 2) + '\n')
    if (baseline) assert.deepEqual(canvasTextures, JSON.parse(readFileSync(join(baseline, 'canvas-textures.json'), 'utf8')), 'Изменились Canvas2D-текстуры')
    console.log('ok canvas:', canvasTextures.length, 'текстур с настоящими пикселями Canvas2D')
  }
  if (baseline) {
    writeFileSync(join(out, 'exact-matches.json'), JSON.stringify(exactMatches, null, 2) + '\n')
    console.log('ok exact:', exactMatches.length, 'попиксельно одинаковых PNG')
  }

  if (process.env.SHOT_LIFECYCLE === '1') {
    const lifecycle=await page.evaluate(() => {
      const {engine,X,G}=window.__archon, pipeline=engine.worldPipeline
      if (pipeline.status!=='active') throw new Error('Для lifecycle QA нужен активный HDR pipeline')
      const states=[]
      const draw=(quality,width=1024,height=640)=>{
        pipeline.configure(quality); pipeline.resize(width,height,1)
        pipeline.render(0);engine.renderViewModel()
        const state={quality,status:pipeline.status,width:pipeline.composer?.readBuffer.width??0,height:pipeline.composer?.readBuffer.height??0,textures:X.renderer.info.memory.textures,geometries:X.renderer.info.memory.geometries}
        states.push(state);return state
      }
      const baseline=draw('medium')
      for(let i=0;i<2;i++){
        draw('low');draw('high',800,500)
        const back=draw('medium')
        if(back.textures!==baseline.textures || back.geometries!==baseline.geometries) throw new Error(`Рост GPU-ресурсов: ${JSON.stringify({baseline,back})}`)
      }
      pipeline.configure(G().settings.quality);engine.resize()
      return states
    })
    writeFileSync(join(out,'report.json'),JSON.stringify({viewport:[1024,640],errors,scenes:results,lifecycle},null,2)+'\n')
    console.log('ok lifecycle: medium → low → high/resize → medium, два цикла без роста textures/geometries')
  }
} finally { await browser.close() }
