import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import { siteForCell, heightAt } from '../src/engine/terrain'
import { upgradeHub, type HubShell } from '../src/engine/hub-upgrade'
import type { Spec } from '../src/engine/sites'
import { siteSpecsFor } from '../src/engine/sites'
import { terminalMesh } from '../src/engine/models'
import { kitMesh, bulbFixture, consoleAssembly, disposeAssembly } from '../src/engine/assemblies'
import { HUB_BUILDINGS, rotateXZ } from '../src/engine/hub-layout'
import { kitColliders, type KitKind } from '../src/engine/kit-contract'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world'
import { spawnSpec, despawnChunk, updateDoors } from '../src/engine/interact'
import { Engine } from '../src/engine/engine'
import { createPlayer, Input, stepPlayer } from '../src/engine/player'
import { G, useGame, newCharacter } from '../src/game/store'
import { withArchetype } from '../src/game/creation'
import { findNavPath, navReset } from '../src/engine/navgrid'

// Повторное построение участка из одних исходных данных не двигает их повторно.
const source: Spec[] = [
  {id:'plaza', k:'box',x:0,y:0,z:0,mat:'plaza'},
  {id:'floor', k:'box',x:18,y:.05,z:18,sx:9,sy:.1,sz:8},
  {id:'inside', k:'terminal',x:19,y:0,z:19,ry:0},
]
const shells: HubShell[] = [{x:18,z:18,w:9,d:8,h:3.8,door:'n',material:'concrete',options:{},specs:[source[1]]}]
const before=JSON.stringify(source), rebuilt=upgradeHub(source,shells)
assert.equal(JSON.stringify(source),before)
assert.deepEqual(upgradeHub(source,shells),rebuilt)

const site = siteForCell(0, 0)!, specs = [...siteSpecsFor(site).values()].flat()
assert.equal(new Set(specs.map((s) => s.id)).size, specs.length, 'ID не повторяются')
const persistent = ['prop','container','pickup','terminal','device','lift','npc','secret','door']
const dyn = specs.filter((s) => persistent.includes(s.k) && !s.id.startsWith('hub:entry:')).sort((a,b) => a.id.localeCompare(b.id)).map((s) => Object.fromEntries(['id','k','type','item','n','loot','lock','term','npc','dev'].filter((k) => s[k] !== undefined).map((k) => [k,s[k]])))
assert.equal(dyn.length, 45)
assert.equal(createHash('sha256').update(JSON.stringify(dyn)).digest('hex'), '461881a21bab97b03f89b46e07e6aa08e3398becfbd39681b966d1c86766c697')
assert.equal(specs.filter((s) => s.kind === 'tree' || s.kind === 'poplar').length, 11)
assert.equal(specs.filter((s) => s.k === 'box' && s.hidden && s.solid === false && s.x>13 && s.x<18 && s.z>20 && s.z<22).length,2,'старые клинические заглушки убраны и визуально, и физически')
assert.equal(specs.filter((s) => s.k === 'door' && s.mode === 'hinge').length, 6)
assert.ok(specs.filter((s) => s.kind === 'window').length > 15)
assert.ok(specs.some((s) => s.k === 'box' && s.rz), 'скат — не плоская крышка')
assert.ok(heightAt(-24, 29) > .3 && heightAt(0, 40) === 0)
for (const b of HUB_BUILDINGS) assert.equal(heightAt(b.x, b.z), 0, 'фундамент не поднимается вместе с грунтом')
for (const b of HUB_BUILDINGS.filter((b) => b.angle)) {
  assert.ok(specs.some((s) => s.k === 'box' && Math.abs((s.ry ?? 0) - b.angle) < .001 && Math.hypot(s.x-b.x,s.z-b.z) < 10))
}
console.log('ok   45 старых интерактивных ID/содержимое сохранены; проёмы, деревья, двери, скаты и неплоские участки')

const kinds: KitKind[] = ['tree','poplar','bench','planter','sink','radiator','medicalBed','bin','litter','window','bulkhead','streetLamp','marketStall','downpipe','sign-clinic']
for (const kind of kinds) {
  const a = kitMesh(kind, 2), b = kitMesh(kind, 2)
  assert.notEqual(a, b); a.position.x = 500; assert.equal(b.position.x, 0)
  let meshes = 0, triangles = 0
  b.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    meshes++; const pos = o.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)))
    triangles += (o.geometry.index?.count ?? pos.count) / 3
  })
  assert.ok(meshes > 0 && triangles < 20000, `${kind}: чрезмерная детализация (${triangles})`)
  for (const c of kitColliders(kind)) assert.ok(c.sx > 0 && c.sy > 0 && c.sz > 0)
}
const bulb = bulbFixture()
for (const part of ['E27-base','screw-thread','frosted-bulb','ceramic-holder','guard-wire']) assert.ok(bulb.getObjectByName(part))
const terminal = consoleAssembly()
for (const part of ['CRT-shell','CRT-glass','keycap','vent-slot','rubber-foot']) assert.ok(terminal.g.getObjectByName(part))
const size = new THREE.Box3().setFromObject(terminal.g).getSize(new THREE.Vector3())
assert.ok(size.y > 1.4 && size.y < 1.7 && size.x < .9)
const compact = terminalMesh(); let compactMeshes=0, disposed=0, owned=0
compact.g.traverse((o) => { if(o instanceof THREE.Mesh) { compactMeshes++; if(o.userData.ownedAssemblyGeometry) { owned++; o.geometry.addEventListener('dispose',()=>{disposed++}) } } })
assert.ok(compactMeshes<=8 && compact.g.userData.parts.includes('keycap'))
disposeAssembly(compact.g); assert.equal(disposed,owned)
console.log('ok   сборки из отдельных деталей, метровый масштаб, общий кеш без общей позы, ограниченный поликаунт')

