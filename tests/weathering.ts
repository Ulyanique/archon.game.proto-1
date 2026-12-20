import './stubs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import { finishPixels, finishMaterial, type Finish } from '../src/engine/finishes'
import { wearPixels, wearMaterial, wearPatch, WEAR_SIZE, type WearKind } from '../src/engine/weathering'
import { clinicWeathering } from '../src/engine/clinic-weathering'
import { HUB_BUILDINGS, rotateXZ } from '../src/engine/hub-layout'
import { batchStaticAssembly, disposeAssembly } from '../src/engine/assemblies'
import { mat, boxGeo } from '../src/engine/materials'
import { surfaceForMaterial } from '../src/engine/surfaces'

const hash=(a:Uint8Array)=>createHash('sha256').update(a).digest('hex')
for(const kind of ['limePlaster','castConcrete','paintedSteel'] as Finish[]) {
  const p=finishPixels(kind), q=finishPixels(kind)
  assert.equal(hash(p.color),hash(q.color));assert.notEqual(hash(p.color),hash(p.height))
  for(const data of [p.color,p.roughness,p.height]) {
    assert.equal(data.length,p.size*p.size*4)
    for(let y=0;y<p.size;y++)for(let c=0;c<4;c++)assert.equal(data[(y*p.size)*4+c],data[(y*p.size+p.size-1)*4+c],`${kind}: шов по U`)
    for(let x=0;x<p.size;x++)for(let c=0;c<4;c++)assert.equal(data[x*4+c],data[((p.size-1)*p.size+x)*4+c],`${kind}: шов по V`)
  }
  const m=finishMaterial(kind), tint=finishMaterial(kind,'#82958a')
  assert.equal(m,finishMaterial(kind));assert.equal(m.map,tint.map);assert.notEqual(m,tint)
  assert.equal(m.map?.colorSpace,THREE.SRGBColorSpace)
  assert.equal(m.roughnessMap?.colorSpace,THREE.NoColorSpace);assert.equal(m.bumpMap?.colorSpace,THREE.NoColorSpace)
  assert.equal(m.map?.wrapS,THREE.RepeatWrapping)
  assert.ok(m.bumpScale>0 && m.bumpScale<=.012 && m.metalness<.2)
}
assert.notEqual(hash(finishPixels('limePlaster').color),hash(finishPixels('castConcrete').color))
assert.equal(mat('limePlaster'),finishMaterial('limePlaster'))
assert.equal(surfaceForMaterial('paintedSteel'),'metal');assert.equal(surfaceForMaterial('castConcrete'),'concrete')
const uvBox=boxGeo(8,2,1,1), uv=uvBox.attributes.uv
let maxU=0;for(let i=0;i<uv.count;i++)maxU=Math.max(maxU,uv.getX(i))
assert.equal(maxU,8);uvBox.dispose()
console.log('ok   три детерминированных бесшовных PBR-набора; масштаб UV, кеш, roughness/height без sRGB и материалы контакта')

for(const kind of ['rain','splash','repair','rust','shoe','paintChip','dust'] as WearKind[]) {
  const pixels=wearPixels(kind), second=wearPixels(kind)
  assert.equal(hash(pixels),hash(second))
  let alphaSum=0, transparent=0
  for(let y=0;y<WEAR_SIZE;y++)for(let x=0;x<WEAR_SIZE;x++) {
    const a=pixels[(y*WEAR_SIZE+x)*4+3];alphaSum+=a;transparent+=Number(a===0)
    if(x===0 || y===0 || x===WEAR_SIZE-1 || y===WEAR_SIZE-1)assert.equal(a,0,`${kind}: прямоугольная кромка маски`)
  }
  assert.ok(alphaSum>10000 && transparent>WEAR_SIZE, `${kind}: пустая или полностью залитая накладка`)
  const m=wearMaterial(kind)
  assert.equal(m,wearMaterial(kind,4));assert.equal(m.depthWrite,false);assert.equal(m.userData.surfaceOverlay,true)
  assert.equal(m.polygonOffset,true);assert.equal(m.map?.wrapS,THREE.ClampToEdgeWrapping)
}
assert.notEqual(hash(wearPixels('rain',0)),hash(wearPixels('rain',1)))
// У дождевых масок больше пигмента вверху, у брызг — у земли.
const halfAlpha=(p:Uint8Array,from:number,to:number)=>{let sum=0;for(let y=from;y<to;y++)for(let x=0;x<WEAR_SIZE;x++)sum+=p[(y*WEAR_SIZE+x)*4+3];return sum}
const rain=wearPixels('rain'),splash=wearPixels('splash')
assert.ok(halfAlpha(rain,64,128)>halfAlpha(rain,0,64))
assert.ok(halfAlpha(splash,0,64)>halfAlpha(splash,64,128))
console.log('ok   семь масок без прямоугольных краёв; направление воды/брызг, ограниченные варианты и прозрачные материалы')

const placements=clinicWeathering();assert.deepEqual(placements,clinicWeathering())
assert.equal(new Set(placements.map(s=>s.id)).size,placements.length)
const clinic=HUB_BUILDINGS.find(b=>b.name==='clinic')!
for(const s of placements) {
  assert.equal(s.k,'wear');assert.equal(s.solid,undefined)
  assert.ok(s.w>0 && s.h>0 && [s.x,s.y,s.z,s.ry,s.rx].every(Number.isFinite))
  if(!s.rx) {
    const [x,z]=rotateXZ(s.x,s.z,clinic.x,clinic.z,-clinic.angle)
    if(Math.abs(z-13.784)<.01)assert.ok(x+s.w/2<=16.8 || x-s.w/2>=19.2,'износ фасада не должен заклеивать вход')
    if(s.anchor==='west-sill')assert.ok(s.y+s.h/2<=1.05,'потёк ниже подоконника, не поверх стекла')
    if(s.anchor.startsWith('downpipe-') && s.kind==='rain')assert.ok(Math.abs((s.y+s.h/2)-2.9)<.05,'потёк должен начинаться у хомута')
  }
}
const group=new THREE.Group(), patch=wearPatch('shoe',1,1,[0,0,0])
let sourceFreed=0, mergedFreed=0,sharedFreed=0
patch.geometry.addEventListener('dispose',()=>{sourceFreed++});patch.material.addEventListener('dispose',()=>{sharedFreed++})
group.add(patch);batchStaticAssembly(group);assert.equal(sourceFreed,1)
group.traverse(o=>{if(o instanceof THREE.Mesh){assert.equal(o.castShadow,false);assert.equal(o.renderOrder,1);o.geometry.addEventListener('dispose',()=>{mergedFreed++})}})
disposeAssembly(group);assert.equal(mergedFreed,1);assert.equal(sharedFreed,0)
console.log(`ok   ${placements.length} причинных накладок не закрывают вход/стекло; буферы накладок освобождаются, общие материалы сохраняются`)
console.log('\nWEATHERING OK')
