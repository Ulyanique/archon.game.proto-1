import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { hubSquare } from '../src/engine/hub-square'
import { kitMesh, batchStaticAssembly, disposeAssembly } from '../src/engine/assemblies'
import { deviceMesh } from '../src/engine/models'
import { pavingGeometry } from '../src/engine/paving'
import { kitColliders } from '../src/engine/kit-contract'
import { siteSpecsFor } from '../src/engine/sites'
import { siteForCell } from '../src/engine/terrain'
import { rotateXZ } from '../src/engine/hub-layout'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world'
import { spawnSpec, despawnChunk } from '../src/engine/interact'
import { createPlayer, Input, stepPlayer, STAND_H } from '../src/engine/player'
import { G, useGame, newCharacter } from '../src/game/store'
import { withArchetype } from '../src/game/creation'
import { findNavPath, navReset } from '../src/engine/navgrid'
import { footstepSurface } from '../src/engine/surfaces'

const specs = [...siteSpecsFor(siteForCell(0, 0)!).values()].flat(), square = hubSquare()
assert.deepEqual(square, hubSquare())
assert.equal(new Set(square.map(s => s.id)).size, square.length)
assert.ok(square.every(s => s.id.startsWith('hub:square:')))
const slabs = square.filter(s => s.k === 'paving')
assert.equal(slabs.length, 30)
for (const s of slabs) {
  const g = pavingGeometry(s.sx, s.sz, s.seed, s.edgeWear)
  g.computeBoundingBox();assert.ok(Math.abs(g.boundingBox!.max.y + s.y - .03) < 1e-6)
  assert.ok(Math.abs(s.x) + s.sx / 2 < 7.5 && Math.abs(s.z) + s.sz / 2 < 8)
  assert.ok(s.sx < 2.94 && s.sz < 2.6, 'стыки не копланарны и не перекрываются');g.dispose()
}
for (const [x,z] of [[6,8],[14,4]]) {
  const old = specs.find(s => s.k === 'box' && s.x === x && s.z === z && s.sy >= .8)!
  assert.ok(old.hidden && old.solid === false, 'старая заглушка не оставляет коллизию')
}
const kiraSeat = square.find(s => s.id === 'hub:square:seat-kira')!
assert.ok(Math.hypot(kiraSeat.x - 5, kiraSeat.z - 8) > 2, 'место Киры не занято скамьёй')
for (const s of square.filter(s => s.k === 'kit')) {
  for (const [i,c] of kitColliders(s.kind).entries()) {
    const collider = square.find(a => a.id === `${s.id}:collision:${i}`)!, [x,z] = rotateXZ(s.x + c.x,s.z + c.z,s.x,s.z,s.ry)
    assert.ok(collider.hidden && collider.solid && Math.hypot(collider.x-x,collider.z-z)<1e-8)
  }
}
console.log('ok   площадь: 30 плит со стыками/отметкой .03, namespace и детерминизм, удаление двух заглушек, поворот коллизий')

for (const kind of ['civicBench','drainChannel'] as const) {
  const a = kitMesh(kind), b = kitMesh(kind);assert.notEqual(a,b)
  const bounds = new THREE.Box3().setFromObject(a)
  assert.ok(bounds.min.y >= -1e-6 && bounds.max.y <= 1.06)
  if(kind==='civicBench')for(const name of ['precast-foot','seat-bracket','anchor-bolt','arm-rest','seat-board','back-board'])assert.ok(a.getObjectByName(name))
  batchStaticAssembly(a)
  let meshes=0,triangles=0,owned=0,freed=0
  a.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;if(o.userData.ownedAssemblyGeometry){owned++;o.geometry.addEventListener('dispose',()=>freed++)}}})
  assert.ok(meshes<=4 && triangles<2500,`${kind}: ${meshes} мешей/${triangles} треугольников`)
  disposeAssembly(a);assert.ok(owned>0);assert.equal(owned,freed)
}
const board = deviceMesh('jobs'), other = deviceMesh('jobs')
assert.notEqual(board.g,other.g);assert.ok(board.light && board.g.children.includes(board.light))
const bounds = new THREE.Box3().setFromObject(board.g), size = bounds.getSize(new THREE.Vector3())
assert.ok(bounds.min.y>=0 && bounds.max.y<=board.size[1] && size.x<=board.size[0] && size.z<=board.size[2])
for(const name of ['upright','base-anchor','cork-face','header','notice-paper','notice-pin','printed-line','rain-cap'])assert.ok(board.g.userData.parts.includes(name))
board.g.updateMatrixWorld(true)
for(const side of [-1,1]){
  const hits=new THREE.Raycaster(new THREE.Vector3(-.77,1.63,side),new THREE.Vector3(0,0,-side),0,2).intersectObject(board.g,true)
  assert.ok(hits.length && hits[0].distance < .9,'объявления с обеих сторон находятся перед подложкой')
}
let meshes=0,owned=0,freed=0
board.g.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;if(o.userData.ownedAssemblyGeometry){owned++;o.geometry.addEventListener('dispose',()=>freed++)}}})
assert.ok(meshes<=8);disposeAssembly(board.g);disposeAssembly(other.g);assert.equal(freed,owned)
console.log('ok   скамья/водоотвод/стенд: детали, масштаб, два фасада, отдельный сигнал, пакетирование и освобождение буферов')

