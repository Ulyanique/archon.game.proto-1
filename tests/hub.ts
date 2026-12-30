import './stubs'
import { clearBuggy, currentBuggy } from '../src/engine/vehicles/buggy'
import { clearBoat, currentBoat } from '../src/engine/vehicles/boat/runtime'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import { siteForCell, heightAt } from '../src/engine/terrain'
import { upgradeHub, type HubShell } from '../src/engine/hub-upgrade'
import type { Spec } from '../src/engine/sites'
import { siteSpecsFor } from '../src/engine/sites'
import { terminalMesh, deviceMesh } from '../src/engine/models'
import { kitMesh, bulbFixture, consoleAssembly, humanDoorLeaf, batchStaticAssembly, disposeAssembly } from '../src/engine/assemblies'
import { FLOOR_H, HUB_BUILDINGS, rotateXZ } from '../src/engine/hub-layout'
import { kitColliders, type KitKind } from '../src/engine/kit-contract'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world'
import { spawnSpec, despawnChunk, spawnHomeFixtures, updateDoors, updateSecrets } from '../src/engine/interact'
import { updateHomeFixtureEffects } from '../src/engine/home/fixtures'
import { updateStartBunkerEffects } from '../src/engine/home/start-bunker'
import { Engine } from '../src/engine/engine'
import { damagePlayer } from '../src/engine/combat'
import { spawnCompanion, removeCompanion } from '../src/engine/actors'
import { deleteSave, listSaves, readSave, writeSave } from '../src/engine/saves'
import { createPlayer, Input, stepPlayer } from '../src/engine/player'
import { G, useGame, newCharacter } from '../src/game/store'
import { BUNKER_SPAWN, HOME_APT_DOOR, HOME_BATH_DOOR, HOME_BED, HOME_COMPANION_SPOT, HOME_FLOOR_Y, HOME_STAIRWELL_WALL_X, HOME_STASH, RESIDENTIAL_F2_DOOR, SURFACE_ENTRY_SPAWN, isPlayerInHome } from '../src/game/home'
import { INTRO, LORE, TERMINALS } from '../src/game/story'
import { applyEffects, bus, chooseDialogue, choiceViews, closeDialogue, openDialogue, sleepAtHome, stashDepositMaterials, stashPut, stashTake } from '../src/game/logic'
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
assert.equal(specs.filter((s) => s.k === 'door' && s.mode === 'hinge').length, 11)
assert.ok(specs.filter((s) => s.kind === 'window').length > 15)
assert.ok(specs.some((s) => s.k === 'box' && s.rz), 'скат — не плоская крышка')
assert.ok(heightAt(-24, 36.5) > .3 && heightAt(0, 40) === 0)
for (const b of HUB_BUILDINGS) assert.equal(heightAt(b.x, b.z), 0, 'фундамент не поднимается вместе с грунтом')
for (const b of HUB_BUILDINGS.filter((b) => b.angle)) {
  assert.ok(specs.some((s) => s.k === 'box' && Math.abs((s.ry ?? 0) - b.angle) < .001 && Math.hypot(s.x-b.x,s.z-b.z) < 10))
}
console.log('ok   45 старых интерактивных ID/содержимое сохранены; проёмы, деревья, двери, скаты и неплоские участки')

const kinds: KitKind[] = ['workbench','partsBin','cableTray','flue','sign-workshop','waitingCanopy','wallVent','utilityBox','medicalCabinet','tree','poplar','bench','planter','sink','radiator','medicalBed','bin','litter','window','bulkhead','streetLamp','marketStall','downpipe','sign-clinic']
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

// Дверное окно действительно вырезано: луч в стекло не встречает стальной подложки.
const leaf = humanDoorLeaf(1.385, 2.72); leaf.updateMatrixWorld(true)
const visionRay = new THREE.Raycaster(new THREE.Vector3(.08, 2.72*.73, 1), new THREE.Vector3(0,0,-1), 0, 2)
const visionHits = visionRay.intersectObject(leaf, true)
assert.ok(visionHits.length > 0 && visionHits.every((h)=>h.object.name==='wired-glass'))
const lowerRay = new THREE.Raycaster(new THREE.Vector3(.08,.4,1),new THREE.Vector3(0,0,-1),0,2)
assert.ok(lowerRay.intersectObject(leaf,true).some((h)=>h.object.name==='steel-leaf-bottom'))
for (const dev of ['vending','medstation','generator']) {
  const a=deviceMesh(dev), b=deviceMesh(dev)
  assert.notEqual(a.g,b.g); assert.ok(a.light && a.g.children.includes(a.light))
  const bounds=new THREE.Box3().setFromObject(a.g), dim=bounds.getSize(new THREE.Vector3())
  assert.ok(bounds.min.y>=0 && bounds.max.y<=a.size[1]+.01 && dim.x<=a.size[0]+.01 && dim.z<=a.size[2]+.01, `${dev}: визуальные габариты не совпали с физическими: ${bounds.min.toArray()} → ${bounds.max.toArray()}`)
  const names: string[]=a.g.userData.parts
  for(const name of dev==='vending' ? ['levelling-foot','compressor-louvre','drink-can','coin-slot','delivery-flap'] : dev==='medstation' ? ['pressure-gauge','suction-hose','handpiece','instrument-tray','sterile-bottle'] : ['skid-rail','rubber-isolator','cylinder-head','injector-line','alternator-fin','radiator-louvre','meter-needle','output-socket']) assert.ok(names.includes(name))
  let meshes=0, triangles=0, owned=0, freed=0
  a.g.traverse((o)=>{if(o instanceof THREE.Mesh){meshes++;triangles+=(o.geometry.index?.count ?? o.geometry.attributes.position.count)/3;if(o.userData.ownedAssemblyGeometry){owned++;o.geometry.addEventListener('dispose',()=>{freed++})}}})
  assert.ok(meshes<=12 && triangles<30000, `${dev}: ${meshes} мешей, ${triangles} треугольников`)
  disposeAssembly(a.g);assert.equal(freed,owned);disposeAssembly(b.g)
}
console.log('ok   дверное стекло без стальной подложки; аппараты собраны из деталей, объединены и освобождают локальные буферы')

