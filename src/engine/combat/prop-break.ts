import * as THREE from 'three'
import { audio } from '../audio'
import type { Prop } from '../ctx'
import { X, sparks } from '../ctx'
import { removeProp } from '../interact/prop-parts/removal'

/** Remove a broken cover prop and persist a tombstone so streamed chunks cannot respawn it. */
export function breakProp(prop: Prop, point: THREE.Vector3, normal: THREE.Vector3) {
  if (prop.dead) return
  if (prop.id) X.propMods[prop.id] = [0, -9999, 0]
  sparks(point, normal, 0xb47b4e, 16, 7)
  audio.impact(point, 'wood')
  removeProp(prop)
}
