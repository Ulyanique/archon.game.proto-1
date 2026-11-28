// Локальный splat грунта: общий материал на четыре чанка, без прозрачных декалей.
import * as THREE from 'three'
import { hash2 } from './noise'
import { hubGroundWeights } from './hub-ground-layout'
export type GroundLayer = 'dust' | 'packed' | 'gravel'
const byte=(v:number)=>Math.max(0,Math.min(255,Math.round(v)))
function periodic(u:number,v:number,n:number,seed:number){
  const x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy
  const h=(a:number,b:number)=>hash2((a%n+n)%n,(b%n+n)%n,seed)
  const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy)
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(ix,iy),h(ix+1,iy),sx),THREE.MathUtils.lerp(h(ix,iy+1),h(ix+1,iy+1),sx),sy)
}
export function groundLayerPixels(kind:GroundLayer,size=128){
  const data=new Uint8Array(size*size*4)
  const base=kind==='dust'?[110,99,80]:kind==='packed'?[89,82,69]:[105,103,91]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const xx=x%(size-1),yy=y%(size-1),u=xx/(size-1),v=yy/(size-1),i=(y*size+x)*4
    const grain=hash2(xx,yy,281)
    let value=(periodic(u,v,5,491)-.5)*12+(periodic(u,v,24,411)-.5)*8+(grain-.5)*9
    if(kind==='gravel'){
      // Ячейки Вороного с разнесёнными центрами, не шахматные квадраты шума.
      const n=20,gx=u*n,gz=v*n,ix=Math.floor(gx),iz=Math.floor(gz)
      let nearest=10,stone=0
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        const a=ix+dx,b=iz+dz,wx=(a%n+n)%n,wz=(b%n+n)%n
        const d=Math.hypot((gx-a-.15-hash2(wx,wz,231)*.7)*1.08,gz-b-.15-hash2(wx,wz,437)*.7)
        if(d<nearest){nearest=d;stone=hash2(wx,wz,813)}
      }
      const coverage=1-THREE.MathUtils.smoothstep(nearest,.12+stone*.22,.21+stone*.22)
      value=THREE.MathUtils.lerp(-7+(grain-.5)*9,(stone-.5)*24+(grain-.5)*10,coverage)
    }
    for(let c=0;c<3;c++)data[i+c]=byte(base[c]+value)
    data[i+3]=255
  }
  return data
}
export function groundMaskPixels(size=256){
  const data=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const weights=hubGroundWeights(x/(size-1)*128-64,y/(size-1)*128-64)
    for(let c=0;c<4;c++)data[(y*size+x)*4+c]=byte(weights[c]*255)
  }
  return data
}
function texture(data:Uint8Array,size:number,color:boolean,repeat=true){
  const t=new THREE.DataTexture(data,size,size)
  t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace
  t.wrapS=t.wrapT=repeat?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return t
}
let material:THREE.MeshStandardMaterial|undefined
/** Вне маски точно сохраняет прежний грунт. Общие текстуры не принадлежат чанку. */
export function hubGroundMaterial(base:THREE.MeshStandardMaterial){
  if(material)return material
  const dust=texture(groundLayerPixels('dust'),128,true),packed=texture(groundLayerPixels('packed'),128,true),gravel=texture(groundLayerPixels('gravel'),128,true)
  const mask=texture(groundMaskPixels(),256,false,false)
  const height=new Uint8Array(128*128*4)
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const i=(y*128+x)*4,h=byte(128+(hash2(x%127,y%127,611)-.5)*42)
    height[i]=height[i+1]=height[i+2]=h;height[i+3]=255
  }
  const bump=texture(height,128,false);bump.repeat.set(4,4)
  material=base.clone();material.name='hub-ground-splat';material.bumpMap=bump;material.bumpScale=.012
  material.userData.groundTextures={dust,packed,gravel,mask,bump}
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{hubDust:{value:dust},hubPacked:{value:packed},hubGravel:{value:gravel},hubMask:{value:mask}})
    shader.vertexShader='varying vec2 vHubXZ;\n'+shader.vertexShader
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHubXZ=(modelMatrix*vec4(transformed,1.0)).xz;')
    shader.fragmentShader='varying vec2 vHubXZ;\nuniform sampler2D hubDust,hubPacked,hubGravel,hubMask;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec4 hubW=texture2D(hubMask,(vHubXZ+64.0)/128.0);
      vec3 hubD=texture2D(hubDust,vHubXZ/2.6).rgb;
      vec3 hubP=texture2D(hubPacked,vHubXZ/2.1).rgb;
      vec3 hubG=texture2D(hubGravel,vHubXZ/1.3).rgb;
      vec3 hubColor=mix(mix(hubD,hubP,hubW.r),hubG,hubW.g);
      hubColor=mix(hubColor,hubColor*vec3(.72,.78,.61),hubW.b);
      diffuseColor.rgb=mix(diffuseColor.rgb,hubColor,hubW.a);`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(mix(.97,.88,hubW.r),.98,hubW.g)*(1.0-hubW.b*.05),hubW.a);')
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>','vec3 hubBaseNormal=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(hubBaseNormal,normal,hubW.a));')
  }
  material.customProgramCacheKey=()=> 'hub-ground-splat-v1'
  return material
}