// Новая мебель пакетируется тем же способом, что статические чанки.
for(const kind of ['workbench','partsBin','cableTray','flue','sign-workshop'] as const){
  const g=kitMesh(kind); batchStaticAssembly(g)
  let meshes=0,owned=0,freed=0,triangles=0
  g.traverse((o)=>{if(o instanceof THREE.Mesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;if(o.userData.ownedAssemblyGeometry){owned++;o.geometry.addEventListener('dispose',()=>freed++)}}})
  assert.ok(meshes<=8 && triangles<20000, `${kind}: ${meshes} мешей / ${triangles} треугольников`)
  disposeAssembly(g); assert.equal(freed,owned)
}
const benchSpec=specs.find((s)=>s.kind==='workbench')!
assert.ok(benchSpec && benchSpec.ry===Math.PI/2)
const benchColliders=specs.filter((s)=>s.id.startsWith(benchSpec.id+':collision'))
assert.equal(benchColliders.length,2)
assert.ok(Math.abs(benchColliders[1].x-(benchSpec.x-.4))<1e-6,'задняя панель коллизии поворачивается вместе с верстаком')
assert.ok(specs.some((s)=>s.kind==='sign-workshop'))
assert.ok(!specs.some((s)=>s.kind==='sign-market' && s.x>15 && s.z<0))
console.log('ok   мастерская: пакетирование/освобождение пяти модулей, поворот двух коллизий верстака, собственная вывеска')

X.scene = new THREE.Scene(); X.phys = await Physics.create()
X.props=[]; X.actors=[]; X.interactables=[]; X.projectiles=[]; X.noises=[]; X.propMods={}; X.fxLights=[]; X.fxMeshes=[]; X.lifts=[]; X.doors=[]; X.now=0; X.ts=1
const controller = X.phys.world.createCharacterController(.02)
controller.setUp({x:0,y:1,z:0}); controller.enableAutostep(.42,.2,false); controller.enableSnapToGround(.3); controller.setMaxSlopeClimbAngle(Math.PI*.3); X.ctrl=controller
X.world=new World(X.scene,X.phys)
X.world.onActivate=(c) => { spawnHomeFixtures(c.cx,c.cz,c.key); for (const s of c.specs) if (['door','terminal','device','secret'].includes(s.k)) spawnSpec(s,c.key) }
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
// Реальная капсула проходит в повёрнутую клинику; новый шкаф и навес не заграждают вход.
const [cx,cz]=rotateXZ(18,11,18,18,clinic.angle)
Input.keys.clear(); X.player.pos.set(cx,1.05,cz);X.player.prev.copy(X.player.pos);X.player.vel.set(0,0,0);X.player.yaw=Math.PI+clinic.angle;X.player.body.setTranslation(X.player.pos,true)
for(let i=0;i<30;i++){stepPlayer(1/60);X.phys.step()}
walk()
const [,clinicZ]=rotateXZ(X.player.pos.x,X.player.pos.z,18,18,-clinic.angle)
assert.ok(clinicZ>17.5, `вход в клинику перегорожен: local z=${clinicZ}`)
const vendSpec=specs.find((s)=>s.k==='device' && s.dev==='vending')!
const medSpec=specs.find((s)=>s.k==='device' && s.dev==='medstation')!
const vend=X.interactables.find((i)=>i.id==='dev:'+vendSpec.id)!, med=X.interactables.find((i)=>i.id==='dev:'+medSpec.id)!
assert.ok(vend && med)
for(const s of [vendSpec,medSpec]) {
  const front=new THREE.Vector3(s.x+Math.sin(s.ry)*1.2,s.y+1.1,s.z+Math.cos(s.ry)*1.2)
  const dir=new THREE.Vector3(-Math.sin(s.ry),0,-Math.cos(s.ry))
  const rayHit=X.phys.raycast(front,dir,1.5)
  assert.ok(rayHit && rayHit.owner?.kind==='static' && rayHit.dist<1, `${s.dev}: неверная коллизия фасада`)
  assert.ok(front.distanceTo((s.dev==='vending'?vend:med).pos())<2,'панель должна быть в зоне взаимодействия')
}
useGame.setState({money:100,hp:1,rad:40,bleeding:true,infection:true,rep:{...G().rep,settlers:0}})
const cans=G().inventory.d_volt??0
for(let i=0;i<5;i++)vend.act()
assert.equal(G().money,60);assert.equal(G().inventory.d_volt,cans+4);assert.equal(G().flags.vend,4)
med.act();assert.equal(G().money,40);assert.ok(G().hp>1 && !G().bleeding && !G().infection && G().rad===10)
useGame.setState({money:0,hp:1});med.act();assert.equal(G().hp,1)
console.log(`ok   вход в клинику свободен (local z=${clinicZ.toFixed(2)}); фасады аппаратов имеют коллизию; продажа/лимит/лечение/нехватка денег сохранены`)
// Мастерская: все перемещения между точками — stepPlayer + настоящий Rapier,
// без телепортации сквозь мебель. Один начальный перенос только к входу стенда.
const moveTo=(x:number,z:number)=>{
  Input.keys.add('KeyW')
  let reached=false
  for(let i=0;i<360;i++){
    const p=X.player,dx=x-p.pos.x,dz=z-p.pos.z
    if(Math.hypot(dx,dz)<.12){reached=true;break}
    p.yaw=Math.atan2(-dx,-dz);stepPlayer(1/60);X.phys.step()
  }
  Input.keys.clear()
  assert.ok(reached,`проход к (${x},${z}) заблокирован: ${X.player.pos.toArray()}`)
}
Input.keys.clear(); X.player.pos.set(22,1.05,-8);X.player.prev.copy(X.player.pos);X.player.vel.set(0,0,0);X.player.body.setTranslation(X.player.pos,true)
for(let i=0;i<30;i++){stepPlayer(1/60);X.phys.step()}
moveTo(22,-13.7)
moveTo(19.1,-13.7);moveTo(19.1,-11.5) // рабочая сторона верстака и место Талии
const benchHit=X.phys.raycast(new THREE.Vector3(18.9,1.55,-11.85),new THREE.Vector3(-1,0,0),2,X.player.body)
assert.ok(benchHit && Math.abs(benchHit.point.x-17.54)<.03,`верхняя коллизия инструментального щита должна совпасть с визуальной: ${benchHit?.point.toArray()}`)
moveTo(19.5,-15.9);moveTo(19.5,-16.35)
const genTermSpec=specs.find((s)=>s.k==='terminal' && s.term==='gen')!
const genTerm=X.interactables.find((i)=>i.id===genTermSpec.id)!
assert.ok(genTerm && X.player.pos.distanceTo(genTerm.pos())<1.6)
genTerm.act();assert.equal(G().terminal?.id,'gen');useGame.setState({terminal:null})
moveTo(22,-15);moveTo(24.4,-15.1)
const genSpec=specs.find((s)=>s.k==='device' && s.dev==='generator')!
const gen=X.interactables.find((i)=>i.id==='dev:'+genSpec.id)!
assert.ok(gen && X.player.pos.distanceTo(gen.pos())<1.6)
assert.equal(gen.prompt(),'Осмотреть генератор');gen.act();assert.equal(G().flags.gen_checked,true)
const genHit=X.phys.raycast(new THREE.Vector3(24.4,1.2,-15.1),new THREE.Vector3(0,0,-1),1,X.player.body)
assert.ok(genHit && Math.abs(genHit.point.z+15.64)<.02,'фасад нового генератора имеет физическую преграду')
moveTo(22,-15);moveTo(22,-17.25)
const secret=X.interactables.find((i)=>i.id==='s:secret_hub')!
assert.ok(secret && X.player.pos.distanceTo(secret.pos())<1)
// Закрытая панель останавливает капсулу; перк исключает случайный бросок проверки.
X.player.yaw=0;walk();assert.ok(X.player.pos.z> -17.6)
useGame.setState({character:{...G().character,perks:[...G().character.perks,'observer']}})
secret.act();assert.equal(G().flags['sec:secret_hub'],true)
for(let i=0;i<120;i++){updateSecrets(1/60);X.phys.step()}
moveTo(22,-20.8);assert.ok(X.player.pos.y<1.3,'проход без прыжка/забирания на мебель')
console.log('ok   Rapier: вход мастерской → рабочая сторона верстака → терминал gen → генератор → закрытая/открытая тайная панель; действия и флаги сохранены')
const overlayGeos=new Set<THREE.BufferGeometry>(); let overlayReleased=0
X.scene.traverse((o)=>{if(o instanceof THREE.Mesh && !Array.isArray(o.material) && o.material.userData.surfaceOverlay){
  assert.equal(o.castShadow,false);assert.equal(o.renderOrder,1);overlayGeos.add(o.geometry)
}})
assert.ok(overlayGeos.size>0)
for(const geo of overlayGeos)geo.addEventListener('dispose',()=>{overlayReleased++})
X.world.setQuality(2,true)
X.scene.traverse((o)=>{if(o instanceof THREE.Mesh && !Array.isArray(o.material) && o.material.userData.surfaceOverlay)assert.equal(o.castShadow,false)})
const vehicleGeometry=new Set<THREE.BufferGeometry>()
currentBuggy()?.model.group.traverse(o=>{if(o instanceof THREE.Mesh)vehicleGeometry.add(o.geometry)})
let allocated=0,released=0
X.scene.traverse((o)=>{if(o instanceof THREE.Mesh && o.userData.ownedAssemblyGeometry && !vehicleGeometry.has(o.geometry)){allocated++;o.geometry.addEventListener('dispose',()=>{released++})}})
assert.ok(allocated>0)
X.world.clearAll(); assert.equal(overlayReleased,overlayGeos.size,'при выгрузке освобождаются также статические накладки чанков'); assert.equal(released,allocated,'выгрузка должна освобождать объединённые буферы дверей/аппаратов')
X.world.warm(0,0,1)
assert.ok(X.doors.filter((d)=>String(d.id).startsWith('hub:entry:admin:')).every((d)=>d.open===0),'закрытие сохраняется при пересборке чанка')
X.world.clearAll()
const car=currentBuggy();assert.ok(car,'постоянный транспорт не исчезает при выгрузке чанков')
let carAllocated=0,carReleased=0
car.model.group.traverse(o=>{if(o instanceof THREE.Mesh&&o.userData.ownedAssemblyGeometry){carAllocated++;o.geometry.addEventListener('dispose',()=>carReleased++)}})
clearBuggy();assert.ok(carAllocated>0);assert.equal(carReleased,carAllocated,'сброс транспорта освобождает все его собственные буферы')
console.log(`ok   Rapier: вход через открытую дверь (z=${openZ.toFixed(2)}), закрытая останавливает (z=${closedZ.toFixed(2)}), совпадение позы, стекло, A* и пересборка`)

