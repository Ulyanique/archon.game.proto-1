import * as THREE from 'three'
import { ActorHitResponse } from './actor-hit-response'
// Только внутреннее состояние; экземпляр не делится между сущностями.
export class ActorRuntime {
  coverFrom = new THREE.Vector3()
  readonly hitResponse = new ActorHitResponse()
  impactStop = 0

  routineBlend = 0

  routineArm = 0

  cargo?: THREE.Object3D

  clipboard?: THREE.Group

  reachT = 0
  reachClear = true
  reachGoal: [number, number] = [0, 0]
  reachLevel = 0
  pathGoalY?: number
  replanCd = 0

  gh = 0
  ghT = 0
}
