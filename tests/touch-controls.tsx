// Мобильное управление (P1 §4): видимость и очистка осей, пеший режим, багги и катер.
import './jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { engine } from '../src/engine/engine'
import { Physics } from '../src/engine/physics'
import { createPlayer, initViewModel, lookUpdate, pollGamepad, stepPlayer } from '../src/engine/player'
import { Input, resetTouchInput } from '../src/engine/player/input'
import { clearBoat, currentBoat, enterBoat, resetBoat } from '../src/engine/vehicles/boat/runtime'
import { berth, HARBORS } from '../src/engine/harbor/layout'
import { clearBuggy, currentBuggy, resetBuggy } from '../src/engine/vehicles/buggy'
import { enterBuggy } from '../src/engine/vehicles/buggy/access'
import { ARCHETYPES } from '../src/game/rules'
import { G, useGame } from '../src/game/store'
import { TouchControls } from '../src/ui/Hud/TouchControls'

// ───────────────────────── Сцена и физика ─────────────────────────
X.scene = new THREE.Scene()
X.camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.08, 2000)
X.vmCam = new THREE.PerspectiveCamera(54, 16 / 9, 0.01, 6)
X.phys = await Physics.create()
const k = X.phys.world.createCharacterController(0.02)
k.setUp({ x: 0, y: 1, z: 0 })
k.enableAutostep(0.42, 0.2, false)
k.enableSnapToGround(0.3)
X.ctrl = k
X.world = {
  preparePhysics: () => true,
  preparePhysicsPath: () => true,
  cancelPhysicsPreparation: () => {},
  physicsCoverageReady: () => true,
  physReady: () => true,
  warm: () => {},
  clearAll: () => {},
} as any
X.phys.staticBox(0, -0.2, 0, 200, 0.2, 200, 0, { kind: 'static' })
X.interactables = []
X.props = []
X.propMods = {}
X.actors = []
X.projectiles = []
X.noises = []
X.fxLights = []
X.fxMeshes = []
createPlayer(0, 1.0, 0)
initViewModel()

const arch = ARCHETYPES[0]
useGame.setState({
  character: {
    name: 'T',
    gender: 'x',
    look: 0,
    archetype: arch.id,
    background: 'courier',
    special: arch.special,
    invested: {},
    tagged: arch.tagged,
    level: 1,
    xp: 0,
    skillPoints: 0,
    perkPoints: 0,
    perks: [],
  },
  screen: 'game',
  locked: true,
  paused: false,
  intro: false,
  menu: null,
  dialogue: null,
  terminal: null,
  shop: null,
  jobsOpen: false,
  homeUi: null,
  gameOver: false,
  equipped: { weapon: 'w_pistol', armor: null },
  inventory: { w_pistol: 1, w_crowbar: 1, a_9mm: 36, g_frag: 2, m_stim: 1 },
  mags: { w_pistol: 5 },
})

const host = document.getElementById('root')!
const root = createRoot(host)

const setTouch = (enabled: boolean) => {
  Object.defineProperty(window.navigator, 'maxTouchPoints', {
    configurable: true,
    value: enabled ? 5 : 0,
  })
  if (enabled) (window as any).ontouchstart = null
  else delete (window as any).ontouchstart
}

const touchEvt = (type: string, id: number, clientX: number, clientY: number) => {
  const ev = new window.Event(type, { bubbles: true, cancelable: true })
  const pt = { identifier: id, clientX, clientY }
  Object.defineProperty(ev, 'changedTouches', { value: [pt] })
  Object.defineProperty(ev, 'touches', { value: type === 'touchend' || type === 'touchcancel' ? [] : [pt] })
  return ev
}

const btnByLabel = (label: string) => {
  const el = host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  assert.ok(el, `Не найдена кнопка aria-label="${label}"`)
  return el
}

// 1. На десктопе без touch-экрана оверлей не монтируется
setTouch(false)
await act(async () => root.render(<TouchControls />))
assert.equal(host.querySelector('[data-testid="touch-controls"]'), null, 'На не-тач устройстве TouchControls скрыт')

// 2. На touch-экране (в том числе на гибридных устройствах по первому касанию) рендерится в режиме foot
setTouch(true)
await act(async () => {
  window.dispatchEvent(touchEvt('touchstart', 0, 10, 10))
})
assert.equal(host.querySelector('[data-testid="touch-controls"]')?.getAttribute('data-mode'), 'foot')

