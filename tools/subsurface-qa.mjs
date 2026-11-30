import { PNG } from 'pngjs'
// Chromium: одна непрерывная пешеходная траектория от склона до забоя и обратно.
// node --import tsx tools/subsurface-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/subsurface')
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
    '--disable-accelerated-2d-canvas',
    '--js-flags=--max-old-space-size=768',
    '--renderer-process-limit=1',
  ],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})

const { MINE, mineSections } = await import('../src/engine/subsurface/layout.ts')
const { MINE_SURVEY } = await import('../src/game/data/mine-survey.ts')
const { heightAt } = await import('../src/engine/terrain/height.ts')
const { capturePointerForQA } = await import('./browser-session.mjs')
const report = {
  errors: [],
  states: [],
  ticks: 0,
  setups: 1,
  isolation: 'Без враждебных NPC: геометрия/движение/сохранения, не боевой тест',
}
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  await page.goto(process.env.SHOT_URL ?? 'http://127.0.0.1:4173/', {
    waitUntil: 'networkidle2',
    timeout: 120000,
  })
  await page.waitForFunction(() => window.__archon?.engine?.ready, {
    timeout: 120000,
  })
  await page.evaluate(
    ({ x, z, y }) => {
      const { engine, G } = window.__archon
      engine.ready = false
      engine.newGame(G().character)
      // Controlled engineering route, not an unarmed combat challenge. Keep the game's
      // normal chunk activation/physics; remove hostile actors in this QA fixture only.
      const world = window.__archon.X.world,
        activate = world.onActivate
      world.onActivate = (c) => {
        activate(c)
        const X = window.__archon.X
        for (const a of X.actors) if (a.kind === 'enemy') a.dispose()
        X.actors = X.actors.filter((a) => a.kind !== 'enemy')
      }
      engine.reset({ x, z, y, yaw: 0, pitch: 0 }, {})
      G().set({ intro: false, locked: true, paused: false, time: 12 })
      for (let i = 0; i < 100; i++) window.__archon.X.world.update(x, z, 1)
      for (let i = 0; i < 60; i++) engine.fixedStep(1 / 60)
      window.__archon.X.player.flash = true
    },
    { x: MINE.x, z: MINE.z + 8, y: heightAt(MINE.x, MINE.z + 8) },
  )
  await capturePointerForQA(page)
  async function shot(name, pitch = -0.03, yawOffset = 0) {
    const state = await page.evaluate(
      ({ pitch, yawOffset }) => {
        const { engine, X, G } = window.__archon,
          P = X.player
        const yaw = P.yaw
        P.pitch = pitch
        P.yaw += yawOffset
        for (let i = 0; i < 4; i++) engine.render(0.1, 1, false)
        const result = {
          pos: P.pos.toArray(),
          sky: X.atmo.dome.visible,
          sun: X.atmo.sun.intensity,
          indoor: engine.isIndoor(),
          flash: engine.flash.intensity,
          grounded: P.grounded,
          hp: G().hp,
          dead: P.dead,
          lamps: engine.assigned.map((a) => ({ x: a.x, y: a.y, z: a.z, circuit: a.circuit })),
          power: G().flags['mine:face-power'],
          gameHour: G().time,
          survey: G().quests.side_mine,
          record: G().flags['mine:record'],
          xp: G().character.xp,
        }
        P.yaw = yaw
        return result
      },
      { pitch, yawOffset },
    )
    const metrics = await page.metrics()
    state.heapMiB = Math.round(metrics.JSHeapUsedSize / 1048576)
    report.states.push({ name, ...state })
    await page.screenshot({ path: join(out, name + '.png') })
    console.log(name, JSON.stringify(state))
    return state
  }
  async function walk(route) {
    await page.keyboard.down('KeyW')
    let totalTicks = 0,
      result
    // Yield between ~32 m batches: real frames can release transient WASM wrappers,
    // WebAudio nodes and UI tasks. A single 10k-step JS task is not a real browser frame.
    for (let offset = 0; offset < route.length; offset += 16) {
      result = await page.evaluate(
        (route) => {
          const { engine, X, G } = window.__archon,
            P = X.player
          let ticks = 0,
            minHp = G().hp
          for (const s of route) {
            let local = 0
            while (Math.hypot(P.pos.x - s.x, P.pos.z - s.z) > 0.22) {
              if (++local > 240)
                throw Error(`Проход заблокирован на ${s.distance}: ${P.pos.toArray()}; menu=${G().menu},locked=${G().locked}`)
              const dx = s.x - P.pos.x,
                dz = s.z - P.pos.z
              P.yaw = Math.atan2(-dx, -dz)
              engine.fixedStep(1 / 60)
              if (ticks % 12 === 0) X.world.update(P.pos.x, P.pos.z, 1)
              ticks++
              minHp = Math.min(minHp, G().hp)
              if (P.dead)
                throw Error(
                  `Игрок умер: ${JSON.stringify({ pos: P.pos.toArray(), vel: P.vel.toArray(), fall: P.fallV, hp: G().hp, ready: engine.ready, now: X.now, notes: G().notes, actors: X.actors.map((a) => ({ kind: a.kind, pos: a.pos.toArray(), state: a.state })) })}`,
                )
              if (s.distance > 0 && Math.abs(P.pos.y - s.y - 0.95) > 1) throw Error(`Провал/другой этаж ${s.distance}: ${P.pos.toArray()}`)
            }
          }
          return { ticks, minHp, pos: P.pos.toArray() }
        },
        route.slice(offset, offset + 16),
      )
      totalTicks += result.ticks
    }
    result.ticks = totalTicks
    await page.keyboard.up('KeyW')
    report.ticks += result.ticks
    console.log('walk', result)
    return result
  }
  async function focusStation(id) {
    const target = await page.evaluate((id) => {
      const { X } = window.__archon,
        it = X.interactables.find((i) => i.id === 'mine:' + id)
      if (!it) throw new Error('Станция не активирована: ' + id)
      return it.pos().toArray()
    }, id)
    const index = id === 'board' ? MINE_SURVEY.boardSection : id === 'power' ? MINE_SURVEY.powerSection : MINE_SURVEY.recordSection
    const section = mineSections[index]
    await walk([{ ...section, x: section.x + section.nx * (section.half - 2), z: section.z + section.nz * (section.half - 2) }])
    await page.evaluate((target) => {
      const { X, engine } = window.__archon,
        p = X.player
      const dx = target[0] - p.pos.x,
        dz = target[2] - p.pos.z
      p.yaw = Math.atan2(-dx, -dz)
      p.pitch = Math.atan2(target[1] - p.pos.y - 0.7, Math.hypot(dx, dz))
      engine.interactT = 0
      for (let i = 0; i < 4; i++) engine.render(0.1, 1, false)
    }, target)
    const prompt = await page.evaluate(() => window.__archon.G().interactPrompt)
    assert.ok(prompt, 'Нет настоящей подсказки станции ' + id)
    return prompt
  }
  async function closeReader() {
    await page.keyboard.press('Escape')
    await capturePointerForQA(page)
  }
  async function lightState() {
    return page.evaluate(() => {
      const { X, engine } = window.__archon
      const emissive = []
      X.scene.traverse((o) => {
        if (o.name === 'subsurface:faceLamp') emissive.push(o.material.emissiveIntensity)
      })
      return { emissive, assigned: engine.assigned.filter((l) => l.circuit === 'mine-face').length }
    })
  }
  await shot('approach', 0.12)
  await walk(mineSections.slice(0, MINE_SURVEY.boardSection + 1))
  await focusStation('board')
  await page.keyboard.press('KeyE')
  await page.waitForSelector('.paper-reader')
  assert.equal(await page.evaluate(() => window.__archon.G().terminal?.id), 'mine_board')
  await page.screenshot({ path: join(out, 'route-paper.png') })
  await closeReader()
  await walk([mineSections[MINE_SURVEY.boardSection], ...mineSections.slice(MINE_SURVEY.boardSection + 1, 45)])
  let s = await shot('karst-chamber', 0.18, 0.28)
  assert.ok(s.indoor && !s.sky && s.sun === 0, 'Карст не изолирован от дневного неба')
  await walk(mineSections.slice(45, 150))
  await shot('mine-decline', -0.1)
  await walk(mineSections.slice(150, 450))
  s = await shot('deep-level', -0.08)
  assert.equal(s.lamps.filter((l) => l.circuit === 'mine-face').length, 0, 'Обесточенный уклон получает фиктивный свет')
  assert.ok(await page.evaluate(() => window.__archon.engine.saveGame('slot3')))
  const saved = s
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot3')))
  await capturePointerForQA(page)
  s = await shot('deep-loaded', -0.08)
  assert.ok(Math.hypot(...s.pos.map((v, i) => v - saved.pos[i])) < 0.02, 'Загрузка выбрасывает на поверхность/другой этаж')
  await page.evaluate(() => {
    for (let i = 0; i < 30; i++) window.__archon.engine.fixedStep(1 / 60)
  })
  await walk(mineSections.slice(450, MINE_SURVEY.powerSection + 1))
  await focusStation('power')
  await shot('power-cabinet', -0.15, -0.0)
  await page.evaluate(() => {
    window.__archon.X.player.flash = false
  })
  await shot('face-lights-off', 0, Math.PI / 2)
  assert.equal((await lightState()).assigned, 0)
  await focusStation('power')
  await page.keyboard.press('KeyE')
  await shot('face-lights-on', 0, Math.PI / 2)
  assert.ok(
    (await lightState()).assigned > 0 && (await lightState()).emissive.every((v) => v > 2),
    'Щит не включил реальные лампы и диффузоры',
  )
  await focusStation('power')
  await page.keyboard.press('KeyE')
  await shot('face-off-again', 0, Math.PI / 2)
  assert.ok(
    (await lightState()).assigned === 0 && (await lightState()).emissive.every((v) => v === 0),
    'Отключение оставило фиктивный свет',
  )
  assert.ok(await page.evaluate(() => window.__archon.engine.saveGame('slot2')))
  await focusStation('power')
  await page.keyboard.press('KeyE')
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot2')))
  await capturePointerForQA(page)
  s = await shot('power-off-loaded', 0, Math.PI / 2)
  assert.equal(s.power.on, false, 'Загрузка выключенного щита самовольно включает свет')
  assert.equal((await lightState()).assigned, 0)
  await focusStation('power')
  await page.keyboard.press('KeyE')
  await page.evaluate(() => {
    window.__archon.X.player.flash = true
  })
  await walk([mineSections[MINE_SURVEY.powerSection], ...mineSections.slice(MINE_SURVEY.powerSection + 1, MINE_SURVEY.recordSection + 1)])
  await focusStation('record')
  await page.keyboard.press('KeyE')
  await page.waitForSelector('.paper-reader')
  await page.evaluate(() => {
    // A real DOM click on the accessible reader entry, not applyEffects/quest calls.
    const button = [...document.querySelectorAll('.paper-reader button')].find((b) => b.textContent.includes('Скопировать журнал проб'))
    if (!button) throw new Error('Нет кнопки копирования записи')
    button.click()
  })
  await page.screenshot({ path: join(out, 'survey-record-paper.png') })
  const copied = await page.evaluate(() => ({
    quest: window.__archon.G().quests.side_mine,
    record: window.__archon.G().flags['mine:record'],
    xp: window.__archon.G().character.xp,
  }))
  assert.equal(copied.quest.status, 'done')
  assert.ok(copied.record)
  await closeReader()
  await shot('record-pocket', -0.1)
  assert.ok(await page.evaluate(() => window.__archon.engine.saveGame('slot3')))
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot3')))
  await capturePointerForQA(page)
  s = await shot('survey-loaded', 0)
  assert.ok(s.power.on && s.record && s.survey.status === 'done', 'Сейв потерял питание/находку')
  assert.equal(s.xp, copied.xp)
  await focusStation('record')
  await page.keyboard.press('KeyE')
  await page.waitForSelector('.paper-reader')
  await page.evaluate(() =>
    [...document.querySelectorAll('.paper-reader button')].find((b) => b.textContent.includes('Скопировать журнал проб')).click(),
  )
  assert.equal(await page.evaluate(() => window.__archon.G().character.xp), copied.xp, 'Повторное чтение даёт лишний опыт')
  await closeReader()
  await walk([mineSections[MINE_SURVEY.recordSection], ...mineSections.slice(MINE_SURVEY.recordSection + 1, -3)])
  s = await shot('zinc-face', 0.08)
  assert.ok(heightAt(s.pos[0], s.pos[2]) - s.pos[1] > 250, 'Нет глубины забоя')
  // Clock-advance fixture proves exhaustion without waiting nine game-hours.
  // Reload the SAME saved position afterwards; no new route setup or fixture power flags.
  await page.evaluate(() => {
    const { G } = window.__archon
    G().set({ time: G().time + 12 })
  })
  await shot('battery-empty', 0.08)
  assert.ok((await lightState()).assigned === 0 && (await lightState()).emissive.every((v) => v === 0), 'Разряд не погасил свет')
  assert.ok(await page.evaluate(() => window.__archon.engine.loadGame('slot3')))
  await capturePointerForQA(page)
  await walk([mineSections[MINE_SURVEY.recordSection], ...mineSections.slice(MINE_SURVEY.recordSection + 1, -3)])
  await walk([...mineSections].reverse().slice(4, 350))
  await shot('return-uphill', 0.08)
  await walk([...mineSections].reverse().slice(350))
  await walk([{ x: MINE.x, z: MINE.z + 8, y: heightAt(MINE.x, MINE.z + 8), distance: -8 }])
  s = await shot('daylight-return', 0.1, Math.PI)
  assert.ok(s.sky && s.sun > 1 && s.grounded, 'Не восстановились поверхность/атмосфера')
  // Camera-only inspection after the completed route; not another player placement.
  const exterior = await page.evaluate(() => {
    const { X, engine } = window.__archon
    X.camera.position.set(3294, 296, -372)
    X.camera.lookAt(3264, 267, -435)
    if (engine.worldPipeline) engine.worldPipeline.render(1 / 60)
    else X.renderer.render(X.scene, X.camera)
    return X.renderer.domElement.toDataURL().split(',')[1]
  })
  writeFileSync(join(out, 'entrance-overview.png'), Buffer.from(exterior, 'base64'))
  report.inspectionCamera = 'Только камера после возвращения: общий вид входа, не доказательство пути из хаба'
  await page.evaluate(() => window.__archon.G().set({ time: 0 }))
  const night = await shot('night-entrance', 0.1, Math.PI)
  assert.ok(night.sky && night.sun < 0.5, 'На поверхности не восстановилось ночное освещение')
  for (const name of ['karst-chamber', 'mine-decline', 'zinc-face']) {
    const p = PNG.sync.read(readFileSync(join(out, name + '.png'))),
      tones = new Set()
    for (let y = 120; y < 460; y += 3)
      for (let x = 120; x < 900; x += 3) {
        const i = (y * p.width + x) * 4,
          d = p.data
        tones.add(`${d[i] >> 3},${d[i + 1] >> 3},${d[i + 2] >> 3}`)
      }
    assert.ok(tones.size > 40, `Однотонный подземный кадр ${name}: ${tones.size}`)
    report[name + 'Tones'] = tones.size
  }
  assert.deepEqual(report.errors, [])
  console.log(
    'SUBSURFACE BROWSER OK: один старт, маршрут/бумажная карта, непрерывный спуск, щит/off-on/разряд, журнал/награда один раз/save-load, подъём',
  )
} catch (e) {
  report.failure = String(e)
  throw e
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