// Жилблок: три этажа на монолитном каркасе. Капсула идёт пешком с первого
// на третий этаж и обратно — без прыжков, телепортации и проваливаний.
X.world.warm(-24, 26, 2)
for (let i = 0; i < 120; i++) X.phys.step()
const resBlock = HUB_BUILDINGS.find((b) => b.name === 'residential')!
assert.equal(resBlock.floors, 3)
assert.equal(resBlock.h, FLOOR_H * 3)
const resSpecs = specs.filter((s) => s.x > -31 && s.x < -17 && s.z > 20 && s.z < 32)
assert.equal(resSpecs.filter((s) => s.k === 'furn' && s.kind === 'bed' && Math.abs(s.x - HOME_BED.x) < 0.01 && Math.abs(s.y - HOME_BED.y) < 0.01 && Math.abs(s.z - HOME_BED.z) < 0.01).length, 0, 'базовая мебельная кровать не должна дублировать детальную кровать игрока на 3-м этаже')
assert.equal(resSpecs.filter((s) => s.kind === 'window').length, 24, 'окна на каждом этаже и на дворовом фасаде')
assert.equal(resSpecs.filter((s) => s.k === 'box' && s.sy === 0.24 && Math.abs(s.y - (FLOOR_H - 0.12)) < 1e-6).length, 4, 'плиты первого перекрытия')
assert.equal(resSpecs.filter((s) => s.k === 'box' && s.sy === 0.24 && Math.abs(s.y - (FLOOR_H * 2 - 0.12)) < 1e-6).length, 5, 'плиты второго перекрытия с проёмом под второй марш')
assert.ok(resSpecs.some((s) => s.k === 'box' && s.rx), 'наклонная опорная поверхность марша')
const resDoors = X.doors.filter((d) => String(d.id).startsWith('hub:entry:residential:'))
assert.equal(resDoors.length, 5, 'двери подъезда (2), секции 2-го этажа, входная дверь Квартиры №3 и дверь санузла')
assert.equal(X.doors.find((d) => d.id === RESIDENTIAL_F2_DOOR.id)?.open, 1, 'дверь секции 2-го этажа открыта по умолчанию')
assert.equal(X.doors.find((d) => d.id === HOME_APT_DOOR.id)?.open, 0, 'входная дверь Квартиры №3 закрыта по умолчанию')
assert.equal(X.doors.find((d) => d.id === HOME_BATH_DOOR.id)?.open, 0, 'дверь санузла Квартиры №3 закрыта по умолчанию')
const stepDoorAnim = (frames = 85) => {
  for (let i = 0; i < frames; i++) {
    updateDoors(1 / 60)
    X.phys.step()
  }
}
const walkTo = (x: number, z: number, max = 700) => {
  Input.keys.add('KeyW')
  let reached = false
  for (let i = 0; i < max; i++) {
    const p = X.player,
      dx = x - p.pos.x,
      dz = z - p.pos.z
    if (Math.hypot(dx, dz) < 0.14) {
      reached = true
      break
    }
    p.yaw = Math.atan2(-dx, -dz)
    stepPlayer(1 / 60)
    X.phys.step()
  }
  Input.keys.clear()
  assert.ok(reached, `жилблок: проход к (${x},${z}) заблокирован: ${X.player.pos.toArray()}`)
}
const floorY = (level: number) => level * FLOOR_H + 0.92
Input.keys.clear()
X.player.pos.set(-24, 1.05, 33)
X.player.prev.copy(X.player.pos)
X.player.vel.set(0, 0, 0)
X.player.body.setTranslation(X.player.pos, true)
for (let i = 0; i < 30; i++) {
  stepPlayer(1 / 60)
  X.phys.step()
}
walkTo(-24, 29.5)
assert.ok(Math.abs(X.player.pos.y - floorY(0)) < 0.12, `первый этаж: ${X.player.pos.y}`)
walkTo(-26.5, 29.4)
walkTo(-29.0, 29.2)
walkTo(-29.0, 27.0)
assert.ok(Math.abs(X.player.pos.y) > floorY(0) + 0.8 && X.player.pos.y < floorY(1) - 0.8, `марш в разгаре: ${X.player.pos.y}`)
walkTo(-29.0, 25.0)
assert.ok(Math.abs(X.player.pos.y - floorY(1)) < 0.12, `второй этаж: ${X.player.pos.y}`)
walkTo(-27.0, 23.0)
walkTo(-27.5, 25.2)
walkTo(-27.5, 27.5)
assert.ok(X.player.pos.y > floorY(1) + 0.8 && X.player.pos.y < floorY(2) - 0.8, `второй марш в разгаре: ${X.player.pos.y}`)
walkTo(-27.5, 29.9)
assert.ok(Math.abs(X.player.pos.y - floorY(2)) < 0.12, `третий этаж: ${X.player.pos.y}`)
// Западная лента третьего этажа перекрыта и огорожена со стороны проёма:
// заходим с южного конца и проходим её целиком.
walkTo(-29.0, 30.3)
walkTo(-29.0, 27.9)
assert.ok(Math.abs(X.player.pos.y - floorY(2)) < 0.12, `западная лента третьего этажа: ${X.player.pos.y}`)
walkTo(-27.5, 29.9)
walkTo(-25.6, 29.72)
assert.ok(!isPlayerInHome(X.player.pos.x, X.player.pos.y - 0.9, X.player.pos.z), 'лестничная площадка подъезда снаружи квартиры не считается квартирой')
// Закрытая входная дверь Квартиры №3 и стена подъезда физически не пускают внутрь.
Input.keys.add('KeyW')
X.player.yaw = Math.atan2(-1, 0) // на восток, в закрытую дверь квартиры
for (let i = 0; i < 120; i++) {
  stepPlayer(1 / 60)
  X.phys.step()
}
Input.keys.clear()
assert.ok(X.player.pos.x < HOME_STAIRWELL_WALL_X - 0.25, `закрытая входная дверь квартиры держит: ${X.player.pos.toArray()}`)
// Открываем входную дверь Квартиры №3, входим в прихожую, открываем санузел и осматриваем его.
walkTo(-25.6, HOME_APT_DOOR.z)
const aptDoorIt = X.interactables.find((i) => i.id === 'd:' + HOME_APT_DOOR.id)!
assert.ok(aptDoorIt, 'интеракция входной двери Квартиры №3 зарегистрирована')
assert.equal(aptDoorIt.prompt(), 'Открыть: Дверь квартиры №3')
aptDoorIt.act()
stepDoorAnim()
assert.equal(aptDoorIt.prompt(), 'Закрыть')
walkTo(-23.2, HOME_APT_DOOR.z)
assert.ok(isPlayerInHome(X.player.pos.x, X.player.pos.y - 0.9, X.player.pos.z), 'игрок вошёл через дверь в прихожую Квартиры №3')
walkTo(-20.6, 28.2)
walkTo(-20.6, 24.9)
walkTo(HOME_BATH_DOOR.x, 24.9)
const bathDoorIt = X.interactables.find((i) => i.id === 'd:' + HOME_BATH_DOOR.id)!
assert.ok(bathDoorIt, 'интеракция двери санузла зарегистрирована')
assert.equal(bathDoorIt.prompt(), 'Открыть: Дверь санузла')
bathDoorIt.act()
stepDoorAnim()
walkTo(HOME_BATH_DOOR.x, 23.0)
walkTo(HOME_BATH_DOOR.x, 24.9)
bathDoorIt.act()
stepDoorAnim()
walkTo(-20.6, 24.9)
walkTo(-20.6, 28.2)
walkTo(-23.2, HOME_APT_DOOR.z)
walkTo(-25.4, HOME_APT_DOOR.z)
aptDoorIt.act()
stepDoorAnim()
walkTo(-27.5, 29.9)
walkTo(-27.5, 25.2)
walkTo(-29.0, 25.0)
walkTo(-29.0, 29.2)
walkTo(-24, 29.5)
walkTo(-24, 34)
for (let i = 0; i < 15; i++) {
  stepPlayer(1 / 60)
  X.phys.step()
}
assert.ok(Math.abs(X.player.pos.y - (heightAt(X.player.pos.x, X.player.pos.z) + 0.92)) < 0.2, `спуск завершён: ${X.player.pos.y}`)
// Ограда проёма: с этажа нельзя шагнуть в лестничный колодец.
X.player.pos.set(-25.5, floorY(1), 27.5)
X.player.prev.copy(X.player.pos)
X.player.vel.set(0, 0, 0)
X.player.body.setTranslation(X.player.pos, true)
for (let i = 0; i < 20; i++) {
  stepPlayer(1 / 60)
  X.phys.step()
}
Input.keys.add('KeyW')
X.player.yaw = Math.atan2(1, 0) // на запад, в проём
for (let i = 0; i < 240; i++) {
  stepPlayer(1 / 60)
  X.phys.step()
}
Input.keys.clear()
assert.ok(X.player.pos.x > -27.0 && Math.abs(X.player.pos.y - floorY(1)) < 0.2, `ограда проёма держит: ${X.player.pos.toArray()}`)
// Та же ограда со стороны западной ленты: с третьего этажа в проём не шагнуть.
X.player.pos.set(-28.9, floorY(2), 27.5)
X.player.prev.copy(X.player.pos)
X.player.vel.set(0, 0, 0)
X.player.body.setTranslation(X.player.pos, true)
for (let i = 0; i < 20; i++) {
  stepPlayer(1 / 60)
  X.phys.step()
}
Input.keys.add('KeyW')
X.player.yaw = Math.atan2(-1, 0) // на восток, в проём
for (let i = 0; i < 240; i++) {
  stepPlayer(1 / 60)
  X.phys.step()
}
Input.keys.clear()
assert.ok(X.player.pos.x < -28.2 && Math.abs(X.player.pos.y - floorY(2)) < 0.2, `ограда западной ленты держит: ${X.player.pos.toArray()}`)
console.log('ok   жилблок: 3 этажа, 24 окна, плиты, два марша; капсула проходит 1→3 этаж и обратно, ограда проёма держит')