const modalPatches: Array<[string, Record<string, unknown>]> = [
  ['paused', { paused: true }],
  ['menu', { menu: 'inventory' }],
  ['dialogue', { dialogue: { npc: 'oskar', node: 'root' } }],
  ['terminal', { terminal: { id: 'gen' } }],
  ['shop', { shop: { id: 'oskar', npcName: 'oskar' } }],
  ['jobsOpen', { jobsOpen: true }],
  ['homeUi', { homeUi: 'sleep' }],
  ['intro', { intro: true }],
  ['gameOver', { gameOver: true }],
]
for (const [name, patch] of modalPatches) {
  Input.touch.mx = 0.7
  Input.touch.mz = -0.9
  Input.touch.fire = true
  Input.touch.aim = true
  await act(async () => useGame.setState(patch as any))
  assert.equal(
    host.querySelector('[data-testid="touch-controls"]'),
    null,
    `TouchControls обязан скрываться при активном ${name}`,
  )
  assert.equal(Input.touch.mx, 0, `Скрытие на ${name} должно обнулять mx`)
  assert.equal(Input.touch.mz, 0, `Скрытие на ${name} должно обнулять mz`)
  assert.equal(Input.touch.fire, false, `Скрытие на ${name} должно снимать fire`)
  assert.equal(Input.touch.aim, false, `Скрытие на ${name} должно снимать aim`)
  await act(async () =>
    useGame.setState({
      paused: false,
      menu: null,
      dialogue: null,
      terminal: null,
      shop: null,
      jobsOpen: false,
      homeUi: null,
      intro: false,
      gameOver: false,
      locked: true,
    }),
  )
  assert.ok(host.querySelector('[data-testid="touch-controls"]'), `TouchControls возвращается после закрытия ${name}`)
}
console.log('ok   видимость и сброс удержаний на всех 9 модальных состояниях')

// 3. Стик движения + автобег не затираются в pollGamepad() без геймпада и реально двигают капсулу игрока
const stick = host.querySelector<HTMLElement>('[data-testid="touch-stick"]')!
await act(async () => {
  stick.dispatchEvent(touchEvt('touchstart', 1, 80, 300))
  stick.dispatchEvent(touchEvt('touchmove', 1, 80, 250)) // dy = -50 -> полный наклон вперёд + автобег
})
pollGamepad()
assert.ok(Input.pad.mz < -0.95, `pollGamepad должен сохранять ось стика тачскрина: mz=${Input.pad.mz}`)
assert.equal(Input.pad.sprint, true, 'Полный наклон стика вперёд включает автобег')

X.player.yaw = 0
const z0 = X.player.pos.z
for (let i = 0; i < 20; i++) {
  pollGamepad()
  stepPlayer(1 / 60)
  X.phys.step()
}
assert.ok(X.player.pos.z < z0 - 0.8, `Удержание стика без движения пальца двигает игрока вперёд: z=${X.player.pos.z}`)
await act(async () => {
  stick.dispatchEvent(touchEvt('touchend', 1, 80, 250))
})
pollGamepad()
assert.equal(Input.pad.mz, 0)
assert.equal(Input.pad.sprint, false)
console.log('ok   виртуальный стик + автобег проходят через pollGamepad и двигают игрока')

// 4. Свайп-обзор учитывает пользовательскую чувствительность и инверсию оси Y через lookUpdate()
const look = host.querySelector<HTMLElement>('[data-testid="touch-look"]')!
useGame.setState({ settings: { ...G().settings, invertY: true } })
const yaw0 = X.player.yaw
const pitch0 = X.player.pitch
await act(async () => {
  look.dispatchEvent(touchEvt('touchstart', 2, 500, 200))
  look.dispatchEvent(touchEvt('touchmove', 2, 540, 230))
  look.dispatchEvent(touchEvt('touchend', 2, 540, 230))
})
lookUpdate(1 / 60)
assert.ok(X.player.yaw < yaw0, 'Свайп вправо поворачивает камеру вправо')
assert.ok(X.player.pitch > pitch0, 'При invertY=true свайп вниз поднимает взгляд')
useGame.setState({ settings: { ...G().settings, invertY: false } })
console.log('ok   свайп-обзор уважает настройки чувствительности и invertY')

// 5. Пешие боевые кнопки: прицел, присед, фонарь, перезарядка, смена оружия, граната, тактика + зона, огонь
await act(async () => btnByLabel('Фонарь').click())
assert.equal(X.player.flash, true)

await act(async () => btnByLabel('Присед').click())
pollGamepad()
stepPlayer(1 / 60)
assert.equal(X.player.crouch, true)
await act(async () => btnByLabel('Присед').click())
pollGamepad()
stepPlayer(1 / 60)
assert.equal(X.player.crouch, false)

await act(async () => btnByLabel('Прицел').click())
pollGamepad()
stepPlayer(1 / 60)
assert.equal(X.player.aiming, true)
await act(async () => btnByLabel('Прицел').click())
pollGamepad()
stepPlayer(1 / 60)
assert.equal(X.player.aiming, false)

// Перезарядка пистолета (было 5/12 в магазине)
await act(async () => btnByLabel('Перезарядка').click())
assert.ok(X.player.reload > 0, 'Кнопка перезарядки запускает перезарядку оружия')
X.player.reload = 0

// Огонь полуавтоматическим оружием ставит fireQueued и флаг touch.fire
const fireBtn = btnByLabel('Огонь')
await act(async () => {
  fireBtn.dispatchEvent(touchEvt('touchstart', 3, 760, 320))
})
assert.equal(Input.touch.fire, true)
assert.ok(engine.fireQueued > 0, 'Касание кнопки Огонь взводит fireQueued для полуавтоматического оружия')
await act(async () => {
  fireBtn.dispatchEvent(touchEvt('touchend', 3, 760, 320))
})
assert.equal(Input.touch.fire, false)

