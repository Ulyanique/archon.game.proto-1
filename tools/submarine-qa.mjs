// Chromium: подлодка в мире за флагом ?submarine=1 — появление на стоянке, подход вплавь,
// посадка по подсказке, погружение, продувка, ход, выход в воду.
// node tools/submarine-qa.mjs [outDir]; SHOT_URL — адрес игры (по умолчанию dev-сервер 5173).
// Состояние лодки читается из строки HUD, которую видит игрок; тело смотрится напрямую только для диагностики.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/submarine')
mkdirSync(out, { recursive: true })
const libs = join(tmpdir(), 'al2023', 'lib')
if (!existsSync(join(libs, 'libnspr4.so'))) {
  const { inflate } = await import(new URL('./lambdafs.js', import.meta.resolve('@sparticuz/chromium')).href)
  await inflate(join(process.cwd(), 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'))
}
process.env.LD_LIBRARY_PATH = [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')
process.env.FONTCONFIG_PATH ??= join(tmpdir(), 'fonts')

const { HARBORS } = await import('../src/engine/harbor/layout.ts')
const { subBerth } = await import('../src/engine/vehicles/submarine/config.ts')
const { SEA_LEVEL } = await import('../src/engine/geography/region.ts')
const h = HARBORS[0]
const sb = subBerth()

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-dev-shm-usage', '--disable-extensions', '--renderer-process-limit=1'],
  defaultViewport: { width: 1024, height: 640, deviceScaleFactor: 1 },
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600_000,
})
const report = { errors: [], steps: {} }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// Кадры в headless-Chromium идут медленно: ждём условие, а не фиксированное время.
async function until(fn, ms = 15000) {
  const end = Date.now() + ms
  let v = await fn()
  while (!v && Date.now() < end) {
    await wait(250)
    v = await fn()
  }
  return v
}

try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text())
  })
  const url = process.env.SHOT_URL ?? 'http://127.0.0.1:5173/?submarine=1'
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 120000 })
  await page.waitForFunction(() => window.__archon?.engine?.ready, { timeout: 120000 })
  const { capturePointerForQA } = await import('./browser-session.mjs')
  await capturePointerForQA(page)

  // Диагностика тела подлодки: y, масса, контакты. Не часть проверки HUD.
  const bodyState = () =>
    page.evaluate(() => {
      const { X } = window.__archon
      for (const [handle, o] of X.phys.owners) {
        if (o.part !== 'submarine') continue
        const b = X.phys.world.getCollider(handle)?.parent()
        if (!b) return null
        const t = b.translation(),
          v = b.linvel()
        const contacts = []
        for (let k = 0; k < b.numColliders(); k++) {
          X.phys.world.contactPairsWith(b.collider(k), (other) => {
            const oo = X.phys.owners.get(other.handle)
            const rec = { kind: oo?.kind ?? 'none', part: oo?.part ?? null, own: k }
            X.phys.world.contactPair(b.collider(k), other, (m) => {
              rec.n = m.numContacts()
              if (rec.n > 0) rec.p = m.contactPoint(0)
              rec.normal = m.normal()
            })
            contacts.push(rec)
          })
        }
        // Зазор: низ корпуса (радиус 1.2 м от центра) минус самая высокая точка рельефа под ним.
        const V = X.camera.position.constructor
        let top = -1e9
        for (let dz = -4.5; dz <= 4.5; dz += 0.5)
          for (let dx = -1.2; dx <= 1.2; dx += 0.3) {
            const hit = X.phys.raycast(new V(t.x + dx, t.y + 30, t.z + dz), new V(0, -1, 0), 80, null, (c) => X.phys.owners.get(c.handle)?.part !== 'submarine')
            if (hit) top = Math.max(top, t.y + 30 - hit.dist)
          }
        const clearance = +(t.y - 1.2 - top).toFixed(2)
        const w = b.angvel()
        return { y: +t.y.toFixed(2), vy: +v.y.toFixed(3), mass: Math.round(b.mass()), clearance, lin: [v.x, v.y, v.z].map((n) => +n.toFixed(3)), ang: [w.x, w.y, w.z].map((n) => +n.toFixed(3)), contacts }
      }
      return null
    })

  // Появление: игрок на причале подгружает чанки; тело подлодки должно появиться на своей стоянке.
  report.steps.spawn = await page.evaluate(
    ({ x, y, z }) => {
      const { engine, X, G } = window.__archon
      engine.reset({ x, y, z, yaw: Math.PI / 2, pitch: 0 }, {})
      G().set({ intro: false, locked: true, paused: false, time: 12 })
      const has = () => [...X.phys.owners.values()].some((o) => o.part === 'submarine')
      let frames = 0
      for (; frames < 900 && !has(); frames++) {
        engine.fixedStep(1 / 60)
        X.world.update(X.player.pos.x, X.player.pos.z, 1)
      }
      return { spawned: has(), frames, interactable: X.interactables.some((i) => i.id === 'submarine:harbor') }
    },
    { x: h.x + 14, y: h.y + 1.5, z: h.z },
  )
  assert.ok(report.steps.spawn.spawned, 'подлодка не появилась на стоянке')
  assert.ok(report.steps.spawn.interactable, 'у подлодки нет интерактива')
  // Сразу после появления держим подлодку на воде; стоянка 50 м от причала.
  // Корпус не касается дна: зазор до рельефа под ним > 0.3 м, и на катер он не опирается.
  report.steps.spawn.body = await until(async () => {
    const b = await bodyState()
    return b && b.clearance > 0.3 && !b.contacts.some((c) => c.part === 'boat') ? b : null
  }, 60000)
  report.steps.spawn.last = await bodyState()
  // Подход вплавь к борту со стороны берега и посадка клавишей E по подсказке.
  await page.evaluate(
    ({ x, y, z }) => {
      const { engine, X, G } = window.__archon
      engine.reset({ x, y, z, yaw: -Math.PI / 2, pitch: 0 }, {})
      G().set({ intro: false, locked: true, paused: false })
      for (let i = 0; i < 300; i++) {
        engine.fixedStep(1 / 60)
        X.world.update(X.player.pos.x, X.player.pos.z, 1)
      }
    },
    { x: sb.x - 2.2, y: SEA_LEVEL + 1.0, z: sb.z },
  )
  // Смотрим на люк: интерактив берётся только в конусе взгляда (как у игрока).
  await page.evaluate(() => {
    const { X, engine } = window.__archon
    const i = X.interactables.find((q) => q.id === 'submarine:harbor')
    const t = i.pos(),
      c = X.camera.position
    const dx = t.x - c.x,
      dy = t.y - c.y,
      dz = t.z - c.z,
      len = Math.hypot(dx, dy, dz)
    X.player.yaw = Math.atan2(-dx, -dz)
    X.player.pitch = Math.asin(dy / len)
    for (let k = 0; k < 10; k++) engine.fixedStep(1 / 60)
  })
  // Нажимаем E, когда игра сама показала подсказку: кадры в headless медленные.
  report.steps.prompt = await until(() => page.evaluate(() => window.__archon.engine.cur?.prompt ?? null), 30000)
  assert.ok(report.steps.prompt, 'подсказка подлодки не появилась')
  await page.keyboard.press('KeyE')

  // Продвижение симуляции шагами по 1/60 с (как в boat-qa): в headless кадры медленные, часы не годятся.
  const sim = (n) => page.evaluate((n) => { const { engine } = window.__archon; for (let i = 0; i < n; i++) engine.fixedStep(1 / 60) }, n)
  // Скорость тела (м/с) напрямую: внутри sim() HUD не обновляется, кадры не идут.
  const bodySpeed = async () => {
    const b = await bodyState()
    return b ? Math.hypot(b.lin[0], b.lin[1], b.lin[2]) : 99
  }
  const hudText = () => page.evaluate(() => window.__archon.G().hudMsg?.match(/^ПОДЛОДКА.*/)?.[0] ?? null)
  // Состояние читаем из строки HUD, которую видит игрок (глубина, скорость, балласт).
  const sample = async () => {
    const hud = (await hudText()) ?? ''
    const num = (re) => {
      const m = hud.match(re)
      return m ? Number(m[1]) : null
    }
    return {
      depth: num(/глубина (-?[\d.]+) м/),
      speed: num(/скорость (\d+) км\/ч/),
      ballast: num(/балласт (\d+)%/),
      hud,
    }
  }
  report.steps.boarded = { hud: await until(hudText, 15000) }
  assert.ok(report.steps.boarded.hud, 'после E HUD подлодки не появился')
  await page.screenshot({ path: join(out, '1-boarded.png') })

  // Погружение: Space набирает балласт, пока глубина не вырастет.
  const s0 = await sample()
  report.steps.bodyBefore = await bodyState()
  await page.keyboard.down('Space')
  await sim(900)
  await page.keyboard.up('Space')
  await until(async () => ((await sample()).depth ?? 0) > (s0.depth ?? 0) + 0.5, 30000)
  const s1 = await sample()
  report.steps.dive = { before: s0, after: s1, body: await bodyState() }
  await page.screenshot({ path: join(out, '2-dive.png') })
  assert.ok((s1.depth ?? 0) > (s0.depth ?? 0) + 0.5 && s1.ballast > 0, `подлодка не ушла вниз: ${s0.depth} → ${s1.depth}`)

  // Продувка: Ctrl возвращает к поверхности.
  await page.keyboard.down('ControlLeft')
  await sim(900)
  await page.keyboard.up('ControlLeft')
  await until(async () => ((await sample()).depth ?? 99) < (s1.depth ?? 0) - 0.5, 30000)
  const s2 = await sample()
  report.steps.blow = { after: s2 }
  assert.ok((s2.depth ?? 99) < (s1.depth ?? 0) - 0.5, `продувка не подняла подлодку: ${s1.depth} → ${s2.depth}`)

  // Ход: W разгоняет.
  await page.keyboard.down('KeyW')
  for (let i = 0; i < 20 && (await bodySpeed()) < 1.1; i++) await sim(60)
  // HUD догоняет кадрами: ждём его значение, а не фиксированную паузу.
  await until(async () => ((await sample()).speed ?? 0) >= 4, 30000)
  const s3 = await sample()
  report.steps.throttleProbe = { body: await bodyState(), player: await page.evaluate(() => { const { X, G } = window.__archon; return { dead: X.player.dead, air: X.player.air, drownT: X.player.drownT, hp: X.player.hp, screen: G().screen, pos: X.player.pos.toArray() } }) }
  await page.keyboard.up('KeyW')
  report.steps.drive = { before: s2, after: s3 }
  await page.screenshot({ path: join(out, '3-drive.png') })
  assert.ok((s3.speed ?? 0) >= 4, `подлодка не набрала ход: ${s3.speed} км/ч`)

  // Выход в воду у борта: только на малом ходу.
  for (let i = 0; i < 40 && (await bodySpeed()) >= 0.9; i++) await sim(120)
  await wait(400)
  assert.ok((await bodySpeed()) < 0.9, 'подлодка не остановилась перед выходом')
  await page.keyboard.press('KeyE')
  await wait(300)
  report.steps.exit = {
    hud: await until(async () => (await hudText()) === null, 15000),
    notes: await page.evaluate(() => (window.__archon.G().notes ?? []).slice(-3).map((n) => n.text)),
    body: await bodyState(),
    player: await page.evaluate(() => window.__archon.X.player.pos.toArray()),
  }
  assert.equal(report.steps.exit.hud, true, `HUD не исчез после выхода: ${report.steps.exit.notes.join(' | ')}`)
  await page.screenshot({ path: join(out, '4-exit.png') })

  report.ok = report.errors.length === 0
} catch (e) {
  report.failure = String(e?.message ?? e)
  throw e
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  await browser.close()
}
if (report.errors.length) {
  console.error('SUBMARINE QA: ошибки страницы', report.errors)
  process.exit(1)
}
console.log('SUBMARINE QA OK')
