import './stubs'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { World, Atmosphere } from '../src/engine/world'
import { spawnSpec } from '../src/engine/interact'
import { spawnHomeFixtures } from '../src/engine/home/fixtures'
import { Engine } from '../src/engine/engine'
import { initViewModel, updateViewModel, Input, tryFire, currentWeapon } from '../src/engine/player'
import { spawnEnemy } from '../src/engine/actors'
import { useGame, G } from '../src/game/store'
import { openDialogue, chooseDialogue, choiceViews } from '../src/game/logic'
import { ARCHETYPES } from '../src/game/rules'
import { isPlayerInHome } from '../src/game/home'
import { heightAt } from '../src/engine/terrain'
import { chunkSpecs } from '../src/engine/sites'

let fails = 0
const check = (name: string, cond: any, info = '') => {
  if (cond) console.log('ok   ' + name, info)
  else { fails++; console.log('FAIL ' + name, info) }
}

const DYN = new Set(['prop', 'pickup', 'container', 'terminal', 'door', 'device', 'secret', 'lift', 'enemy', 'npc'])
X.scene = new THREE.Scene(); X.camera = new THREE.PerspectiveCamera(75, 1.7, 0.1, 5000)
X.props = []; X.actors = []; X.interactables = []; X.projectiles = []; X.noises = []; X.propMods = {}; X.fxLights = []; X.fxMeshes = []; X.lifts = []; X.doors = []; X.ts = 1; X.now = 0; X.raidAlarm = 0
X.phys = await Physics.create()
const k = X.phys.world.createCharacterController(0.02)
k.setUp({ x: 0, y: 1, z: 0 }); k.enableAutostep(0.42, 0.2, false); k.enableSnapToGround(0.3); k.setMaxSlopeClimbAngle(Math.PI * 0.3); k.setMinSlopeSlideAngle(Math.PI * 0.38); k.setApplyImpulsesToDynamicBodies(true); k.setCharacterMass(80)
X.ctrl = k
X.atmo = new Atmosphere(X.scene, 0) as any
for (let i = 0; i < 3; i++) X.fxLights.push({ l: new THREE.PointLight(), t: 0, max: 1, i: 1 })
X.world = new World(X.scene, X.phys)
X.world.onActivate = (c) => { spawnHomeFixtures(c.cx, c.cz, c.key); for (const sp of c.specs) if (DYN.has(sp.k)) spawnSpec(sp, c.key) }
X.world.onDeactivate = () => {}
const eng = new Engine()
const { createPlayer } = await import('../src/engine/player')
createPlayer(0, 3, 58)
initViewModel()
const a = ARCHETYPES[2]
const t0 = performance.now()
eng.newGame({ name: 'Тест', gender: 'x', look: 0, archetype: a.id, background: 'courier', special: a.special, invested: {}, tagged: a.tagged, level: 1, xp: 0, skillPoints: 0, perkPoints: 0, perks: [] })
console.log('newGame ms', Math.round(performance.now() - t0), 'chunks', X.world.chunks.size, 'actors', X.actors.length, 'interactables', X.interactables.length, 'props', X.props.length)
useGame.setState({ locked: true })
const P = X.player
const cam = () => { X.camera.position.set(P.pos.x, P.pos.y + 0.7, P.pos.z); X.camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ'); X.camera.updateMatrixWorld(true) }
const step = (n: number) => { for (let i = 0; i < n; i++) { cam(); eng.fixedStep(1 / 60) } }
step(120)
console.log('after settle pos', P.pos.toArray().map((v) => +v.toFixed(2)), 'grounded', P.grounded, 'ground y', heightAt(P.pos.x, P.pos.z).toFixed(2))
check('игрок приземлился', P.grounded)
check('игрок начинает в запечатанном стартовом бункере', isPlayerInHome(P.pos.x, P.pos.y - 0.9, P.pos.z) && P.pos.y < -8, P.pos.y.toFixed(2))
Input.keys.add('KeyW'); P.yaw = -Math.PI / 2
const x0 = P.pos.x
step(300)
console.log('walked x', (P.pos.x - x0).toFixed(1), 'pos', P.pos.toArray().map((v) => +v.toFixed(1)), 'hp', G().hp)
check('W двигает игрока по коридору вперёд', P.pos.x - x0 > 3, (P.pos.x - x0).toFixed(1) + ' м')
check('обучение засчитало шаг «движение»', !!G().flags.tut_move)
Input.keys.delete('KeyW')
// гейт: бегом на север сквозь забор?
console.log('sites near gate: actors', X.actors.map((x) => x.name).join(','))
// диалог
openDialogue('crowe'); const ch0 = choiceViews(); console.log('dialogue choices', ch0.map((v) => v.label).join(' | '))
check('диалог отдаёт реплики', ch0.length >= 2, String(ch0.length))
chooseDialogue(0); chooseDialogue(2); console.log('quests', JSON.stringify(Object.keys(G().quests)), 'stage', G().quests.main_power?.stage)
useGame.setState({ dialogue: null })
// стрельба
updateViewModel(0.016); for (let i = 0; i < 30; i++) updateViewModel(0.05)
P.pitch = 0; P.yaw = Math.PI; P.pos.set(0, heightAt(0, 70) + 0.95, 70); P.prev.copy(P.pos); P.body.setTranslation({ x: 0, y: P.pos.y, z: 70 }, true)
step(10)
const w = currentWeapon(); console.log('weapon', w.name, 'mag', G().mags[w.id])
const e = spawnEnemy({ id: 'test_e', k: 'enemy', type: 'raider', x: 0, y: heightAt(0, 84), z: 84, alert: true } as any, 'test')!
e.yaw = Math.PI
step(60)
console.log('enemy state after 1s', e.state, 'los', e.hasLos, 'dist', e.dist.toFixed(1))
const hp0 = G().hp
const aim = (t: any) => { const dx = t.pos.x - P.pos.x, dz = t.pos.z - P.pos.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(t.pos.y + 1.1 - (P.pos.y + 0.7), Math.hypot(dx, dz)) }
for (let i = 0; i < 900; i++) { if (!e.dead) aim(e); cam(); eng.fixedStep(1 / 60); if (i % 12 === 0 && !e.dead) { tryFire() } if (i === 300) useGame.setState({ hp: 135 }) }
console.log('enemy hp', e.hp, 'dead', e.dead, 'state', e.state, 'player hp', Math.round(G().hp), 'was', hp0, 'props', X.props.length, 'kills', G().stats.kills, 'mag', G().mags[w.id], 'xp', G().character.xp)
check('враг убит стрельбой', e.dead, 'hp ' + Math.round(e.hp))
check('патроны расходуются', G().mags[w.id] < w.mag, String(G().mags[w.id]) + '/' + w.mag)
check('за убийство дают XP', G().character.xp > 0, String(G().character.xp))
const corpse = X.props.find((p) => p.kind === 'corpse'); console.log('corpse', !!corpse, 'loot', JSON.stringify(corpse?.corpse?.loot), 'lootInteract', X.interactables.some((i) => i.kind === 'corpse'))
check('с врага падает труп с лутом', !!corpse && (corpse.corpse?.loot?.length ?? 0) > 0)
check('у трупа есть интерактив', X.interactables.some((i) => i.kind === 'corpse'))
// граната
const { throwGrenade, tryGrab } = await import('../src/engine/player')
const e2 = spawnEnemy({ id: 'test_e2', k: 'enemy', type: 'hound', x: 0, y: heightAt(0, 72) , z: 76 } as any, 'test')!
const { explode } = await import('../src/engine/combat'); explode(new THREE.Vector3(0, 1, e2.pos.z + 1.5), 8, 130, 'player'); step(5)
console.log('grenade: e2 hp', Math.round(e2.hp), '/', e2.maxHp, 'dead', e2.dead, 'player hp', Math.round(G().hp), 'grenades left', G().inventory.g_frag)
check('взрыв гранаты убивает зверя', e2.dead)
// хват ящика
const { spawnProp } = await import('../src/engine/interact')
const cr = spawnProp('crate_t', 'crate', 'rust', 0, heightAt(0, 72) + 0.6, 72.5, 1)!
useGame.setState({ hp: 135 }); P.dead = false; useGame.setState({ gameOver: false }); step(60); P.pitch = -0.2; cam()
P.pitch = -0.6; cam(); tryGrab(); console.log('held', !!P.held, 'mass', Math.round(cr.mass))
check('ящик берётся в руки', !!P.held, 'mass ' + Math.round(cr.mass))
check('обучение засчитало шаг «взять предмет»', !!G().flags.tut_grab)
step(60)
const t = cr.body.translation(); console.log('crate pos', t.x.toFixed(1), t.y.toFixed(1), t.z.toFixed(1), 'player', P.pos.x.toFixed(1), P.pos.y.toFixed(1), P.pos.z.toFixed(1))
// стриминг
const t1 = performance.now()
for (const [x, z] of [[2000, 2000], [2064, 2000], [2128, 2000], [2192, 2060]]) { P.pos.set(x, heightAt(x, z) + 1, z); P.prev.copy(P.pos); X.world.update(x, z, 1); X.world.update(x, z, 1); X.world.update(x, z, 1) }
const hops = Math.round(performance.now() - t1)
console.log('stream 4 hops ms', hops, 'chunks', X.world.chunks.size)
check('4 телепорта по 200 м быстрее 3 с', hops < 3000, hops + ' ms')
check('чанки не копятся', X.world.chunks.size <= 20, String(X.world.chunks.size))
let tot = 0, cnt = 0
for (let i = 0; i < 60; i++) { const s = performance.now(); X.world.update(2192 + i * 7, 2060, 1); tot += performance.now() - s; cnt++ }
console.log('avg world.update ms', (tot / cnt).toFixed(2))
check('world.update в среднем < 8 мс', tot / cnt < 8, (tot / cnt).toFixed(2) + ' ms')
console.log('specs hub chunk0,0', chunkSpecs(0, 0).length, 'archive chunk', chunkSpecs(5, -1).length)
const sp = X.props.length; P.fireCd = 0; const { count } = await import('../src/game/logic'); useGame.setState({ inventory: { ...G().inventory, g_frag: 1 } }); throwGrenade(); step(220); console.log('grenade thrown props', sp, '->', X.props.length, 'frag left', count('g_frag'))
console.log('snapshot keys', Object.keys(eng.snapshot()).length)
check('снапшот состояния не пустой', Object.keys(eng.snapshot()).length > 10)
// навигация: NPC обходит здание администрации, а не упирается в стену
{
  const { Actor } = await import('../src/engine/actors')
  const { navLineClear } = await import('../src/engine/navgrid')
  const npc = X.actors.find((a) => a.kind === 'npc')!
  // ставим NPC перед зданием администрации и ведём за него
  const sx2 = -18, sz2 = -6, tx2 = -18, tz2 = -28
  npc.pos.set(sx2, heightAt(sx2, sz2) + 0.2, sz2); npc.prev.copy(npc.pos)
  npc.body.setTranslation({ x: npc.pos.x, y: npc.pos.y + npc.cOff, z: npc.pos.z }, true)
  X.world.warm(sx2, sz2, 2)
  const blockedDirect = !navLineClear(sx2, sz2, tx2, tz2)
  let reached = false
  for (let i = 0; i < 900; i++) {
    npc.walkTo(tx2, tz2, 3.2, 1 / 60, 1.2)
    X.phys.step()
    if (Math.hypot(npc.pos.x - tx2, npc.pos.z - tz2) < 2.6) { reached = true; break }
  }
  console.log('nav npc:', 'direct line blocked', blockedDirect, 'reached', reached, 'at', npc.pos.x.toFixed(1), npc.pos.z.toFixed(1))
  check('прямой путь к цели перекрыт зданием', blockedDirect)
  check('NPC обходит здание по A*-пути', reached, `${npc.pos.x.toFixed(1)},${npc.pos.z.toFixed(1)}`)
}

// события мира: уводим игрока далеко и прокручиваем время
{
  const P2 = X.player
  const before = ((G().flags.evt_log as any[]) ?? []).length
  P2.pos.set(1200, heightAt(1200, 900) + 1, 900); P2.prev.copy(P2.pos); P2.body.setTranslation({ x: 1200, y: P2.pos.y, z: 900 }, true)
  X.world.update(1200, 900, 1)
  let spawnedEvents = 0
  for (let i = 0; i < 40; i++) {
    useGame.setState({ time: G().time + 0.7 })
    P2.pos.set(1200 + i * 130, heightAt(1200 + i * 130, 900) + 1, 900); P2.prev.copy(P2.pos)
    X.world.update(P2.pos.x, 900, 1)
    for (let k = 0; k < 5; k++) eng.fixedStep(1 / 60)
    spawnedEvents = ((G().flags.evt_log as any[]) ?? []).length
  }
  check('в дальней пустоши происходят события', spawnedEvents > before, `${before} → ${spawnedEvents}`)
  check('события не спамят журнал', spawnedEvents - before <= 20, String(spawnedEvents - before))
}

// проход через «технологический проём» забора хаба
{
  const x = -40, z = -21.7
  X.world.warm(x, z, 2)
  useGame.setState({ hp: 135 }); P.dead = false
  P.pos.set(x, heightAt(x, z) + 0.95, z); P.prev.copy(P.pos); P.body.setTranslation({ x, y: P.pos.y, z }, true); P.yaw = Math.PI / 2; P.vel.set(0, 0, 0)
  Input.keys.add('KeyW'); step(360); Input.keys.delete('KeyW')
  console.log('fence gap walk: x', P.pos.x.toFixed(1), '(<-52 means passed)')
check('проход в заборе проходим', P.pos.x < -52, `x ${P.pos.x.toFixed(1)}`)
}
// вентиляция Объекта К: прыжок с ящика
{
  const ax = 330, az = -10
  X.world.warm(ax - 17, az - 4, 2)
  for (const p of [...X.props]) if (p.id.includes('archive')) { /* ящики уже созданы */ }
  const cr0 = X.props.find((p) => p.kind === 'crate' && Math.abs(p.body.translation().x - (ax - 15.9)) < 0.6 && Math.abs(p.body.translation().z - (az - 4)) < 0.6); console.log('near crate', !!cr0, cr0 && cr0.body.translation().y.toFixed(2))
  const cx = ax - 16.6, cz = az - 4
  P.pos.set(cx, heightAt(cx, cz) + 1.0 + 0.95, cz); P.prev.copy(P.pos); P.body.setTranslation({ x: cx, y: P.pos.y, z: cz }, true); P.yaw = -Math.PI / 2; P.vel.set(0, 0, 0)
  step(30)
  console.log('on crate? y', P.pos.y.toFixed(2), 'x', P.pos.x.toFixed(2))
  Input.keys.add('KeyW')
  let maxY = 0
  for (let i = 0; i < 420; i++) { cam(); eng.fixedStep(1 / 60); maxY = Math.max(maxY, P.pos.y); if (P.pos.x > ax - 14) break }
  Input.keys.clear()
  console.log('vent route: final x', (P.pos.x - ax).toFixed(1), 'z', (P.pos.z - az).toFixed(1), 'maxY', maxY.toFixed(2), '(inside if x > -14.6)', 'crates', X.props.filter((p) => p.kind === 'crate').length)
}
// «охота» не должна включаться у мирных: NPC в хабе остаётся на месте
{
  const npc = X.actors.find((a) => a.kind === 'npc' && !a.hostile)
  if (npc) {
    const st0 = npc.state
    P.pos.set(npc.pos.x + 3, npc.pos.y + 0.9, npc.pos.z + 3); P.prev.copy(P.pos)
    P.body.setTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, true)
    for (let i = 0; i < 240; i++) eng.fixedStep(1 / 60)
    console.log('мирный NPC: state', st0, '→', npc.state, 'hostile', npc.hostileNow())
    check('мирный NPC не переходит в погоню', !npc.hostileNow() && npc.state !== 'engage', npc.state)
  }
}


