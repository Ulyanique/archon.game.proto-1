import * as THREE from 'three'
import { useGame } from '../../../game/store'
import { audio } from '../../audio'
import { makeCorpse, onKill } from '../../combat'
import { X, flashLight, sparks } from '../../ctx'
import type { Actor } from '../actor'
import { invalidateActorSpatialIndex } from '../spatial-index'
import { _a } from '../actor-resources'
export function ActorDie(this: Actor, dir: THREE.Vector3, momentum: number, by: string): void {
  this.dead = true
  this.meleeWindup = 0
  if (this.runtime.cargo) this.runtime.cargo.visible = false
  if (this.runtime.clipboard) this.runtime.clipboard.visible = false
  if (this.kind === 'enemy' && this.def!.machine) {
    sparks(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(0, 1, 0), 0xffa030, 14, 6)
    flashLight(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xff9a40, 8, 0.3)
    audio.impact(this.pos, 'metal')
  }
  onKill(this, by)
  X.phys.removeBody(this.body)
  const i = X.actors.indexOf(this)
  if (i >= 0) {
    X.actors.splice(i, 1)
    invalidateActorSpatialIndex()
  }
  if (this.def?.kind === 'drone') this.vy = 0
  if (this.def?.kind === 'turret') {
    X.scene.remove(this.group)
    return
  }
  makeCorpse(this, dir.lengthSq() ? dir : _a.set(0, 0, 1), momentum)
  useGame.setState({ target: null })
}