// Стартовый бункер и legacy-квартира: интро, сон/автосейв, личный ящик,
// сохранения (включая старые сейвы у ворот), возрождение в бункере и место компаньона.
assert.match(INTRO[1], /герметичном бункере/)
assert.doesNotMatch(INTRO[1], /обочине/)
bus.on('homeSleep', () => { void engine.saveGame('auto') })
engine.newGame(withArchetype(newCharacter(), 'fighter'))
useGame.setState({ locked: true, paused: false, screen: 'game' })
for (let i = 0; i < 30; i++) {
  stepPlayer(1 / 60)
  X.phys.step()
}
assert.ok(Math.hypot(X.player.pos.x - BUNKER_SPAWN.x, X.player.pos.z - BUNKER_SPAWN.z) < 0.2, 'новая игра начинается внутри стартового бункера')
assert.equal(G().flags.bunker_mode, true)
assert.equal(X.world.streamingLimit, 1, 'стартовая локация ограничивает потоковую область')
assert.ok(Math.abs(X.player.pos.y - (BUNKER_SPAWN.y + 0.95)) < 0.15, `старт на внутреннем полу бункера: ${X.player.pos.toArray()}`)
assert.equal(G().stash.d_water, 1)
assert.equal(G().stash.f_ration, 1)
for (const id of ['bunker:bed', 'bunker:stash', 'bunker:power', 'bunker:ventilation', 'bunker:shower', 'bunker:radio'])
  assert.ok(X.interactables.some((item) => item.id === id), `стартовый бункер содержит ${id}`)
