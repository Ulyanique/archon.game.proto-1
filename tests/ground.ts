import './stubs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as THREE from 'three'
import {groundLayerPixels,groundMaskPixels,hubGroundMaterial} from '../src/engine/ground-surfaces'
import {hubGroundWeights,HUB_PATHS,allowsHubGrass,segmentDistance} from '../src/engine/hub-ground-layout'
import {pavingGeometry,pavingMaterial} from '../src/engine/paving'
import {kitMesh,batchStaticAssembly,disposeAssembly} from '../src/engine/assemblies'
import {mat} from '../src/engine/materials'
import {X} from '../src/engine/ctx'
import {Physics} from '../src/engine/physics'
import {World} from '../src/engine/world'
import {createPlayer,Input,stepPlayer,STAND_H} from '../src/engine/player'
import {useGame,newCharacter} from '../src/game/store'
import {withArchetype} from '../src/game/creation'
import {siteSpecsFor} from '../src/engine/sites'
import {groundColor,siteForCell} from '../src/engine/terrain'
import {footstepSurface} from '../src/engine/surfaces'
import {isWalkable,navReset} from '../src/engine/navgrid'
const hash=(p:Uint8Array)=>createHash('sha256').update(p).digest('hex')
const geologySamples = [24, 32, 40, 48, 56].map((height) => {
  const color: [number, number, number] = [0, 0, 0]
  groundColor(3400, -650, height, 0.48, color)
  const repeated: [number, number, number] = [0, 0, 0]
  groundColor(3400, -650, height, 0.48, repeated)
  assert.deepEqual(color, repeated, 'геологические полосы детерминированы')
  assert.ok(color.every(Number.isFinite), 'цвет геологических слоёв конечен')
  return color
})
assert.ok(Math.max(...geologySamples.map((c) => c[0])) - Math.min(...geologySamples.map((c) => c[0])) > 0.025, 'склон показывает различимые широкие слои породы')
const hashes=new Set<string>()
for(const kind of ['dust','packed','gravel'] as const){
  const pixels=groundLayerPixels(kind);assert.equal(hash(pixels),hash(groundLayerPixels(kind)));hashes.add(hash(pixels))
  for(let y=0;y<128;y++)for(let c=0;c<4;c++)assert.equal(pixels[y*128*4+c],pixels[(y*128+127)*4+c])
  for(let x=0;x<128;x++)for(let c=0;c<4;c++)assert.equal(pixels[x*4+c],pixels[(127*128+x)*4+c])
}
assert.equal(hashes.size,3)
assert.equal(hash(groundMaskPixels()),hash(groundMaskPixels()))
for(const [x,z] of [[-64,0],[64,0],[0,64],[0,-64],[1000,1000]])assert.deepEqual(hubGroundWeights(x,z),[0,0,0,0])
assert.ok(hubGroundWeights(2.4,35)[1]>.9,'щебень вдоль кромки')
assert.ok(hubGroundWeights(-19.7,20)[0]>.8,'вытоптанный маршрут доставки')
assert.ok(hubGroundWeights(7,35)[2]>.6,'корневая зона')
assert.ok(!allowsHubGrass(0,35) && allowsHubGrass(7,35))
assert.equal(segmentDistance(1,1,0,0,0,0),Math.sqrt(2))
const base=mat('ground') as THREE.MeshStandardMaterial,ground=hubGroundMaterial(base)
assert.notEqual(ground,base);assert.equal(hubGroundMaterial(base),ground);assert.equal(ground.map,base.map)
const textures=ground.userData.groundTextures as Record<string,THREE.DataTexture>
for(const name of ['dust','packed','gravel'])assert.equal(textures[name].colorSpace,THREE.SRGBColorSpace)
for(const name of ['mask','bump'])assert.equal(textures[name].colorSpace,THREE.NoColorSpace)
assert.equal(textures.mask.wrapS,THREE.ClampToEdgeWrapping)
const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader} as THREE.WebGLProgramParametersWithUniforms
ground.onBeforeCompile(shader,{} as THREE.WebGLRenderer)
assert.ok(shader.vertexShader.includes('modelMatrix*vec4(transformed,1.0)'))
assert.ok(shader.fragmentShader.includes('mix(diffuseColor.rgb,hubColor,hubW.a)'))
assert.ok(shader.fragmentShader.includes('mix(hubBaseNormal,normal,hubW.a)'))
console.log('ok   грунт: детерминированные слои/маска, периодические границы, причины износа, кеш, цветовые пространства и мировые координаты shader')

