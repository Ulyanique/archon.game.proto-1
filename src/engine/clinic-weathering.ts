// Износ привязан к конструкции медпункта. Координаты до разворота здания.
import type { Spec } from './sites'
import type { WearKind } from './weathering'
import { HUB_BUILDINGS, rotateXZ } from './hub-layout'

export function clinicWeathering(): Spec[] {
  const out: Spec[]=[]
  const clinic=HUB_BUILDINGS.find((b)=>b.name==='clinic')!
  const mark=(anchor:string,kind:WearKind,x:number,y:number,z:number,w:number,h:number,ry=0,rx=0,variant=0)=>{
    const [px,pz]=rotateXZ(x,z,clinic.x,clinic.z,clinic.angle)
    out.push({id:`hub:weather:${anchor}`,k:'wear',kind,x:px,y,z:pz,w,h,ry:ry+clinic.angle,rx,variant,anchor})
  }
  // Низ стены: брызги с грунта. Ни одна накладка не перекрывает дверной створ.
  for(const [i,x] of [14.7,16,20.2,21.5].entries()) mark(`north-base-${i}`,'splash',x,.26,13.784,1.3,.48,Math.PI,0,i)
  // Боковой цоколь выступает на 3.5 см относительно штукатурки.
  for(const [i,z] of [14.9,16.2,18,20,21.3].entries()) {
    mark(`west-plinth-${i}`,'splash',13.249,.205,z,.95,.38,-Math.PI/2,0,i%4)
    mark(`east-plinth-${i}`,'splash',22.751,.205,z,.95,.38,Math.PI/2,0,(i+1)%4)
  }
  // Вода от хомута/водостока и его выпуска, а не потёки посреди сухого проёма.
  mark('downpipe-west-wall','rain',13.284,1.58,14.42,.36,2.55,-Math.PI/2,0,1)
  mark('downpipe-east-wall','rain',22.716,1.58,14.42,.36,2.55,Math.PI/2,0,2)
  mark('downpipe-west-outlet','splash',13.15,.018,14.6,.95,.75,0,-Math.PI/2,2)
  mark('downpipe-east-outlet','splash',22.9,.018,14.6,.95,.75,0,-Math.PI/2,1)
  // Под кронштейнами наружного блока: две узкие дорожки ржавой воды.
  for(const [i,x] of [14.86,15.54].entries()) mark(`condenser-fastener-${i}`,'rust',x,2.12,13.784,.12,.75,Math.PI,0,i)
  // Ремонт штукатурки и тонкие старые потёки под подоконником, ниже стекла.
  mark('west-replaster','repair',13.283,.84,15.8,1.05,.65,-Math.PI/2,0,1)
  mark('west-sill','rain',13.284,.82,18,.9,.45,-Math.PI/2,0,3)
  // Контакт у порога и под местом ожидания: плоские, бесколлизионные маски.
  mark('threshold-traffic','shoe',18,.128,13.9,2.1,.35,0,-Math.PI/2)
  mark('threshold-inner','shoe',18,.108,14.65,1.35,.65,0,-Math.PI/2,3)
  mark('threshold-approach','dust',18,.02,13.35,2.4,1.8,0,-Math.PI/2,1)
  mark('waiting-feet','shoe',13.5,.055,11.1,1.8,.55,0,-Math.PI/2,2)
  // Анкерные основания навеса: ржавчина там, где краска повреждена крепежом.
  for(const [i,[x,z]] of [[12.15,10.7],[16.25,10.7],[12.15,12.3],[16.25,12.3]].entries()) {
    mark(`canopy-anchor-${i}`,'rust',x,.057,z,.28,.28,0,-Math.PI/2,i)
  }
  // Автомат не принадлежит повёрнутому фундаменту клиники: его координаты мировые.
  out.push({id:'hub:weather:vending-contact',k:'wear',kind:'shoe',x:11.72,y:.018,z:17,w:.85,h:1.05,ry:1.57,rx:-Math.PI/2,anchor:'vending-contact'})
  return out
}