for (const name of ['bunker:wall:commons-hall', 'bunker:wall:cabin-divider-a', 'bunker:vent-main-duct', 'bunker:vent-fan-rotor', 'bunker:sign:showers:back', 'bunker:floor-joints:showers', 'bunker:airlock-hatch', 'bunker:floor:cabin-01', 'bunker:floor:cabin-04', 'bunker:cabin-01:bed', 'bunker:cabin-04:bed', 'bunker:cabin-01:wardrobe', 'bunker:cabin-04:wardrobe', 'bunker:water-pressure-gauge:bezel', 'bunker:pipe-clamp:cold:4.6', 'bunker:pipe-wall-anchor:hot:4.6', 'bunker:washroom:drain-channel', 'bunker:washroom:grab-rail', 'bunker:cable-tray:cover', 'bunker:cable-drop:radio', 'bunker:aisle-marker:1', 'bunker:base-rail:west', 'bunker:wall-rib:east-0', 'bunker:wall-rib-bolt:north-0:0.28', 'bunker:mess-tray:a', 'bunker:ration-tin:2-1', 'bunker:mess-shift-board:frame', 'bunker:mess-shift-board:title', 'bunker:fire-alarm:backplate', 'bunker:fire-alarm:button', 'bunker:extinguisher:body', 'bunker:extinguisher:tag', 'bunker:fire-marker:chevron:2', 'bunker:vent-hanger:rod:1', 'bunker:vent-hanger:saddle:6', 'bunker:vent-flange:collar:2', 'bunker:vent-flange:bolt:3:0.16:-1', 'bunker:vent-service-hatch:frame', 'bunker:vent-service-hatch:cover', 'bunker:vent-service-hatch:label', 'bunker:shower-stall-1:toiletry-shelf', 'bunker:shower-stall-2:bottle:rinse', 'bunker:shower-stall-1:bottle-cap:soap', 'bunker:washroom:towel-rail', 'bunker:washroom:folded-towel:2'])
  assert.ok(X.scene.getObjectByName(name), `построен отдельный узел/отделка бункера: ${name}`)
for (const cabinId of ['01', '02', '03', '04']) {
  for (const part of ['bed', 'wardrobe', 'desk', 'personal-box'])
    assert.ok(X.scene.getObjectByName(`bunker:cabin-${cabinId}:${part}`), `типовая каюта ${cabinId} включает ${part}`)
}
const bunkerWall = X.scene.getObjectByName('bunker:wall:commons-hall') as THREE.Mesh
assert.ok((bunkerWall.material as THREE.MeshStandardMaterial).map, 'бункерные стены используют процедурную текстуру')
assert.ok((bunkerWall.material as THREE.MeshStandardMaterial).bumpMap && (bunkerWall.material as THREE.MeshStandardMaterial).roughnessMap, 'бетон получает отдельные процедурные микрорельеф и карту шероховатости')
assert.equal((bunkerWall.material as THREE.MeshStandardMaterial).roughness, 0.88, 'бетон имеет отдельную PBR-шероховатость')
const powerControl = X.interactables.find((item) => item.id === 'bunker:power')!
const bunkerLamp = X.scene.getObjectByName('bunker:light:mess') as THREE.PointLight
const bunkerDiffuser = X.scene.getObjectByName('bunker:light-diffuser:mess') as THREE.Mesh
const emergencyLens = X.scene.getObjectByName('bunker:light-emergency:mess') as THREE.Mesh
assert.ok(bunkerLamp && bunkerDiffuser && emergencyLens, 'освещение модульное: локальный свет, рассеиватель и аварийный маркер')
const savedBunkerPower = G().flags.power
useGame.setState({ flags: { ...G().flags, power: 1 } })
powerControl.act()
assert.equal(bunkerLamp.visible, false)
assert.equal((bunkerDiffuser.material as THREE.MeshStandardMaterial).emissiveIntensity, 0)
assert.equal((emergencyLens.material as THREE.MeshStandardMaterial).emissiveIntensity, 1.65)
powerControl.act()
assert.equal(bunkerLamp.visible, true)
assert.equal((bunkerDiffuser.material as THREE.MeshStandardMaterial).emissiveIntensity, 1.35)
const fullSupplyIntensity = bunkerLamp.intensity
useGame.setState({ flags: { ...G().flags, power: 0 } })
updateStartBunkerEffects()
assert.equal(bunkerLamp.visible, false, 'авария питания отключает основные светильники')
assert.equal((emergencyLens.material as THREE.MeshStandardMaterial).emissiveIntensity, 1.65, 'при потере питания остаются аварийные маркеры')
useGame.setState({ flags: { ...G().flags, power: savedBunkerPower } })
updateStartBunkerEffects()
assert.equal(bunkerLamp.visible, true, 'освещение возвращается вместе с питанием')
assert.ok(bunkerLamp.intensity < fullSupplyIntensity, 'ограниченное питание приглушает свет в убежище')
const ventControl = X.interactables.find((item) => item.id === 'bunker:ventilation')!
ventControl.act()
assert.equal(G().flags.bunker_vent_off, true)
ventControl.act()
assert.equal(G().flags.bunker_vent_off, false)
const bunkerShower = X.interactables.find((item) => item.id === 'bunker:shower')!
const bunkerWater = X.scene.getObjectByName('bunker:shower-water-flow') as THREE.Group
assert.ok(bunkerWater && bunkerWater.children.length === 2, 'душ бункера использует процедурную инстансированную воду')
bunkerShower.act()
updateHomeFixtureEffects()
assert.equal(bunkerWater.visible, true)
bunkerShower.act()
updateHomeFixtureEffects()
assert.equal(bunkerWater.visible, false)
walkTo(5, 11.0)
walkTo(5, 8.4)
walkTo(6.2, 8.4)
walkTo(6.2, 4.5)
assert.ok(X.player.pos.z < 8.0, 'проём из коридора ведёт в общую кухню-столовую')
walkTo(6.2, 8.4)