X.scene=new THREE.Scene();X.phys=await Physics.create();X.now=0;X.ts=1;X.raidAlarm=0
X.props=[];X.actors=[];X.interactables=[];X.projectiles=[];X.noises=[];X.propMods={};X.fxLights=[];X.fxMeshes=[];X.lifts=[];X.doors=[]
X.ctrl=X.phys.world.createCharacterController(.02);X.ctrl.setUp({x:0,y:1,z:0});X.ctrl.enableAutostep(.42,.2,false);X.ctrl.enableSnapToGround(.3)
useGame.setState({character:withArchetype(newCharacter(),'fighter'),screen:'game',locked:true,paused:false,dialogue:null,terminal:null,menu:null,intro:false,jobsOpen:false})
createPlayer(0,1.05,14);X.world=new World(X.scene,X.phys)
X.world.onActivate=c=>{for(const s of c.specs)if(s.k==='device' && s.dev==='jobs')spawnSpec(s,c.key)}
X.world.onDeactivate=c=>despawnChunk(c.key)
X.world.warm(0,0,1)
for(let i=0;i<40;i++){stepPlayer(1/60);X.phys.step()}
const walkTo=(x:number,z:number)=>{
  let reached=false;Input.keys.add('KeyW')
  for(let i=0;i<650;i++){
    const p=X.player,dx=x-p.pos.x,dz=z-p.pos.z
    if(Math.hypot(dx,dz)<.12){reached=true;break}
    p.yaw=Math.atan2(-dx,-dz);stepPlayer(1/60);X.phys.step()
    assert.ok(p.pos.y<1.2,'путь должен проходиться без прыжка/забирания на мебель')
  }
  Input.keys.clear();assert.ok(reached,`проход к ${x},${z} перекрыт: ${X.player.pos.toArray()}`)
}
walkTo(0,9);walkTo(4,8);walkTo(5,7);walkTo(4,4)
assert.equal(footstepSurface(X.phys,X.player.pos,X.player.body,STAND_H),'concrete')
walkTo(6,2.3)
const jobs = specs.find(s=>s.k==='device' && s.dev==='jobs')!, interact = X.interactables.find(i=>i.id==='dev:'+jobs.id)!
assert.ok(interact && X.player.pos.distanceTo(interact.pos())<1.7)
assert.equal(interact.prompt(),'Доска работ');interact.act();assert.equal(G().jobsOpen,true);useGame.setState({jobsOpen:false})
walkTo(8,2.5);walkTo(8,-1);walkTo(6,-.7)
assert.ok(X.player.pos.distanceTo(interact.pos())<2.1)
interact.act();assert.equal(G().jobsOpen,true);useGame.setState({jobsOpen:false})
walkTo(8,-1);walkTo(10,4);walkTo(10,7.5);walkTo(16,10.5);walkTo(18,11.5)
// Контакт сиденья/спинки и отсутствие старого блока у ног Киры.
const [sx,sz]=rotateXZ(kiraSeat.x,kiraSeat.z+.1,kiraSeat.x,kiraSeat.z,kiraSeat.ry)
const seatHit=X.phys.raycast(new THREE.Vector3(sx,1.3,sz),new THREE.Vector3(0,-1,0),1.4,X.player.body)
assert.ok(seatHit && Math.abs(seatHit.point.y-.51)<.015)
const oldHit=X.phys.raycast(new THREE.Vector3(6,1.4,8),new THREE.Vector3(0,-1,0),1.5,X.player.body)
assert.ok(oldHit && oldHit.point.y<.08)
navReset();for(const [x,z] of [[0,9],[5,7],[10,7.5],[18,11.5]])assert.ok(findNavPath(0,14,x,z))
console.log('ok   Rapier: вход → Кира → стыки площади → обе стороны доски (меню) → клиника; контакт скамьи/удаление блока и A*')
let allocated=0,released=0
X.scene.traverse(o=>{if(o instanceof THREE.Mesh && o.userData.ownedAssemblyGeometry){allocated++;o.geometry.addEventListener('dispose',()=>released++)}})
X.world.clearAll();assert.ok(allocated>0);assert.equal(released,allocated);assert.ok(!X.interactables.some(i=>i.id==='dev:'+jobs.id))
X.world.warm(0,0,1);assert.equal(X.interactables.filter(i=>i.id==='dev:'+jobs.id).length,1)
X.world.clearAll()
console.log('ok   выгрузка/пересборка: локальная геометрия освобождена, интеракция не дублируется\n\nSQUARE OK')
