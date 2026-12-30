// Восстановленные бетонные плиты: фаска, оббитые углы, малая разнотонность.
import * as THREE from 'three'
import { finishMaterial } from './finishes'
import { mulberry } from './noise'
import { setupCsmMaterial } from './shadow-csm'
let material:THREE.MeshStandardMaterial|undefined
export function pavingMaterial(){
  // Клон не переносит onBeforeCompile фабрики — CSM-хук ставим заново, иначе
  // при включённом CSM плиты освещаются всеми каскадами сразу и пересвечены.
  if(!material){material=setupCsmMaterial(finishMaterial('castConcrete').clone());material.name='salvaged-paving';material.vertexColors=true;material.userData.groundDetail=true}
  return material
}
/** Нижняя кромка .002, верх .055 м. Коллизия — низкий консервативный конверт.
 * edgeWear .1–1 задаёт глубину сколов; короткие кромки не самопересекаются. */
export function pavingGeometry(width:number,length:number,seed:number,edgeWear=1){
  const r=mulberry(seed),w=width/2,d=length/2,cut=()=>Math.min(width*.2,length*.2,.035+r()*.11)*Math.max(.1,Math.min(1,edgeWear))
  const a=cut(),b=cut(),c=cut(),e=cut()
  const outline=[[-w+a,-d],[w-b,-d],[w,-d+b],[w,d-c],[w-c,d],[-w+e,d],[-w,d-e],[-w,-d+a]]
  const pos:number[]=[],uv:number[]=[],colors:number[]=[],tone=.63+r()*.16
  const vert=(p:number[],color:number)=>{pos.push(...p);uv.push(p[0]/1.5,p[2]/1.5);colors.push(color,color*.99,color*.96)}
  const tri=(a:number[],b:number[],c:number[],shade:number)=>{vert(a,shade);vert(b,shade);vert(c,shade)}
  for(let i=0;i<8;i++){
    const j=(i+1)%8,[x,z]=outline[i],[xx,zz]=outline[j]
    const top=[x*.99,.055,z*.99],next=[xx*.99,.055,zz*.99],shoulder=[x,.041,z],ns=[xx,.041,zz],bottom=[x,.002,z],nb=[xx,.002,zz]
    tri([0,.055,0],next,top,tone)
    tri(top,next,shoulder,tone*.94);tri(next,ns,shoulder,tone*.94)
    tri(shoulder,ns,bottom,tone*.82);tri(ns,nb,bottom,tone*.82)
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals()
  return g
}
