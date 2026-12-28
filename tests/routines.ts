import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { HUB_ROUTINES, NpcRoutine, routineFor } from '../src/engine/routines'
import { FLOOR_H } from '../src/engine/hub-layout'
import { navLevelAt, navReset } from '../src/engine/navgrid'
import { spawnCompanion, spawnNpc } from '../src/engine/actors'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world'
import { spawnSpec, despawnChunk, spawnHomeFixtures, updateDoors } from '../src/engine/interact'
import { objs } from '../src/engine/interact/registry'
import { spawnStartBunker } from '../src/engine/home/start-bunker'
import { createPlayer } from '../src/engine/player'
import { useGame, G, newCharacter } from '../src/game/store'
import { withArchetype } from '../src/game/creation'
import { closeDialogue } from '../src/game/logic'

assert.ok(routineFor('tim','npc:tim',9));assert.equal(routineFor('tim','hn:1',9),undefined)
assert.equal(routineFor('tim','npc:tim',22),undefined);assert.equal(routineFor('crowe','npc:crowe',9),undefined)
const fake={pos:{x:0,z:0},move(){},turnTo(){},walkTo(){return false}}
const paused=new NpcRoutine({id:'test',speed:1,stops:[{x:0,z:0,yaw:0,seconds:10,action:'inspect'}]})
paused.update(2,fake);paused.update(5,fake,true);assert.equal(paused.elapsed,2);paused.update(1,fake);assert.equal(paused.elapsed,3)
const blocked=new NpcRoutine(HUB_ROUTINES.tim)
for(let i=0;i<100;i++)blocked.update(.1,fake)
assert.equal(blocked.phase,'blocked');assert.equal(blocked.index,0);assert.deepEqual(fake.pos,{x:0,z:0})
console.log('ok   расписание ограничено хабом/днём; диалоговая пауза не ест занятие; преграда не вызывает телепортацию')

X.scene=new THREE.Scene();X.phys=await Physics.create();X.now=0;X.ts=1;X.raidAlarm=0
X.props=[];X.actors=[];X.interactables=[];X.projectiles=[];X.noises=[];X.propMods={};X.fxLights=[];X.fxMeshes=[];X.lifts=[];X.doors=[]
X.ctrl=X.phys.world.createCharacterController(.02);X.ctrl.setUp({x:0,y:1,z:0});X.ctrl.enableAutostep(.42,.2,false);X.ctrl.enableSnapToGround(.3)
useGame.setState({character:withArchetype(newCharacter(),'fighter'),time:9.5,flags:{},screen:'game',locked:true,paused:false})
createPlayer(0,1,40)
X.world=new World(X.scene,X.phys)
// Как в игре: стартовый бункер (с бордюром шахты) создаётся в чанке (0,0) при активации.
X.world.onActivate=c=>{if(c.cx===0&&c.cz===0)spawnStartBunker(c.key,objs(c.key));for(const s of c.specs)if(s.k==='door'||s.k==='prop'||(s.k==='npc'&&HUB_ROUTINES[s.npc]))spawnSpec(s,c.key)}
X.world.onDeactivate=c=>despawnChunk(c.key)
X.world.warm(0,0,1)
const actors=X.actors.filter(a=>HUB_ROUTINES[a.npcId??'']);assert.equal(actors.length,4)
const visits=new Map(actors.map(a=>[a.npcId!,new Set<number>()])), start=new Map(actors.map(a=>[a.npcId!,a.pos.clone()]))
let carried=false
for(let frame=0;frame<60*180;frame++){
  X.now+=1/60;updateDoors(1/60)
  for(const a of actors){a.update(1/60);if(a.routine?.phase==='activity')visits.get(a.npcId!)!.add(a.routine.index);if(a.routine?.carrying)carried=true}
  X.phys.step()
}
for(const a of actors){
  console.log(a.npcId,'visits',[...visits.get(a.npcId!)!],a.pos.toArray(),a.routine?.phase,a.routine?.index)
  assert.ok(a.pos.distanceTo(start.get(a.npcId!)!)>.5,`${a.name} не покинул исходную точку`)
  assert.ok(visits.get(a.npcId!)!.size>=2,`${a.name} не достиг двух мест занятия`)
  assert.ok(Math.abs(a.pos.y)<.5,'актёр не должен стоять на крыше или проваливаться')
}
assert.ok(carried)
const oskar=actors.find(a=>a.npcId==='oskar')!
oskar.render(1,1/60);assert.ok(oskar.group.getObjectByName('routine-clipboard'))
const old=oskar.pos.clone(),elapsed=oskar.routine!.elapsed
const playerOld=X.player.pos.clone();X.player.pos.copy(oskar.pos).add(new THREE.Vector3(1,0,0))
oskar.update(1/60);X.phys.step();assert.equal(oskar.routine!.phase,'yield');assert.equal(oskar.routine!.elapsed,elapsed)
X.player.pos.copy(playerOld)
const talk=X.interactables.find(i=>i.id==='talk:'+oskar.id)!
assert.ok(talk && talk.prompt()?.includes(oskar.name));talk.act();assert.equal(G().dialogue?.npc,'oskar');assert.equal(oskar.talking,true)
for(let i=0;i<60;i++){oskar.update(1/60);X.phys.step()}
assert.ok(oskar.pos.distanceTo(old)<.05);assert.equal(oskar.routine!.elapsed,elapsed)
closeDialogue();assert.equal(oskar.talking,false)
useGame.setState({time:23});oskar.update(1/60);assert.equal(oskar.routine,undefined)
const tim=actors.find(a=>a.npcId==='tim')!
tim.routine!.carrying=true;tim.render(1,.2)
const cargo=tim.group.getObjectByName('routine-cargo') as THREE.Mesh
assert.equal(cargo.visible,true)
tim.talking=true;tim.render(1,.2);assert.equal(cargo.visible,true,'разговор не должен заставлять груз исчезнуть')
tim.talking=false
const geometry=cargo.geometry
X.world.clearAll();assert.equal(X.actors.length,0)
X.world.warm(0,0,1);assert.equal(X.actors.filter(a=>HUB_ROUTINES[a.npcId??'']).length,4)
useGame.setState({time:9.5})
const nextTim=X.actors.find(a=>a.npcId==='tim')!;nextTim.update(1/60);nextTim.render(1,.2)
assert.equal((nextTim.group.getObjectByName('routine-cargo') as THREE.Mesh).geometry,geometry,'повторная загрузка использует общую геометрию груза')
assert.equal(nextTim.routine?.index,0)
X.world.clearAll()
console.log('ok   180 секунд настоящей Rapier-симуляции: переходы, занятия, переноска, диалоговая пауза, ночь и выгрузка')

