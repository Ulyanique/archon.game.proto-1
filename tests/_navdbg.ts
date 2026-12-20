import './stubs'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { Physics } from '../src/engine/physics'
import { heightAt } from '../src/engine/terrain'
import { useGame } from '../src/game/store'
import { World } from '../src/engine/world'
import { spawnSpec } from '../src/engine/interact'
import { Actor } from '../src/engine/actors'
X.scene = new THREE.Scene(); X.phys = await Physics.create()
X.props = []; X.actors = []; X.interactables = []; X.fxLights = []; X.fxMeshes = []; X.now = 0; X.ts = 1
X.ctrl = X.phys.world.createCharacterController(0.02); X.ctrl.setUp({x:0,y:1,z:0}); X.ctrl.enableAutostep(0.42,0.2,false); X.ctrl.enableSnapToGround(0.3); X.ctrl.setMaxSlopeClimbAngle(0.94); X.ctrl.setApplyImpulsesToDynamicBodies(true)
X.world = new World(X.scene, X.phys)
X.world.onActivate = () => {}
useGame.setState({ screen: 'game', paused: false, time: 9, flags: {} })
const m = (globalThis as any)
console.log('module keys', Object.keys(await import('../src/engine/actors')).slice(0,10))