// новые враги M1 действительно появляются в мире и модели строятся без ошибок
{
  const { siteAt } = await import('../src/engine/terrain')
  const { siteSpecsFor } = await import('../src/engine/sites')
  const counts: Record<string, number> = {}
  const seen = new Set<string>()
  for (let i = -26; i <= 26; i++) for (let j = -26; j <= 26; j++) {
    const site = siteAt(i * 128 + 64, j * 128 + 64)
    if (!site || seen.has(site.id)) continue
    seen.add(site.id)
    for (const arr of siteSpecsFor(site).values()) for (const sp of arr) if (sp.k === 'enemy') counts[sp.type as string] = (counts[sp.type as string] ?? 0) + 1
  }
  console.log('composition', JSON.stringify(counts))
  for (const id of ['sniper_cult', 'swarm', 'keeper', 'echo']) check(`в мире появляется враг «${id}»`, (counts[id] ?? 0) > 0, String(counts[id] ?? 0))
  // модели новых силуэтов собираются
  const { swarmBeast, hound } = await import('../src/engine/models')
  const sw = swarmBeast('#3a4a3c', '#8aff4a', 0.8)
  check('модель роевика: шесть лап', sw.legs.length === 6, String(sw.legs.length))
  check('модель роевика ниже гончака', sw.height < hound('#3a4636', '#a8ff7a', 0.9).height)
}

