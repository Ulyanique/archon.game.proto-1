// Небольшие процедурные PBR-наборы. Без DOM, файлов текстур и случайности кадра.
import * as THREE from 'three'
import { hash2 } from './noise'

export type Finish = 'limePlaster' | 'castConcrete' | 'paintedSteel'
export const FINISH_SIZE = 128
export interface FinishPixels { size: number; color: Uint8Array; roughness: Uint8Array; height: Uint8Array }
const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
/** Периодический value noise: края тайла сходятся и по значению, и по производной. */
function periodic(u: number, v: number, n: number, seed: number) {
  const x = u * n, y = v * n, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
  const wrap = (i: number) => ((i % n) + n) % n
  const h = (a: number, b: number) => hash2(wrap(a), wrap(b), seed)
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(ix,iy),h(ix+1,iy),sx),THREE.MathUtils.lerp(h(ix,iy+1),h(ix+1,iy+1),sx),sy)
}
export function finishPixels(kind: Finish, size = FINISH_SIZE): FinishPixels {
  const color = new Uint8Array(size * size * 4), roughness = new Uint8Array(color.length), height = new Uint8Array(color.length)
  const base = kind === 'limePlaster' ? [186,184,166] : kind === 'castConcrete' ? [132,137,131] : [242,242,237]
  for (let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=x/(size-1), v=y/(size-1), i=(y*size+x)*4
    const broad=periodic(u,v,4,101)-.5, fine=periodic(u,v,32,208)-.5, grain=periodic(u,v,64,77)-.5
    const pore=kind==='castConcrete' ? Math.max(0,grain-.22)*70 : 0
    const variation=kind==='paintedSteel' ? broad*3+fine*2 : broad*13+fine*9+grain*7-pore
    const h=kind==='paintedSteel' ? 128+fine*5 : 128+fine*55+grain*35-pore*2
    const rough=kind==='paintedSteel' ? 187+fine*22 : kind==='limePlaster' ? 239+fine*15 : 224+fine*20
    for(let c=0;c<3;c++){color[i+c]=clamp(base[c]+variation);roughness[i+c]=clamp(rough);height[i+c]=clamp(h)}
    color[i+3]=roughness[i+3]=height[i+3]=255
  }
  return { size, color, roughness, height }
}
function texture(data: Uint8Array, size: number, color: boolean) {
  const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat)
  t.colorSpace=color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS=t.wrapT=THREE.RepeatWrapping
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
}
const sets=new Map<Finish,{map:THREE.DataTexture;roughnessMap:THREE.DataTexture;bumpMap:THREE.DataTexture}>()
const finishes=new Map<string,THREE.MeshStandardMaterial>()
/** Общие материалы живут столько же, сколько библиотека. Не dispose при выгрузке чанка. */
export function finishMaterial(kind: Finish, tint = '#ffffff') {
  const key=kind+':'+tint
  let m=finishes.get(key);if(m)return m
  let maps=sets.get(kind)
  if(!maps){const p=finishPixels(kind);maps={map:texture(p.color,p.size,true),roughnessMap:texture(p.roughness,p.size,false),bumpMap:texture(p.height,p.size,false)};sets.set(kind,maps)}
  m=new THREE.MeshStandardMaterial({...maps,color:tint,roughness:1,metalness:kind==='paintedSteel'?.12:0,bumpScale:kind==='paintedSteel'?.0007:kind==='limePlaster'?.012:.008})
  m.name=key;finishes.set(key,m);return m
}
