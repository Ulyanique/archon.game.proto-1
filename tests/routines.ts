import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { HUB_ROUTINES, NpcRoutine, routineFor } from '../src/engine/routines'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { World } from '../src/engine/world'
import { spawnSpec, despawnChunk, updateDoors } from '../src/engine/interact'
import { createPlayer } from '../src/engine/player'
import { useGame, G, newCharacter } from '../src/game/store'
import { withArchetype } from '../src/game/creation'
import { closeDialogue } from '../src/game/logic'

assert.ok(routineFor('tim','npc:tim',9));assert.equal(routineFor('tim','hn:1',9),undefined)
assert.equal(routineFor('tim','npc:tim',22),undefined);assert.equal(routineFor('crowe','npc:crowe',9),undefined)
const fake={pos:{x:0,z:0},move(){},turnTo(){},walkTo(){return false}}
const paused=new NpcRoutine({id:'test',speed:1,stops:[{x:0,z:0,yaw:0,seconds:10,action:'inspect'}]})
paused.update(2,fake);paused.update(5,fake,true);assert.equal(paused.elapsed,2);paused.update(1,fake);assert.equal(paused.elapsed,3)
const blocked=new NpcRoutine(HUB_ROUTINES.tim)
for(let i=0;i<100;i++)blocked.update(.1,fake)
assert.equal(blocked.phase,'blocked');assert.equal(blocked.index,0);assert.deepEqual(fake.pos,{x:0,z:0})
console.log('ok   расписание ограничено хабом/днём; диалоговая пауза не ест занятие; преграда не вызывает телепортацию')

X.scene=new THREE.Scene();X.phys=await Physics.create();X.now=0;X.ts=1;X.raidAlarm=0
X.props=[];X.actors=[];X.interactables=[];X.projectiles=[];X.noises=[];X.propMods={};X.fxLights=[];X.fxMeshes=[];X.lifts=[];X.doors=[]
X.ctrl=X.phys.world.createCharacterController(.02);X.ctrl.setUp({x:0,y:1,z:0});X.ctrl.enableAutostep(.42,.2,false);X.ctrl.enableSnapToGround(.3)
useGame.setState({character:withArchetype(newCharacter(),'fighter'),time:9.5,flags:{},screen:'game',locked:true,paused:false})
createPlayer(0,1,40)
X.world=new World(X.scene,X.phys)
X.world.onActivate=c=>{for(const s of c.specs)if(s.k==='door'||s.k==='prop'||(s.k==='npc'&&HUB_ROUTINES[s.npc]))spawnSpec(s,c.key)}
X.world.onDeactivate=c=>despawnChunk(c.key)
X.world.warm(0,0,1)
const actors=X.actors.filter(a=>HUB_ROUTINES[a.npcId??'']);assert.equal(actors.length,4)
const visits=new Map(actors.map(a=>[a.npcId!,new Set<number>()])), start=new Map(actors.map(a=>[a.npcId!,a.pos.clone()]))
let carried=false
for(let frame=0;frame<60*180;frame++){
  X.now+=1/60;updateDoors(1/60)
  for(const a of actors){a.update(1/60);if(a.routine?.phase==='activity')visits.get(a.npcId!)!.add(a.routine.index);if(a.routine?.carrying)carried=true}
  X.phys.step()
}
for(const a of actors){
  console.log(a.npcId,'visits',[...visits.get(a.npcId!)!],a.pos.toArray(),a.routine?.phase,a.routine?.index)
  assert.ok(a.pos.distanceTo(start.get(a.npcId!)!)>.5,`${a.name} не покинул исходную точку`)
  assert.ok(visits.get(a.npcId!)!.size>=2,`${a.name} не достиг двух мест занятия`)
  assert.ok(Math.abs(a.pos.y)<.5,'актёр не должен стоять на крыше или проваливаться')
}
assert.ok(carried)
const oskar=actors.find(a=>a.npcId==='oskar')!
oskar.render(1,1/60);assert.ok(oskar.group.getObjectByName('routine-clipboard'))
const old=oskar.pos.clone(),elapsed=oskar.routine!.elapsed
const playerOld=X.player.pos.clone();X.player.pos.copy(oskar.pos).add(new THREE.Vector3(1,0,0))
oskar.update(1/60);X.phys.step();assert.equal(oskar.routine!.phase,'yield');assert.equal(oskar.routine!.elapsed,elapsed)
X.player.pos.copy(playerOld)
const talk=X.interactables.find(i=>i.id==='talk:'+oskar.id)!
assert.ok(talk && talk.prompt()?.includes(oskar.name));talk.act();assert.equal(G().dialogue?.npc,'oskar');assert.equal(oskar.talking,true)
for(let i=0;i<60;i++){oskar.update(1/60);X.phys.step()}
assert.ok(oskar.pos.distanceTo(old)<.05);assert.equal(oskar.routine!.elapsed,elapsed)
closeDialogue();assert.equal(oskar.talking,false)
useGame.setState({time:23});oskar.update(1/60);assert.equal(oskar.routine,undefined)
const tim=actors.find(a=>a.npcId==='tim')!
tim.routine!.carrying=true;tim.render(1,.2)
const cargo=tim.group.getObjectByName('routine-cargo') as THREE.Mesh
assert.equal(cargo.visible,true)
tim.talking=true;tim.render(1,.2);assert.equal(cargo.visible,true,'разговор не должен заставлять груз исчезнуть')
tim.talking=false
const geometry=cargo.geometry
X.world.clearAll();assert.equal(X.actors.length,0)
X.world.warm(0,0,1);assert.equal(X.actors.filter(a=>HUB_ROUTINES[a.npcId??'']).length,4)
useGame.setState({time:9.5})
const nextTim=X.actors.find(a=>a.npcId==='tim')!;nextTim.update(1/60);nextTim.render(1,.2)
assert.equal((nextTim.group.getObjectByName('routine-cargo') as THREE.Mesh).geometry,geometry,'повторная загрузка использует общую геометрию груза')
assert.equal(nextTim.routine?.index,0)
X.world.clearAll()
console.log('ok   180 секунд настоящей Rapier-симуляции: переходы, занятия, переноска, диалоговая пауза, ночь и выгрузка')
console.log('\nROUTINES OK')