// тактика: враг за зданием обходит его и находит игрока
{
  const { spawnEnemy } = await import('../src/engine/actors')
  X.world.warm(-18, -30, 1)
  // Убираем влияние стражи/случайных боёв на единственного испытуемого.
  for (const actor of [...X.actors]) actor.dispose()
  X.actors = []
  P.dead = false; P.vel.set(0, 0, 0); P.fallV = 0
  P.pos.set(-18, heightAt(-18, -30) + 0.95, -30); P.prev.copy(P.pos)
  P.body.setTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, true)
  P.yaw = 0
  const foe = spawnEnemy({ id: 'test_nav_foe', k: 'enemy', type: 'raider', x: -18, y: heightAt(-18, -6), z: -6, alert: true } as any, 'test')!
  X.phys.step()
  check('тактика: прямая видимость изначально перекрыта зданием', !X.phys.los(P.pos, foe.pos, P.body))
  const d0 = Math.hypot(foe.pos.x - P.pos.x, foe.pos.z - P.pos.z)
  let los = false, minD = d0
  for (let i = 0; i < 1200 && !foe.dead; i++) {
    useGame.setState({ hp: 140 }); P.dead = false
    eng.fixedStep(1 / 60)
    const d = Math.hypot(foe.pos.x - P.pos.x, foe.pos.z - P.pos.z)
    if (d < minD) minD = d
    if (foe.hasLos) { los = true; break }
  }
  console.log('tactical: start', d0.toFixed(1), 'min', minD.toFixed(1), 'los', los)
  check('враг за зданием обходит постройку', minD < d0 - 8, `${d0.toFixed(1)} → ${minD.toFixed(1)}`)
  check('враг выходит на линию огня', los)
  foe.dead = true
  step(2)
}

console.log(fails ? `\nSIM FAILS ${fails}` : '\nSIM OK')
process.exit(fails ? 1 : 0)
