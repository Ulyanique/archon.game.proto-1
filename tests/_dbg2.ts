import './stubs'
import * as THREE from 'three'
import { X } from '../src/engine/ctx'
import { WorldEvents } from '../src/engine/events'
import { useGame, G } from '../src/game/store'
import { rollEvent } from '../src/game/events'
X.scene = new THREE.Scene(); X.player = { pos: new THREE.Vector3(1200, 1, 900), body: {} } as any
X.props = []; X.actors = []; X.interactables = []; X.fxLights = []; X.fxMeshes = []; X.now = 100
useGame.setState({ screen: 'game', paused: false, time: 9.5, flags: {} })
const we = new WorldEvents()
const ci = Math.floor(1200 / 128), cj = Math.floor(900 / 128)
console.log('cell', ci, cj, 'roll', rollEvent(ci, cj, 9.5, 1500))
try { we.update() } catch (e: any) { console.log('ERR', e.message) }
console.log('near', we.near, 'flags', JSON.stringify(G().flags).slice(0, 200))
