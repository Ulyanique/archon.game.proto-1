// Единая схема мощения и следов использования. Метры, мировые XZ хаба.
import { noise2, smooth } from './noise'
export const HUB_PATHS = [
  [0,47,0,9,4.3],[-3,7,-14,19,3],[-3,-2,-18,-9,3],
  [5,5,18,11.5,2.8],[7,-3,22,-9,2.6],
] as const
const footpaths = [
  [-14,19,-8.2,23.3,1.2],[-19.7,17.6,-19.7,20.2,1],[-19.7,20.2,-16.5,19.4,1.15],[-16.5,19.4,-8.2,23.3,1.15],
  [-8.2,23.3,-7.5,30,1.1],[2,26,8,25,1],[0,47,0,51,3.5],
] as const
export function segmentDistance(x:number,z:number,ax:number,az:number,bx:number,bz:number) {
  const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)))
  return Math.hypot(x-ax-dx*t,z-az-dz*t)
}
/** r: уплотнение, g: щебёночная подушка, b: корневой/влажный грунт, a: локальное влияние. */
export function hubGroundWeights(x:number,z:number):[number,number,number,number] {
  const influence=1-smooth(49,61,Math.max(Math.abs(x),Math.abs(z)))
  if(!influence)return [0,0,0,0]
  const n=noise2(x*.85+12,z*.85-7)*.18
  let packed=0,gravel=0,roots=0
  for(const [ax,az,bx,bz,w] of HUB_PATHS){
    const d=segmentDistance(x,z,ax,az,bx,bz)
    packed=Math.max(packed,1-smooth(w/2,w/2+2,d+n))
    gravel=Math.max(gravel,1-smooth(.22,1.25,Math.abs(d-w/2)+n))
  }
  for(const [ax,az,bx,bz,w] of footpaths){
    const d=segmentDistance(x,z,ax,az,bx,bz)
    packed=Math.max(packed,(1-smooth(w*.3,w*.5+.65,d+n))*.95)
  }
  // Прилавок и разгрузка: щебень под опорами, утоптанные подходы вокруг.
  for(const [cx,cz,rx,rz] of [[-14,18.4,4.2,2.8],[-8.2,29.8,2.5,2.2],[-8.2,24.1,1.5,1.1]]){
    const d=Math.hypot((x-cx)/rx,(z-cz)/rz)
    packed=Math.max(packed,1-smooth(.55,1.4,d+n*.15))
    gravel=Math.max(gravel,(1-smooth(.7,1.15,d+n*.15))*.7)
  }
  for(const [cx,cz] of [[7,35],[-9,35],[-34,31],[-36,26],[27,39]]){
    roots=Math.max(roots,(1-smooth(.6,3.6,Math.hypot(x-cx,z-cz)+n))*.8)
  }
  roots*=1-packed*.9
  return [packed,gravel,roots,influence]
}
export function allowsHubGrass(x:number,z:number){
  const [packed,gravel]=hubGroundWeights(x,z)
  return packed<.48 && gravel<.5
}
