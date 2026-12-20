// Chromium: непрерывный маршрут от появления до генераторной без телепортации.
// node tools/arrival-route-qa.mjs [outDir]; SHOT_URL — адрес preview.
import puppeteer from 'puppeteer-core'
import chromium from '@sparticuz/chromium'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const out = resolve(process.argv[2] ?? 'preview/arrival-route')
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
const report = { errors: [], checkpoints: [], legs: [] }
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
  await page.evaluate(() => {
    const { engine, G } = window.__archon
    engine.ready = false
    engine.newGame(G().character)
    G().set({ intro: false, paused: false, locked: true })
    for (let i = 0; i < 60; i++) engine.fixedStep(1 / 60)
  })
  const { capturePointerForQA, drainChunkActivations } = await import('./browser-session.mjs')
  await drainChunkActivations(page)
  await capturePointerForQA(page)
  const shot = async (name) => {
    const state = await page.evaluate(() => {
      const { engine, G, X } = window.__archon
      engine.hudT = 0
      engine.interactT = 0
      engine.render(1 / 60, 1, false)
      return {
        pos: X.player.pos.toArray(),
        yaw: X.player.yaw,
        pitch: X.player.pitch,
        grounded: X.player.grounded,
        prompt: G().interactPrompt,
        flags: G().flags,
        money: G().money,
        quests: G().quests,
        actors: X.actors.filter((a) => a.npcId).map((a) => ({ npc: a.npcId, pos: a.pos.toArray() })),
        mega: X.mega.built.size,
      }
    })
    report.checkpoints.push({ name, ...state })
    await page.screenshot({ path: join(out, name + '.png') })
    console.log(name, JSON.stringify(state))
  }
  const walk = async (x, z, stop = 0.2, expectBlocked = false) => {
    await page.keyboard.down('KeyW')
    let reached = false,
      last
    try {
      last = await page.evaluate(
        ({ x, z, stop }) => {
          const { engine, G, X } = window.__archon,
            p = X.player
          G().set({ locked: true, paused: false })
          const start = p.pos.toArray(),
            trail = []
          let reached = false,
            stuck = false,
            prior = Infinity
          for (let frame = 0; frame < 2400; frame++) {
            const dx = x - p.pos.x,
              dz = z - p.pos.z,
              d = Math.hypot(dx, dz)
            if (d <= stop) {
              reached = true
              break
            }
            p.yaw = Math.atan2(-dx, -dz)
            p.pitch = 0
            engine.fixedStep(1 / 60)
            engine.chunkActivations.update(4)
            if (frame % 60 === 59) {
              trail.push(p.pos.toArray())
              if (Math.abs(d - prior) < 0.03) {
                stuck = true
                break
              }
              prior = d
            }
          }
          return {
            goal: [x, z],
            start,
            end: p.pos.toArray(),
            reached,
            stuck,
            trail,
            hp: G().hp,
          }
        },
        { x, z, stop },
      )
      reached = last.reached
      last.expectBlocked = expectBlocked
      report.legs.push(last)
    } finally {
      await page.keyboard.up('KeyW')
    }
    if (!reached && !expectBlocked) {
      await shot('blocked-' + report.legs.length)
      throw Error('Маршрут заблокирован ' + JSON.stringify(last))
    }
    return last
  }
  const use = async (id) => {
    const result = await page.evaluate((id) => {
      const { engine, G, X } = window.__archon,
        p = X.player
      const it = X.interactables.find((i) => i.id === id)
      if (!it) throw Error('Нет взаимодействия ' + id)
      const target = it.pos().clone(),
        dx = target.x - p.pos.x,
        dz = target.z - p.pos.z,
        dy = target.y - (p.pos.y + 0.7)
      p.yaw = Math.atan2(-dx, -dz)
      p.pitch = Math.atan2(dy, Math.hypot(dx, dz))
      engine.interactT = 0
      engine.render(1, 1, false)
      return {
        id,
        target: target.toArray(),
        prompt: G().interactPrompt,
        expected: it.prompt(),
        pos: p.pos.toArray(),
      }
    }, id)
    await shot('use-' + id.replaceAll(':', '-'))
    assert.equal(result.prompt, '[E] ' + result.expected, JSON.stringify(result))
    await page.keyboard.press('KeyE')
  }
  const click = async (text) => {
    await page.waitForFunction(
      (text) => [...document.querySelectorAll('button')].some((b) => b.textContent.includes(text)),
      {},
      text,
    )
    await page.evaluate((text) => {
      const b = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text))
      if (!b || b.disabled) throw Error('Нет активной кнопки ' + text)
      b.click()
    }, text)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)))
  }
  await shot('spawn')
  const spawnY = await page.evaluate(() => window.__archon.X.player.pos.y)
  assert.ok(spawnY > 7.0, `Старт новой игры должен быть на 3-м этаже дома игрока: y=${spawnY}`)

  // Панорамный взгляд из центра комнаты на диван, прихожую, входную дверь и личный ящик.
  await walk(-20.8, 25.0)
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = Math.PI - 0.35
    p.pitch = -0.06
  })
  await shot('home-living')

  // Взгляд на спальную зону: кровать с изголовьем, бра, будильник, рундук, стеллаж и шкаф с чемоданом.
  await walk(-21.6, 27.6)
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = -0.58
    p.pitch = -0.05
  })
  await shot('home-bedroom')

  // Проверка квартирного выключателя: он гасит обе потолочные лампы именно этой квартиры.
  await walk(-23.0, 28.85)
  await use('home:switch')
  assert.equal(await page.evaluate(() => window.__archon.G().flags.home_lights_off), true, 'выключатель квартиры гасит верхний свет')
  await shot('home-lights-off')
  await use('home:switch')
  assert.equal(await page.evaluate(() => window.__archon.G().flags.home_lights_off), false, 'выключатель возвращает свет')

  // Взгляд в упор на диван, схему сектора, радиоприёмник с наушниками и уголок напарника.
  await walk(-21.2, 28.4)
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = Math.PI + 0.52
    p.pitch = -0.08
  })
  await shot('home-sofa')
  // Радиоприёмник циклически переключает четыре рабочих режима; оставить видимым огонёк шкалы.
  await walk(-19.35, 29.55)
  await use('home:radio')
  assert.equal(await page.evaluate(() => window.__archon.G().flags['home:radio']), 1, 'радио включается на Маяк «Приёмной-9»')
  await shot('home-radio')
  await use('home:radio')
  await use('home:radio')
  assert.equal(await page.evaluate(() => window.__archon.G().flags['home:radio']), 3, 'радио переключает метеосводку и восточную несущую')
  await use('home:radio')
  assert.equal(await page.evaluate(() => window.__archon.G().flags['home:radio']), 0, 'радио выключается четвёртым нажатием')

  const waitDoorAnim = async (frames = 85) => {
    await page.evaluate((frames) => {
      const { engine } = window.__archon
      for (let i = 0; i < frames; i++) engine.fixedStep(1 / 60)
    }, frames)
  }

  // Осмотр ордера постоя №3-В на обеденном столе квартиры по E и закрытие по Escape.
  await walk(-21.05, 26.4)
  await use('home:order')
  await page.waitForFunction(() => window.__archon.G().terminal?.id === 'home_order')
  await shot('home-order')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__archon.G().terminal)

  // Открытие межкомнатной двери санузла по E и визуальная проверка интерьера санузла.
  await walk(-20.9, 24.9)
  await walk(-23.08, 24.9)
  await use('d:hub:entry:residential:apt3-bath')
  await waitDoorAnim()
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = 0.08
    p.pitch = -0.1
  })
  await shot('home-bathroom')
  // Capture the running water stream as well as the fixture: exercise the same persistent switch action.
  await page.evaluate(() => {
    const { X, G } = window.__archon
    const shower = X.interactables.find((i) => i.id === 'home:shower')
    if (!shower) throw new Error('Нет интерактива домашнего душа')
    shower.act()
    if (G().flags.home_shower_on !== true) throw new Error('Душ не включился')
  })
  await shot('home-bathroom-shower-on')
  await page.evaluate(() => {
    const { X, G } = window.__archon
    X.interactables.find((i) => i.id === 'home:shower')?.act()
    if (G().flags.home_shower_on !== false) throw new Error('Душ не выключился')
  })

  // Переход в прихожую и выход через входную дверь Квартиры №3 на лестничную площадку подъезда.
  await walk(-20.9, 24.9)
  await walk(-20.9, 28.4)
  await walk(-23.15, 29.8)
  const closedAptDoor = await walk(-25.4, 29.8, 0.2, true)
  assert.ok(!closedAptDoor.reached && closedAptDoor.stuck && closedAptDoor.end[0] > -24.1, 'Закрытая входная дверь квартиры должна удерживать капсулу')
  await walk(-23.25, 29.8)
  await use('d:hub:entry:residential:apt3')
  await waitDoorAnim()
  await walk(-25.65, 29.65)
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = -Math.PI / 2 + 0.14
    p.pitch = -0.04
  })
  await shot('home-doorway')
  // Закрываем за собой входную дверь квартиры и проверяем вид подъездной площадки снаружи.
  await use('d:hub:entry:residential:apt3')
  await waitDoorAnim()
  await walk(-26.15, 28.85)
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = -Math.PI / 2 - 0.24
    p.pitch = -0.03
  })
  await shot('home-door-closed')
  // Stair-rail QA: inspect the rebuilt balustrade joints from the third-floor edge of the opening.
  await walk(-26.12, 27.6)
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = Math.PI / 2
    p.pitch = -0.62
  })
  await shot('stairwell-overlook')

  // Спуск пешком с 3-го этажа по обоим маршам и выход из жилблока во двор.
  await walk(-27.5, 29.9)
  await walk(-27.5, 25.2)
  const floor2Y = await page.evaluate(() => window.__archon.X.player.pos.y)
  assert.ok(floor2Y > 3.8 && floor2Y < 4.5, `Промежуточный 2-й этаж на спуске: y=${floor2Y}`)
  await walk(-25.8, 24.4)
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = -Math.PI / 2 - 0.15
    p.pitch = -0.04
  })
  await shot('f2-landing')
  await walk(-27.5, 24.8)
  await walk(-29.0, 25.0)
  await walk(-29.0, 29.2)
  await walk(-22.4, 26.1)
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = -2.3
    p.pitch = -0.04
  })
  await shot('f1-lobby')
  await walk(-24.0, 29.5)
  await walk(-24.0, 33.2)
  const groundY = await page.evaluate(() => window.__archon.X.player.pos.y)
  assert.ok(groundY < 1.5, `Спуск из жилблока во двор завершён: y=${groundY}`)
  await page.evaluate(() => {
    const p = window.__archon.X.player
    p.yaw = -0.38
    p.pitch = -0.04
  })
  await shot('residential-exit')

  // Подход изнутри к южным воротам: закрытые створки останавливают капсулу.
  await walk(-10, 35)
  await walk(0, 46)
  const closed = await walk(0, 52, 0.2, true)
  assert.ok(!closed.reached && closed.stuck && closed.end[2] < 50, 'Закрытые ворота должны останавливать капсулу изнутри')
  await shot('gate-closed')

  // Вызов сержанта Болларда по переговорному щитку у ворот по E и открытие створок.
  await walk(4.8, 48.5)
  await use('hub:gate:intercom')
  assert.equal(await page.evaluate(() => window.__archon.G().flags.tut_talk), true, 'Разговор по E засчитывает обучение')
  await click('Вот 50 кредитов за формальности.')
  await click('Хорошо.')
  assert.equal(await page.evaluate(() => window.__archon.G().flags.gate_open), true)
  await walk(0, 47)
  await walk(0, 53)
  await walk(0, 46)
  await shot('inside-gate')
  await walk(0, 32)
  await walk(0, 10)
  await shot('square')
  await walk(-3, 7)
  await walk(-8, 20.4)
  await walk(-14.2, 18.2)
  await use('talk:npc:oskar')
  await click('Покажите товар.')
  await page.waitForFunction(() => !!window.__archon.G().shop)
  await shot('market-shop')
  await click('Закрыть (Esc)')
  await walk(-14, 21.8)
  await walk(-8, 21.8)
  await walk(-3, 7)
  await walk(7, -3)
  await walk(22, -9)
  await shot('workshop-entry')
  await walk(22, -12.2)
  await use('talk:npc:talia')
  await click('Давайте вместе посмотрим.')
  await click('Пойду искать.')
  await walk(21.5, -15)
  const terminal = await page.evaluate(
    () =>
      window.__archon.X.interactables.find(
        (i) => i.kind === 'terminal' && Math.hypot(i.pos().x - 19.5, i.pos().z + 17.4) < 1,
      )?.id,
  )
  assert.ok(terminal, 'Нет терминала генераторной')
  await use(terminal)
  await page.waitForFunction(() => window.__archon.G().terminal?.id === 'gen')
  // Tab и Space не должны перехватываться глобальными игровыми биндами.
  const firstEntry = await page.waitForSelector('button::-p-text(Текущие параметры)')
  await firstEntry.focus()
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement?.textContent.trim()), '▸ Предупреждение системы')
  assert.equal(await page.evaluate(() => window.__archon.G().menu), null)
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.__archon.G().quests.main_power?.stage === 'found')
  const logCount = await page.evaluate(() => window.__archon.G().quests.main_power.log.length)
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(() => window.__archon.G().quests.main_power.log.length), logCount, 'Чтение записи идемпотентно')
  await shot('generator-terminal')
  assert.equal(await page.evaluate(() => window.__archon.G().quests.main_power?.stage), 'found')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__archon.G().terminal)
  await walk(24.4, -14.4)
  const generator = await page.evaluate(
    () => window.__archon.X.interactables.find((i) => i.prompt() === 'Осмотреть генератор')?.id,
  )
  assert.ok(generator, 'Нет взаимодействия с генератором')
  await use(generator)
  assert.equal(await page.evaluate(() => window.__archon.G().flags.gen_checked), true)
  await shot('generator-inspected')
  await walk(22, -14.4)
  await walk(22, -9)
  await walk(22, -7)
  await shot('workshop-exit')
  assert.ok(
    report.legs.every((l) => l.hp > 0),
    'Маршрут должен проходиться живым',
  )
  assert.ok(
    report.checkpoints.every((c) => c.mega === 0),
    'В стартовой пустыне не должно быть небоскрёбов',
  )
  assert.deepEqual(report.errors, [])
  console.log('ARRIVAL ROUTE OK: непрерывная ходьба, Боллард/E, ворота, площадь, Оскар/E/магазин, Талия/E, терминал/E')
} catch (e) {
  report.failure = String(e)
  throw e
} finally {
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  await browser.close()
}