// Многоэтажная навигация в Rapier: NPC и компаньон ходят по маршам жилблока.
navReset()
X.ctrl.setMaxSlopeClimbAngle(Math.PI * 0.3)
X.world.warm(-24, 26, 2)
for (let i = 0; i < 60; i++) { updateDoors(1 / 60); X.phys.step() }
const resident = spawnNpc({ id: 'test:resident', k: 'npc', npc: 'max', generic: true, name: 'Жилец', x: -16, y: 0, z: 33 }, '0,0')!
const floorRound = new NpcRoutine({
  id: 'residential-floors',
  speed: 2.0,
  stops: [
    { x: -21.0, z: 24.5, y: FLOOR_H, yaw: 0, seconds: 0.5, action: 'inspect' },
    { x: -25.35, z: 28.7, y: FLOOR_H * 2, yaw: -Math.PI / 2, seconds: 0.5, action: 'wait' },
    { x: -28.9, z: 27.5, y: FLOOR_H * 2, yaw: 0, seconds: 0.5, action: 'inspect' },
    { x: -16, z: 33, y: 0, yaw: 0, seconds: 0.5, action: 'wait' },
  ],
})
const floorVisited = new Set<number>()
for (let frame = 0; frame < 60 * 75 && floorVisited.size < 4; frame++) {
  X.now += 1 / 60
  updateDoors(1 / 60)
  floorRound.update(1 / 60, resident, false)
  X.phys.step()
  assert.notEqual(floorRound.phase, 'blocked', `NPC застрял на лестнице: ${resident.pos.toArray()}`)
  if (floorRound.phase === 'activity' && !floorVisited.has(floorRound.index)) {
    const expectedLvl = floorRound.index === 0 ? 1 : floorRound.index <= 2 ? 2 : 0
    assert.equal(navLevelAt(resident.pos.x, resident.pos.z, resident.pos.y), expectedLvl)
    assert.ok(Math.abs(resident.pos.y - expectedLvl * FLOOR_H) < 0.25)
    floorVisited.add(floorRound.index)
  }
}
assert.equal(floorVisited.size, 4, 'NPC прошёл улицу → 2-й этаж → 3-й этаж → западную ленту → улицу')

// Разворот с середины первого марша обратно на улицу и ночной подъём домой (home с высотой).
resident.npc = { ...resident.npc!, post: [-18, 33], home: [-21.2, 24.5, FLOOR_H] }
useGame.setState({ time: 23 })
let climbedMid = false
for (let frame = 0; frame < 60 * 25; frame++) {
  X.now += 1 / 60
  resident.update(1 / 60)
  X.phys.step()
  if (resident.pos.y > 1.4 && resident.pos.y < 2.2) { climbedMid = true; break }
}
assert.ok(climbedMid, 'ночной маршрут увёл NPC на марш')
useGame.setState({ time: 10 })
for (let frame = 0; frame < 60 * 25; frame++) {
  X.now += 1 / 60
  resident.update(1 / 60)
  X.phys.step()
  if (resident.pos.y < 0.3 && Math.hypot(resident.pos.x + 18, resident.pos.z - 33) < 1.3) break
}
assert.ok(resident.pos.y < 0.3 && Math.hypot(resident.pos.x + 18, resident.pos.z - 33) < 1.35, 'с середины марша NPC вернулся на уличный пост')