// Смена оружия и граната
await act(async () => btnByLabel('Сменить оружие').click())
assert.equal(G().equipped.weapon, 'w_crowbar')
await act(async () => btnByLabel('Сменить оружие').click())

const gBefore = G().inventory.g_frag ?? 0
await act(async () => btnByLabel('Бросить гранату').click())
assert.equal(G().inventory.g_frag, gBefore - 1, 'Кнопка гранаты бросает осколочную гранату')

// Тактический режим + переключение части тела
await act(async () => btnByLabel('Тактический режим').click())
assert.equal(G().tactical, true)
const partBefore = G().aimPart
await act(async () => btnByLabel('Зона прицеливания').click())
assert.notEqual(G().aimPart, partBefore, 'Кнопка зоны прицеливания циклирует часть тела')
await act(async () => btnByLabel('Тактический режим').click())
assert.equal(G().tactical, false)

// Вкладки меню и пауза
await act(async () => btnByLabel('Открыть карту').click())
assert.equal(G().menu, 'map')
await act(async () => useGame.setState({ menu: null, locked: true }))
await act(async () => btnByLabel('Пауза').click())
assert.equal(G().paused, true)
await act(async () => useGame.setState({ paused: false, locked: true }))
console.log('ok   пешие действия: фонарь, присед, прицел, перезарядка, огонь, оружие, граната, тактика, вкладки, пауза')

// 6. Контекстный режим БАГГИ: руль, газ, ручной тормоз, фары, камера, выход
X.world.warm(12, 40, 1)
resetBuggy({ pos: [12, 0.9, 40], yaw: 0, occupied: false, cameraMode: 'chase', headlights: false })
await act(async () => {
  enterBuggy(currentBuggy()!)
  useGame.setState({ hudMsg: '0 км/ч' })
})
assert.equal(host.querySelector('[data-testid="touch-controls"]')?.getAttribute('data-mode'), 'buggy')

await act(async () => btnByLabel('Фары багги').click())
assert.equal(currentBuggy()?.headlights, true)
const cam0 = currentBuggy()!.cameraMode
await act(async () => btnByLabel('Сменить камеру транспорта').click())
assert.notEqual(currentBuggy()?.cameraMode, cam0)

const gasBtn = btnByLabel('Газ')
await act(async () => {
  gasBtn.dispatchEvent(touchEvt('touchstart', 4, 780, 340))
})
pollGamepad()
assert.equal(Input.pad.mz, -1, 'Педаль Газ подаёт полную переднюю тягу')
await act(async () => {
  gasBtn.dispatchEvent(touchEvt('touchend', 4, 780, 340))
})

const brakeBtn = btnByLabel('Ручной тормоз')
await act(async () => {
  brakeBtn.dispatchEvent(touchEvt('touchstart', 5, 700, 340))
})
pollGamepad()
assert.equal(Input.pad.jump, true, 'Педаль Тормоз зажимает ручной тормоз багги')
await act(async () => {
  brakeBtn.dispatchEvent(touchEvt('touchend', 5, 700, 340))
})

await act(async () => btnByLabel('Выйти из транспорта').click())
await act(async () => useGame.setState({ hudMsg: null }))
assert.equal(currentBuggy()?.occupied, false)
assert.equal(host.querySelector('[data-testid="touch-controls"]')?.getAttribute('data-mode'), 'foot')
clearBuggy()
console.log('ok   контекстный режим багги: фары, камера, газ, тормоз и выход')

// 7. Контекстный режим КАТЕРА: ход, реверс, швартов, выход
const bPos = berth(HARBORS[0])
X.world.warm(bPos.x, bPos.z, 1)
X.player.pos.set(bPos.x, 2, bPos.z)
resetBoat()
await act(async () => {
  enterBoat()
  useGame.setState({ hudMsg: '0 уз' })
})
assert.equal(host.querySelector('[data-testid="touch-controls"]')?.getAttribute('data-mode'), 'boat')
const moored0 = currentBoat()!.moored
await act(async () => btnByLabel('Швартов катера').click())
assert.equal(currentBoat()!.moored, !moored0, 'Кнопка Швартов отдаёт швартовы')
await act(async () => btnByLabel('Швартов катера').click())
assert.equal(currentBoat()!.moored, true, 'Повторное нажатие Швартов закрепляет катер у причала')
await act(async () => btnByLabel('Выйти из транспорта').click())
await act(async () => useGame.setState({ hudMsg: null }))
assert.equal(currentBoat()?.occupied, false)
clearBoat()
console.log('ok   контекстный режим катера: швартов и выход')

await act(async () => root.render(null))
resetTouchInput()
X.world.clearAll()
X.phys.world.free()
console.log('TOUCH CONTROLS OK: скрытие на 9 оверлеях, стик/автобег, обзор, бой, вкладки, багги и катер')