// Меню выхода переводит персонажа на безопасную поверхность без сброса прогресса;
// после смерти эвакуация остаётся на поверхности, а не запирает игрока в бункере.
const inventoryBeforeSurface = JSON.stringify(G().inventory)
engine.exitBunkerToSurface()
assert.equal(G().flags.bunker_mode, false)
assert.equal(G().flags.bunker_surface_exit, true)
assert.equal(X.world.streamingLimit, null, 'после выхода работает обычная потоковая дальность')
assert.ok(Math.abs(X.player.pos.x - SURFACE_ENTRY_SPAWN.x) < 0.1 && Math.abs(X.player.pos.z - SURFACE_ENTRY_SPAWN.z) < 0.1, 'меню выводит к южным воротам')
assert.equal(JSON.stringify(G().inventory), inventoryBeforeSurface, 'выход сохраняет инвентарь')
assert.equal(G().menu, null)
engine.respawnAtHome()
assert.ok(Math.abs(X.player.pos.x - SURFACE_ENTRY_SPAWN.x) < 0.1 && Math.abs(X.player.pos.z - SURFACE_ENTRY_SPAWN.z) < 0.1, 'после эвакуации смерть возвращает на поверхность')

// Остальные проверки ниже сохраняют покрытие квартиры как legacy/home interior.
// Переходим в неё явно после проверки новой стартовой локации.
useGame.setState({ flags: { ...G().flags, bunker_mode: false } })
engine.reset({ x: -20.85, y: HOME_FLOOR_Y, z: 28.65, yaw: 0.28, pitch: -0.04 }, {})
assert.equal(X.world.streamingLimit, null, 'вне стартового бункера используется обычная потоковая дальность')

// Душ включается локальным интерактивом, показывает анимированные капли и отключает звук/воду вместе с флагом.
const showerIt = X.interactables.find((i) => i.id === 'home:shower')!
const showerFlow = X.scene.getObjectByName('home:shower-water-flow') as THREE.Group | null
assert.ok(showerIt && showerFlow && showerFlow.children.length === 2, 'поток душа собран в две инстансированные партии')
const showerColumns = showerFlow.getObjectByName('home:shower-water-columns') as THREE.InstancedMesh
const showerDrops = showerFlow.getObjectByName('home:shower-water-drops') as THREE.InstancedMesh
assert.equal(showerColumns.count, 9, 'девять непрерывных струй')
assert.equal(showerDrops.count, 27, '27 анимированных капель')
assert.equal(showerIt.prompt(), 'Включить душ')
showerIt.act()
assert.equal(G().flags.home_shower_on, true)
assert.equal(showerIt.prompt(), 'Выключить душ')
updateHomeFixtureEffects()
assert.equal(showerFlow.visible, true)
const showerDropMatrix = new THREE.Matrix4()
const showerDropPosition = new THREE.Vector3()
showerDrops.getMatrixAt(0, showerDropMatrix)
const showerY = showerDropPosition.setFromMatrixPosition(showerDropMatrix).y
const savedNow = X.now
X.now += 0.5
updateHomeFixtureEffects()
showerDrops.getMatrixAt(0, showerDropMatrix)
assert.notEqual(showerDropPosition.setFromMatrixPosition(showerDropMatrix).y, showerY, 'капли душа перемещаются вниз')
X.now = savedNow
showerIt.act()
assert.equal(G().flags.home_shower_on, false)
updateHomeFixtureEffects()
assert.equal(showerFlow.visible, false)

// Подходим пешком от точки старта к своей кровати и спим 8 часов.
walkTo(-20.75, HOME_BED.z)
const bedIt = X.interactables.find((i) => i.id === 'home:bed')!
assert.ok(bedIt && X.player.pos.distanceTo(bedIt.pos()) < 1.8, 'кровать доступна с пола квартиры')
useGame.setState({ hp: 18, stamina: 10, rad: 30, bleeding: true, time: 22.5 })
bedIt.act()
assert.equal(G().homeUi, 'sleep')
sleepAtHome(8)
await new Promise((r) => setTimeout(r, 20))
assert.equal(G().homeUi, null)
assert.equal(G().time, 30.5)
assert.ok(G().hp > 100 && !G().bleeding && G().rad === 6, 'сон восстановил силы, остановил кровь и снизил радиацию')
const autoAfterSleep = await readSave('auto')
assert.ok(autoAfterSleep && autoAfterSleep.data.time === 30.5, 'сон в кровати записал автосохранение')

