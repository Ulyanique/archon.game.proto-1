// Авторские маски причинного износа: потёк, цоколь, ремонт, контакт и кромки.
// Нормаль плоской накладки +Z; она не создаёт физику и не меняет проходимость.
import * as THREE from 'three'
import { hash2 } from './noise'

export type WearKind = 'rain' | 'splash' | 'repair' | 'rust' | 'shoe' | 'paintChip' | 'dust'
export const WEAR_SIZE = 128
const smooth = (a: number,b: number,v: number) => THREE.MathUtils.smoothstep(v,a,b)
export function wearPixels(kind: WearKind, variant = 0, size = WEAR_SIZE) {
  variant=Math.abs(Math.floor(variant))%4
  const data=new Uint8Array(size*size*4)
  const color: Record<WearKind,number[]> = {rain:[80,76,56],splash:[83,73,49],repair:[178,176,155],rust:[125,67,35],shoe:[99,87,63],paintChip:[88,91,83],dust:[155,139,103]}
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=x/(size-1),v=y/(size-1),grain=hash2(x,y,31+variant),coarse=hash2(x>>3,y>>3,86+variant)
    const edge=smooth(0,.06,u)*(1-smooth(.94,1,u))*smooth(0,.035,v)*(1-smooth(.97,1,v))
    let a=0
    if(kind==='rain' || kind==='rust') {
      // Вода начинается сверху, распадается на струйки и затухает к низу.
      for(let j=0;j<4;j++) {
        const cx=.24+hash2(j,variant,6)*.52+.015*Math.sin(v*18+j), w=.012+hash2(j,0,99)*.035
        const length=.3+hash2(j,variant,5)*.7, down=1-v
        a+=Math.exp(-(((u-cx)/w)**2))*(1-smooth(length*.45,length,down))*(.22+grain*.22)
      }
    } else if(kind==='splash') {
      const top=.45+.15*Math.sin(u*24)+.13*coarse
      a=(1-smooth(.06,top,v))*(.25+grain*.22)
      if(v>top*.8 && grain>.95) a+=.18*(1-v)
    } else if(kind==='repair') {
      const xx=Math.abs((u-.5)*2), yy=Math.abs((v-.5)*2)
      const irregular=.82+.06*Math.sin(v*47)+.04*Math.sin(u*35)+coarse*.06
      a=(1-smooth(irregular-.04,irregular,Math.max(xx,yy)))*(.88+grain*.1)
    } else if(kind==='paintChip') {
      const centre=.5+.12*Math.sin(v*24)+.1*Math.sin(v*61)
      a=(1-smooth(.05,.3,Math.abs(u-centre)))*(grain>.42 && coarse>.23 ? .82 : 0)
    } else {
      const d=((u-.5)/.5)**2+((v-.5)/.48)**2
      a=(1-smooth(.15,1,d))*(kind==='dust'?.2:.29)
      if(kind==='shoe') a*=.3+.7*(grain>.52?1:0)*(.5+.5*Math.sin(v*150+u*12)**2)
      else a*=.65+grain*.35
    }
    const i=(y*size+x)*4
    for(let c=0;c<3;c++)data[i+c]=Math.max(0,Math.min(255,Math.round(color[kind][c]+(grain-.5)*12)))
    data[i+3]=Math.min(255,Math.round(a*edge*255))
  }
  return data
}
const masks=new Map<string,THREE.MeshStandardMaterial>()
export function wearMaterial(kind: WearKind, variant = 0) {
  variant=Math.abs(Math.floor(variant))%4
  const key=kind+':'+variant
  let m=masks.get(key);if(m)return m
  const t=new THREE.DataTexture(wearPixels(kind,variant),WEAR_SIZE,WEAR_SIZE,THREE.RGBAFormat)
  t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true
  m=new THREE.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:kind==='shoe'?.72:1,metalness:kind==='paintChip'?.35:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  m.name='wear:'+key;m.userData.surfaceOverlay=true;masks.set(key,m);return m
}
/** Не меняет родительские материалы или общую геометрию. Поза — в локальных метрах. */
export function wearPatch(kind: WearKind,w:number,h:number,pos:number[],rot:number[] = [],variant=0) {
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),wearMaterial(kind,variant))
  mesh.name='wear:'+kind;mesh.position.set(pos[0],pos[1],pos[2]);mesh.rotation.set(rot[0]??0,rot[1]??0,rot[2]??0,'YXZ')
  mesh.castShadow=false;mesh.receiveShadow=true;mesh.renderOrder=1
  // Эта геометрия собственная; пакетировщик может перенести её и освободить исходник.
  mesh.userData.ownedAssemblyGeometry=true
  return mesh
}
