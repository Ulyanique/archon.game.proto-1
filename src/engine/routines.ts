// Короткие мирные циклы хаба. Никаких телепортаций, лута или изменения сюжетных флагов.
import { HUB_BUILDINGS, rotateXZ } from './hub-layout'
export type RoutineAction = 'wait' | 'inspect' | 'sort' | 'lift'
export interface RoutineStop { x:number; z:number; yaw:number; seconds:number; action:RoutineAction; cargo?:boolean }
export interface RoutineDef { id:string; speed:number; stops:readonly RoutineStop[] }
const clinic=HUB_BUILDINGS.find(b=>b.name==='clinic')!
const court=(x:number,z:number,yaw:number,seconds:number,action:RoutineAction):RoutineStop=>{
  const [px,pz]=rotateXZ(x,z,18,18,clinic.angle);return {x:px,z:pz,yaw:yaw+clinic.angle,seconds,action}
}
export const HUB_ROUTINES:Readonly<Record<string,RoutineDef>>={
  ivonne:{id:'clinic-round',speed:1.25,stops:[court(9,10,0,0,'wait'),court(18.5,9.4,0,0,'wait'),court(20.7,12.4,0,17,'inspect'),court(15.2,9.4,Math.PI,13,'inspect')]},
  ruth:{id:'clinic-wait',speed:.95,stops:[court(14.4,9.4,Math.PI,8,'wait'),court(13.5,10.8,Math.PI,26,'wait')]},
  tim:{id:'market-supply',speed:1.35,stops:[
    {x:-19.7,z:17.6,yaw:2.25,seconds:3,action:'lift',cargo:true},
    {x:-19.7,z:21,yaw:0,seconds:0,action:'wait'},
    {x:-8.2,z:23.3,yaw:0,seconds:3,action:'lift',cargo:false},
    {x:-19.7,z:21,yaw:-Math.PI/2,seconds:0,action:'wait'},
  ]},
  oskar:{id:'market-sort',speed:1,stops:[
    {x:-14,z:16.3,yaw:0,seconds:20,action:'sort'},
    {x:-14.7,z:16.1,yaw:0,seconds:8,action:'inspect'},
  ]},
}
export interface RoutineWalker {
  pos:{x:number;z:number}; walkTo(x:number,z:number,speed:number,dt:number,stop:number,fly?:boolean,precise?:boolean):boolean
  move(x:number,z:number,speed:number,dt:number):void; turnTo(yaw:number,dt:number,rate:number):void
}
export class NpcRoutine {
  index=0; elapsed=0; carrying=false
  phase:'travel'|'activity'|'yield'|'blocked'='travel'
  private stalled=0; private retry=0; private lastX=NaN;private lastZ=NaN
  constructor(public readonly def:RoutineDef){}
  get stop(){return this.def.stops[this.index]}
  get action():RoutineAction|null{return this.phase==='activity'?this.stop.action:null}
  /** Пауза не съедает длительность занятия. После преграды не пересчитываем A* каждый кадр. */
  update(dt:number,a:RoutineWalker,paused=false){
    if(paused){this.phase='yield';this.stalled=0;this.lastX=a.pos.x;this.lastZ=a.pos.z;a.move(0,0,0,dt);return}
    if(this.retry>0){this.retry=Math.max(0,this.retry-dt);this.phase='blocked';a.move(0,0,0,dt);return}
    const s=this.stop
    const distance=Math.hypot(s.x-a.pos.x,s.z-a.pos.z)
    if(distance>.25){
      this.phase='travel';this.elapsed=0
      const moved=Math.hypot(a.pos.x-this.lastX,a.pos.z-this.lastZ)
      this.stalled=Number.isFinite(moved)&&moved<dt*.08?this.stalled+dt:0
      this.lastX=a.pos.x;this.lastZ=a.pos.z
      if(this.stalled>8){this.retry=5;this.stalled=0;a.move(0,0,0,dt);return}
      a.walkTo(s.x,s.z,this.def.speed,dt,.22,false,true);return
    }
    this.stalled=0;this.lastX=a.pos.x;this.lastZ=a.pos.z
    this.phase='activity';a.move(0,0,0,dt);a.turnTo(s.yaw,dt,2)
    this.elapsed+=dt
    if(this.elapsed>=s.seconds){
      if(s.cargo!==undefined)this.carrying=s.cargo
      this.index=(this.index+1)%this.def.stops.length;this.elapsed=0;this.phase='travel'
    }
  }
}
export function routineFor(npcId:string,id:string,hour:number){
  const h=((hour%24)+24)%24
  return id==='npc:'+npcId && h>=6 && h<18 ? HUB_ROUTINES[npcId] : undefined
}