// Подходим пешком к личному ящику: коллайдер фасада, складывание/изъятие и снятие экипировки.
walkTo(-19.65, HOME_STASH.z)
const stashIt = X.interactables.find((i) => i.id === 'home:stash')!
assert.ok(stashIt && X.player.pos.distanceTo(stashIt.pos()) < 1.4, 'личный ящик в радиусе взаимодействия')
const stashRay = X.phys.raycast(new THREE.Vector3(-19.5, HOME_FLOOR_Y + 0.3, HOME_STASH.z), new THREE.Vector3(1, 0, 0), 1.5, X.player.body)
assert.ok(stashRay && stashRay.owner?.kind === 'static' && stashRay.dist < 0.75, 'корпус личного ящика имеет твёрдую коллизию')
stashIt.act()
assert.equal(G().homeUi, 'stash')
useGame.setState({
  inventory: { ...G().inventory, w_pistol: 1, c_scrap: 5, q_package: 1 },
  equipped: { weapon: 'w_pistol', armor: G().equipped.armor },
  quick: ['w_pistol', null, null, null, null, null, null, null],
})
assert.equal(stashPut('q_package', 1), 0, 'сюжетный предмет остаётся у игрока')
assert.equal(stashPut('w_pistol', 1), 1)
assert.equal(G().equipped.weapon, 'fists', 'убранный в ящик единственный ствол снимается с рук')
assert.equal(G().quick[0], null, 'убранный в ящик предмет очищает быстрый слот')
assert.equal(stashDepositMaterials(), 5)
assert.equal(G().stash.c_scrap, 7)
assert.equal(stashTake('w_pistol', 1), 1)
assert.equal(G().inventory.w_pistol, 1)
useGame.setState({ homeUi: null })

// Сохранение дома (не выбрасывает на крышу) и загрузка старого сейва у южных ворот.
assert.equal(await engine.saveGame('slot1'), true)
const metas = await listSaves()
assert.match(metas.find((m) => m.slot === 'slot1')?.label ?? '', /Приёмная-9 · дом/)
await writeSave(
  'slot2',
  {
    v: 1,
    character: G().character,
    hp: 80,
    inventory: { a_9mm: 10 },
    pos: { x: 0, y: 0, z: 58, yaw: 0, pitch: 0 },
  },
  'Старые ворота',
)
assert.equal(await engine.loadGame('slot2'), true)
assert.ok(Math.hypot(X.player.pos.x, X.player.pos.z - 58) < 0.2 && X.player.pos.y < 1.5, 'старый сейв загружается у южных ворот')
assert.deepEqual(G().stash, {}, 'миграция старого сейва инициализирует пустой ящик')
assert.equal(await engine.loadGame('slot1'), true)
assert.ok(isPlayerInHome(X.player.pos.x, X.player.pos.y - 0.9, X.player.pos.z), 'загрузка домашнего сейва возвращает на 3-й этаж под крышу')
assert.equal(G().stash.c_scrap, 7, 'содержимое личного ящика сохранилось после перезагрузки')

// Гибель в пустоши и поверхностное возрождение после выхода из бункера.
X.player.invuln = 0
X.player.pos.set(240, 2, 240)
X.player.body.setTranslation(X.player.pos, true)
damagePlayer(9999)
assert.equal(G().gameOver, true)
assert.equal(X.player.dead, true)
engine.respawnAtHome()
assert.equal(G().gameOver, false)
assert.equal(X.player.dead, false)
assert.ok(G().hp > 0 && Math.abs(X.player.pos.x - SURFACE_ENTRY_SPAWN.x) < 0.1 && Math.abs(X.player.pos.z - SURFACE_ENTRY_SPAWN.z) < 0.1 && X.player.pos.y < 1.5, `после выхода возрождение остаётся на поверхности: ${X.player.pos.toArray()}`)
assert.equal(G().stash.c_scrap, 7, 'вещи в домашнем ящике целы после возрождения')

// Место компаньона дома и щиток караула у ворот.
const gateCall = X.interactables.find((i) => i.id === 'hub:gate:intercom')!
assert.ok(gateCall)
gateCall.act()
assert.equal(G().dialogue?.npc, 'bollard', 'щиток у ворот связывает с Боллардом изнутри поселения')
useGame.setState({ dialogue: null, companion: { id: 'kira', active: true, present: true, waiting: false, approval: 10 } })
removeCompanion()
X.player.pos.set(-22, 1.0, 34)
X.player.body.setTranslation(X.player.pos, true)
const homeKira = spawnCompanion()!
assert.ok(homeKira && homeKira.pos.y < 1.2, `Кира появилась на улице у входа: ${homeKira?.pos.toArray()}`)
const compSpot = X.interactables.find((i) => i.id === 'home:companion')!
compSpot.act()
assert.equal(G().flags.kira_home, true)
for (let frame = 0; frame < 60 * 28; frame++) {
  X.now += 1 / 60
  updateDoors(1 / 60)
  homeKira.update(1 / 60)
  X.phys.step()
  if (Math.abs(homeKira.pos.y - HOME_FLOOR_Y) < 0.25 && Math.hypot(homeKira.pos.x - HOME_COMPANION_SPOT.x, homeKira.pos.z - HOME_COMPANION_SPOT.z) < 0.8) break
}
assert.ok(
  Math.abs(homeKira.pos.y - HOME_FLOOR_Y) < 0.25 &&
    Math.hypot(homeKira.pos.x - HOME_COMPANION_SPOT.x, homeKira.pos.z - HOME_COMPANION_SPOT.z) < 0.85,
  `Кира поднялась с улицы, открыла дверь квартиры и дошла на своё домашнее место: ${homeKira.pos.toArray()}`,
)
X.player.pos.set(220, 2, 220)
X.player.body.setTranslation(X.player.pos, true)
for (let i = 0; i < 30; i++) homeKira.update(1 / 60)
assert.ok(Math.abs(homeKira.pos.y - HOME_FLOOR_Y) < 0.3, 'оставленная дома Кира не телепортируется за игроком в пустошь')
removeCompanion()
await deleteSave('auto')
await deleteSave('slot1')
await deleteSave('slot2')
console.log('ok   стартовый бункер + выход на поверхность: меню, сохранение, южные ворота и поверхностное возрождение; legacy-квартира')

// Этап 4: контент жилблока — убранство этажей, домовая книга, ордер №3-В, жильцы Марта и Ян и их диалоги/предыстории.
X.world.warm(-24, 26, 2)
// warm() готовит только физику и террейн; визуал (включая лампы с цепями) достраивает стриминг.
for (let i = 0; i < 4000; i++) {
  X.world.update(-24, 26, Infinity)
  let done = true
  for (let j = -2; j <= 2; j++)
    for (let k = -2; k <= 2; k++) {
      const c = X.world.chunks.get(`${Math.floor(-24 / 64) + k},${Math.floor(26 / 64) + j}`)
      if (c && !c.rendered) done = false
    }
  if (done) break
}
const martaActor = X.actors.find((a) => a.id === 'npc:marta')!
const yanActor = X.actors.find((a) => a.id === 'npc:yan')!
assert.ok(martaActor && Math.abs(martaActor.pos.y) < 0.4, 'Марта Клин дежурит в холле 1-го этажа')
assert.ok(yanActor && Math.abs(yanActor.pos.y - FLOOR_H) < 0.4, 'Ян Вебер находится в секции 2-го этажа')
for (const name of [
  'res:floor-signs',
  'res:f1:warden-desk',
  'res:f1:main-switchboard',
  'res:f1:lobby-finish',
  'res:f1:warden-parcel',
  'res:f2:curtains',
  'res:f2:jan-workbench',
  'res:f2:marta-bed-details',
  'res:f3:tomin-listening-shelf',
  'res:f3:window-odds',
  'res:exterior:porch',
  'res:exterior:house-sign',
  'res:exterior:input-cabinet',
  'res:exterior:yard-bench',
  'res:exterior:yard-urn',
  'res:f2:bed2',
  'res:f2:lockers',
  'res:f3:landing-meter',
  'res:f3:entryway',
  'res:f3:entry-mirror',
  'res:f3:kitchen',
  'res:f3:bathroom',
  'res:f3:lockers',
  'res:f3:sink',
  'res:f3:plant',
  'res:f3:sofa',
  'res:f3:curtains',
  'res:f3:table-order',
]) {
  assert.ok(X.scene.getObjectByName(name), `в сцене присутствует элемент убранства ${name}`)
}

