import * as THREE from 'three'
// Только внутреннее состояние; экземпляр не делится между сущностями.
export class TitleBackdropRuntime {
  time = 0

  target = 0

  look = new THREE.Vector3()

  cloud?: THREE.Points

  birds: { g: THREE.Group; ph: number; r: number }[] = []

  actors: {
    g: THREE.Group
    legs: THREE.Object3D[]
    arms: THREE.Object3D[]
    ph: number
    speed: number
    path: THREE.Vector3[]
    i: number
  }[] = []

  beaconT = 0

  lampGlow: THREE.PointLight[] = []
}