// Компаньон поднимается за игроком на 3-й этаж (открывая дверь квартиры №3) и спускается обратно пешком, без телепорта.
useGame.setState({ companion: { id: 'kira', active: true, present: true, waiting: false, approval: 0 } })
X.player.pos.set(-22, 1.0, 33)
X.player.body.setTranslation(X.player.pos, true)
const kira = spawnCompanion()!
assert.ok(kira)
X.player.pos.set(-20.8, FLOOR_H * 2 + 0.92, 27.4)
X.player.body.setTranslation(X.player.pos, true)
for (let frame = 0; frame < 60 * 24; frame++) {
  X.now += 1 / 60
  updateDoors(1 / 60)
  kira.stuckT = 0
  kira.update(1 / 60)
  X.phys.step()
  if (Math.abs(kira.pos.y - FLOOR_H * 2) < 0.25 && kira.pos.distanceTo(X.player.pos) <= 3.85) break
}
assert.ok(Math.abs(kira.pos.y - FLOOR_H * 2) < 0.25 && kira.pos.distanceTo(X.player.pos) <= 3.85, 'Кира поднялась на 3-й этаж в квартиру пешком')
X.player.pos.set(-16, 0.92, 34)
X.player.body.setTranslation(X.player.pos, true)
for (let frame = 0; frame < 60 * 24; frame++) {
  X.now += 1 / 60
  updateDoors(1 / 60)
  kira.stuckT = 0
  kira.update(1 / 60)
  X.phys.step()
  if (kira.pos.y < 0.35 && kira.pos.distanceTo(X.player.pos) <= 3.85) break
}
assert.ok(kira.pos.y < 0.35 && kira.pos.distanceTo(X.player.pos) <= 3.85, 'Кира спустилась на улицу пешком')
X.world.clearAll()

// Жильцы Корпуса 2 (Марта и Ян): штатные расписания по этажам днём и подъём в секцию 2-го этажа ночью.
X.world.onActivate = (c) => {
  spawnHomeFixtures(c.cx, c.cz, c.key)
  for (const s of c.specs) if (s.k === 'door' || s.k === 'prop') spawnSpec(s, c.key)
}
useGame.setState({ companion: { id: 'kira', active: false, present: false, waiting: false, approval: 0 }, time: 10 })
X.world.warm(-24, 26, 2)
const marta = X.actors.find((a) => a.id === 'npc:marta')!
const yan = X.actors.find((a) => a.id === 'npc:yan')!
assert.ok(marta && yan)
const martaLevels = new Set<number>(), yanLevels = new Set<number>()
for (let frame = 0; frame < 60 * 95; frame++) {
  X.now += 1 / 60
  updateDoors(1 / 60)
  marta.update(1 / 60)
  yan.update(1 / 60)
  X.phys.step()
  assert.notEqual(marta.routine?.phase, 'blocked', 'Марта не застревает на обходе этажей')
  assert.notEqual(yan.routine?.phase, 'blocked', 'Ян не застревает на спуске/подъёме')
  if (marta.routine?.phase === 'activity') martaLevels.add(navLevelAt(marta.pos.x, marta.pos.z, marta.pos.y))
  if (yan.routine?.phase === 'activity') yanLevels.add(navLevelAt(yan.pos.x, yan.pos.z, yan.pos.y))
  if (martaLevels.size >= 3 && yanLevels.size >= 2) break
}
assert.ok(martaLevels.has(0) && martaLevels.has(1) && martaLevels.has(2), `Марта обошла 1–3 этажи: ${[...martaLevels]}`)
assert.ok(yanLevels.has(0) && yanLevels.has(1), `Ян спустился со 2-го этажа во двор/к печи и обратно: ${[...yanLevels]}`)

// Ночью оба жильца поднимаются в жилую секцию 2-го этажа.
useGame.setState({ time: 23.2 })
for (let frame = 0; frame < 60 * 35; frame++) {
  X.now += 1 / 60
  updateDoors(1 / 60)
  marta.update(1 / 60)
  yan.update(1 / 60)
  X.phys.step()
  if (Math.abs(marta.pos.y - FLOOR_H) < 0.25 && Math.abs(yan.pos.y - FLOOR_H) < 0.25) break
}
assert.ok(Math.abs(marta.pos.y - FLOOR_H) < 0.3 && Math.abs(yan.pos.y - FLOOR_H) < 0.3, 'ночью Марта и Ян ночуют на 2-м этаже жилблока')
X.world.clearAll()
console.log('ok   многоэтажная навигация в Rapier: обход 1→2→3 этаж и западная лента, разворот на марше, жильцы Марта/Ян и компаньон')
console.log('\nROUTINES OK')