for(const width of [2.6,2.8,3,4.3]){
  const g=pavingGeometry(width,2.32,71),b=pavingGeometry(width,2.32,71)
  assert.deepEqual(g.attributes.position.array,b.attributes.position.array)
  g.computeBoundingBox();const bounds=g.boundingBox!
  assert.ok(bounds.min.x>=-width/2-.001 && bounds.max.x<=width/2+.001)
  assert.ok(bounds.min.y>=0 && bounds.max.y<=.056)
  assert.equal(g.attributes.position.count/3,40)
  let up=0
  for(let i=0;i<g.attributes.position.count;i++){
    assert.ok(Number.isFinite(g.attributes.position.getX(i)) && Number.isFinite(g.attributes.normal.getY(i)))
    if(g.attributes.normal.getY(i)>.99)up++
  }
  assert.equal(up,24,'верхняя грань ориентирована вверх')
  g.dispose();b.dispose()
}
for(const kind of ['pallet','roadsideRubble'] as const){
  const a=kitMesh(kind,1),b=kitMesh(kind,1);assert.notEqual(a,b)
  batchStaticAssembly(a);let meshes=0,triangles=0,owned=0,freed=0
  a.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;if(o.userData.ownedAssemblyGeometry){owned++;o.geometry.addEventListener('dispose',()=>freed++)}}})
  assert.ok(meshes<=2 && triangles<1000);disposeAssembly(a);assert.equal(owned,freed)
}
const specs=[...siteSpecsFor(siteForCell(0,0)!).values()].flat(),slabs=specs.filter(s=>s.k==='paving' && !s.id.startsWith('hub:square:'))
assert.equal(slabs.length,HUB_PATHS.reduce((n,[ax,az,bx,bz])=>n+Math.ceil(Math.hypot(bx-ax,bz-az)/2.5),0))
assert.ok(specs.some(s=>s.k==='prop' && s.type==='crate' && s.x===-7.4 && s.z===29.6 && s.y===.64))
assert.ok(!specs.some(s=>s.k==='prop' && s.x===4 && s.z===30))
for(const s of specs.filter(s=>s.k==='bush' && s.id.startsWith('hub:detail:')))assert.ok(allowsHubGrass(s.x,s.z))
console.log('ok   плиты: фаски/сколы в 40 треугольников, конечная геометрия; два модуля в бюджете; разгрузка и чистые проходы')

X.scene=new THREE.Scene();X.phys=await Physics.create();X.now=0;X.ts=1;X.raidAlarm=0
X.props=[];X.actors=[];X.interactables=[];X.projectiles=[];X.noises=[];X.propMods={};X.fxLights=[];X.fxMeshes=[];X.lifts=[];X.doors=[]
X.ctrl=X.phys.world.createCharacterController(.02);X.ctrl.setUp({x:0,y:1,z:0});X.ctrl.enableAutostep(.42,.2,false);X.ctrl.enableSnapToGround(.3)
useGame.setState({character:withArchetype(newCharacter(),'fighter'),screen:'game',locked:true,paused:false,dialogue:null,terminal:null,menu:null,intro:false})
createPlayer(4,1.05,35);X.world=new World(X.scene,X.phys);X.world.warm(0,0,1)
// warm() готовит физику и террейн; визуальную постройку (плиты — из спеков) догоняет стриминг.
for(let i=0;i<4000&&!X.world.chunks.get('0,0')?.rendered;i++)X.world.update(0,0,Infinity)
for(let i=0;i<40;i++){stepPlayer(1/60);X.phys.step()}
assert.equal(footstepSurface(X.phys,X.player.pos,X.player.body,STAND_H),'dust')
const moveTo=(x:number,z:number)=>{
  let reached=false;Input.keys.add('KeyW')
  for(let i=0;i<500;i++){
    const p=X.player,dx=x-p.pos.x,dz=z-p.pos.z
    if(Math.hypot(dx,dz)<.12){reached=true;break}
    p.yaw=Math.atan2(-dx,-dz);stepPlayer(1/60);X.phys.step()
    assert.ok(p.pos.y<1.2,'капсула не должна взбираться на препятствия')
  }
  Input.keys.clear();assert.ok(reached,`проход к ${x},${z} перекрыт: ${X.player.pos.toArray()}`)
}
moveTo(0,35)
assert.equal(footstepSurface(X.phys,X.player.pos,X.player.body,STAND_H),'concrete')
moveTo(0,42);moveTo(0,28);moveTo(-5,28);moveTo(-5,31.5)
navReset();for(const [x,z] of [[0,35],[0,42],[-5,28]])assert.ok(isWalkable(x,z))
let freed=0,expected=0,sharedDisposed=0
Object.values(textures).forEach(t=>t.addEventListener('dispose',()=>sharedDisposed++))
X.scene.traverse(o=>{if(o instanceof THREE.Mesh && o.material===pavingMaterial()){
  assert.equal(o.castShadow,false);expected++;o.geometry.addEventListener('dispose',()=>freed++)
}})
assert.ok(expected>0)
X.world.setQuality(2,true)
X.scene.traverse(o=>{if(o instanceof THREE.Mesh && o.material===pavingMaterial())assert.equal(o.castShadow,false)})
X.world.clearAll();assert.equal(freed,expected);assert.equal(sharedDisposed,0)
X.world.warm(0,0,1)
assert.ok(X.scene.children.some(g=>g.children.some(o=>o instanceof THREE.Mesh && o.material===ground)))
X.world.clearAll()
console.log('ok   Rapier: грунт → край плиты → стыки вдоль аллеи → обход разгрузки; звук покрытия, A*, освобождение/пересборка чанка')
console.log('\nGROUND OK')