X.scene = new THREE.Scene(); X.phys = await Physics.create()
X.props=[]; X.actors=[]; X.interactables=[]; X.projectiles=[]; X.noises=[]; X.propMods={}; X.fxLights=[]; X.fxMeshes=[]; X.lifts=[]; X.doors=[]; X.now=0; X.ts=1
const controller = X.phys.world.createCharacterController(.02)
controller.setUp({x:0,y:1,z:0}); controller.enableAutostep(.42,.2,false); controller.enableSnapToGround(.3); controller.setMaxSlopeClimbAngle(Math.PI*.3); X.ctrl=controller
X.world=new World(X.scene,X.phys)
X.world.onActivate=(c) => { for (const s of c.specs) if (['door','terminal'].includes(s.k)) spawnSpec(s,c.key) }
X.world.onDeactivate=(c) => despawnChunk(c.key)
createPlayer(0,1,58)
const engine = new Engine(); engine.newGame(withArchetype(newCharacter(),'fighter'))
useGame.setState({locked:true,paused:false,screen:'game'})
const admin = X.doors.filter((d) => String(d.id).startsWith('hub:entry:admin:'))
assert.equal(admin.length,2); assert.ok(admin.every((d) => d.open === 1))
const place = () => {
  Input.keys.clear(); const p=X.player
  p.pos.set(-18,1.05,-7); p.prev.copy(p.pos); p.vel.set(0,0,0); p.yaw=0; p.body.setTranslation(p.pos,true)
  for(let i=0;i<30;i++){ stepPlayer(1/60); X.phys.step() }
}
const walk = () => { Input.keys.add('KeyW'); for(let i=0;i<150;i++){ stepPlayer(1/60); X.phys.step() }; Input.keys.clear(); return X.player.pos.z }
place(); const openZ=walk(); assert.ok(openZ < -12.5, `не вошёл в администрацию: ${openZ}`)
for(const d of admin) useGame.setState({flags:{...G().flags,['door:'+d.id]:false}})
for(let i=0;i<50;i++){updateDoors(.05);X.phys.step()}
place(); const closedZ=walk(); assert.ok(closedZ > -10.8, `закрытая дверь не остановила капсулу: ${closedZ}`)
for(const d of admin){
  assert.equal(d.open,0)
  const pos=d.body.translation(); assert.ok(Math.hypot(pos.x-d.mesh.position.x,pos.z-d.mesh.position.z)<1e-5)
  const rot=d.body.rotation(); assert.ok(Math.abs(new THREE.Quaternion(rot.x,rot.y,rot.z,rot.w).dot(d.mesh.quaternion))>.9999)
}
// Окно — прозрачная конструкция, а не лаз в сплошной стене или невидимая дырка.
const window = specs.find((s) => s.kind==='window' && s.x < -18 && Math.abs(s.z+21)<.01)!
X.phys.step()
const hit=X.phys.raycast(new THREE.Vector3(window.x,1.7,-22),new THREE.Vector3(0,0,1),2)
assert.ok(hit && Math.abs(hit.point.z+21)<.15,'стекло должно иметь коллизию')
navReset()
assert.ok(findNavPath(-18,-7,-18,-16))
const clinic=HUB_BUILDINGS.find((b)=>b.name==='clinic')!
const [dx,dz]=rotateXZ(18,12,18,18,clinic.angle)
assert.ok(findNavPath(dx,dz,18,18),'NPC должен найти путь через развёрнутый вход')
X.world.clearAll(); X.world.warm(0,0,1)
assert.ok(X.doors.filter((d)=>String(d.id).startsWith('hub:entry:admin:')).every((d)=>d.open===0),'закрытие сохраняется при пересборке чанка')
X.world.clearAll()
console.log(`ok   Rapier: вход через открытую дверь (z=${openZ.toFixed(2)}), закрытая останавливает (z=${closedZ.toFixed(2)}), совпадение позы, стекло, A* и пересборка`)
console.log('\nHUB OK')
