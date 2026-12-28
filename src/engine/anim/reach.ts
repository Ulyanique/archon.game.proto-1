import * as THREE from 'three'

const dir = new THREE.Vector3(), bend = new THREE.Vector3(), joint = new THREE.Vector3(), upper = new THREE.Vector3(), lower = new THREE.Vector3(), axis = new THREE.Vector3(), basis = new THREE.Matrix4()

/**
 * Рука из двух костей дотягивается до точки. `target` — в осях родителя плеча, кости смотрят вниз (−Y),
 * сгиб локтя — вокруг его X. `pole` показывает, куда отвести локоть. Недостижимую цель рука просто указывает.
 */
export function reach(shoulder: THREE.Object3D, elbow: THREE.Object3D, target: THREE.Vector3, bone: number, reachBone: number, pole: THREE.Vector3) {
  dir.subVectors(target, shoulder.position)
  const span = Math.max(Math.abs(bone - reachBone) + 0.01, Math.min(bone + reachBone - 0.003, dir.length()))
  dir.normalize()
  bend.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize()
  const cos = Math.max(-1, Math.min(1, (bone * bone + span * span - reachBone * reachBone) / (2 * bone * span)))
  joint.copy(dir).multiplyScalar(bone * cos).addScaledVector(bend, bone * Math.sqrt(1 - cos * cos))
  upper.copy(joint).normalize()
  lower.copy(dir).multiplyScalar(span).sub(joint).normalize()
  const fold = Math.max(-1, Math.min(1, upper.dot(lower)))
  // Вперёд у плеча — туда, куда сгибается предплечье.
  bend.copy(lower).addScaledVector(upper, -fold).normalize()
  upper.negate()
  axis.crossVectors(upper, bend)
  shoulder.quaternion.setFromRotationMatrix(basis.makeBasis(axis, upper, bend))
  elbow.rotation.set(-Math.acos(fold), 0, 0)
}