const homeSwitch = X.interactables.find((i) => i.id === 'home:switch')!
const homeRadio = X.interactables.find((i) => i.id === 'home:radio')!
assert.ok(homeSwitch && homeRadio, 'выключатель и радио зарегистрированы как отдельные бытовые интеракции')
const circuitPanels = [...X.world.chunks.values()].flatMap((c) => {
  const found: THREE.Mesh[] = []
  c.group.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh && (Array.isArray(m.material) ? m.material : [m.material]).some((material) => material.userData.circuit === 'home:lights')) found.push(m)
  })
  return found
})
assert.ok(circuitPanels.length > 0, 'потолочные панели квартиры имеют выделенную управляемую цепь')
useGame.setState({ flags: { ...G().flags, home_lights_off: false, 'home:radio': 0, power: 0 } })
homeSwitch.act()
assert.equal(G().flags.home_lights_off, true)
assert.ok(circuitPanels.every((mesh) => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).every((material) => (material as THREE.MeshStandardMaterial).emissiveIntensity === 0)), 'выключатель гасит светящиеся панели только квартиры')
homeSwitch.act()
assert.equal(G().flags.home_lights_off, false)
assert.ok(circuitPanels.every((mesh) => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).every((material) => (material as THREE.MeshStandardMaterial).emissiveIntensity > 0)), 'выключатель возвращает панели в исходное состояние')
homeRadio.act()
assert.equal(G().flags['home:radio'], 1)
assert.equal(X.scene.getObjectByName('res:f3:radio-glow')?.visible, true)
assert.equal((X.scene.getObjectByName('res:f3:radio-glow') as THREE.PointLight).intensity, 0, 'Маяк гаснет при отключённом основном питании')
homeRadio.act()
homeRadio.act()
assert.equal(G().flags['home:radio'], 3)
assert.ok((X.scene.getObjectByName('res:f3:radio-glow') as THREE.PointLight).intensity > 0, 'восточная несущая работает автономно от сети')
homeRadio.act()
assert.equal(G().flags['home:radio'], 0)

const orderIt = X.interactables.find((i) => i.id === 'home:order')!
const ledgerIt = X.interactables.find((i) => i.id === 'home:ledger')!
assert.ok(orderIt && ledgerIt)
assert.equal(TERMINALS.home_order.medium, 'paper')
assert.equal(TERMINALS.residential_log.medium, 'paper')
orderIt.act()
assert.equal(G().terminal?.id, 'home_order')
for (const e of TERMINALS.home_order.entries) applyEffects(e.eff)
assert.equal(G().flags.read_home_order, true)
assert.equal(G().flags.tomin_note, true)
assert.ok(G().lore.includes('corpus2') && LORE.corpus2)
ledgerIt.act()
assert.equal(G().terminal?.id, 'residential_log')
for (const e of TERMINALS.residential_log.entries) applyEffects(e.eff)
assert.equal(G().flags.knows_deposit, true)
useGame.setState({ terminal: null })

// Проверка реакций Марты Клин на предыстории и выдачу свёртка комнаты №3.
for (const bg of ['courier', 'technician', 'deserter', 'sleeper'] as const) {
  useGame.setState({
    character: { ...G().character, background: bg },
    flags: { knows_deposit: true },
  })
  openDialogue('marta')
  chooseDialogue(0) // -> origin
  const available = choiceViews().filter((v) => !v.disabled)
  assert.ok(available.some((v) => v.choice.next?.startsWith('bg_')), `предыстория ${bg} открывает личную реплику у Марты`)
  closeDialogue()
}
useGame.setState({ flags: { marta_met: true, knows_deposit: true }, inventory: {} })
openDialogue('marta')
const depChoice = choiceViews().find((v) => v.choice.next === 'deposit')!
assert.ok(depChoice && !depChoice.disabled)
chooseDialogue(depChoice.idx)
assert.equal(G().inventory.d_water, 1)
assert.equal(G().inventory.m_bandage, 2)
closeDialogue()

// Диалог с соседом Яном Вебером: зацепка Томина про восточную линию.
useGame.setState({ flags: { yan_met: true, tomin_note: true }, lore: [] })
openDialogue('yan')
const clueChoice = choiceViews().find((v) => v.choice.next === 'note_clue')!
assert.ok(clueChoice && !clueChoice.disabled)
chooseDialogue(clueChoice.idx)
assert.ok(G().lore.includes('powerline'))
closeDialogue()

// Освобождение всех собственных геометрий убранства при выгрузке чанков.
const persistentVehGeos = new Set<THREE.BufferGeometry>()
currentBuggy()?.model.group.traverse((o) => { if (o instanceof THREE.Mesh) persistentVehGeos.add(o.geometry) })
currentBoat()?.model.group.traverse((o) => { if (o instanceof THREE.Mesh) persistentVehGeos.add(o.geometry) })
let homeOwned = 0, homeFreed = 0
X.scene.traverse((o) => {
  if (o instanceof THREE.Mesh && o.userData.ownedAssemblyGeometry && !persistentVehGeos.has(o.geometry)) {
    homeOwned++
    o.geometry.addEventListener('dispose', () => { homeFreed++ })
  }
})
X.world.clearAll()
clearBuggy()
clearBoat()
assert.ok(homeOwned > 0 && homeFreed === homeOwned, `освобождены все локальные буферы жилблока: ${homeFreed}/${homeOwned}`)
console.log('ok   контент корпуса 2: жильцы Марта и Ян, убранство 1–3 этажей, ордер №3-В, домовая книга и предыстории')
console.log('\nHUB OK')
