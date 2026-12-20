import * as THREE from 'three'

const showerDropGeometry = new THREE.SphereGeometry(1, 7, 5)
const showerDropMaterial = new THREE.MeshBasicMaterial({ color: '#c6e2e6', transparent: true, opacity: 0.42, depthWrite: false })
const showerColumnGeometry = new THREE.CylinderGeometry(0.0045, 0.008, 1.72, 5)
const showerColumnMaterial = new THREE.MeshBasicMaterial({ color: '#c6e2e6', transparent: true, opacity: 0.24, depthWrite: false })
const showerTransform = new THREE.Object3D()

export function createHomeShowerFlow() {
  const flow = new THREE.Group()
  flow.name = 'home:shower-water-flow'
  flow.visible = false

  // Keep the running water to two draw calls: stationary thin columns + one animated drop batch.
  const columns = new THREE.InstancedMesh(showerColumnGeometry, showerColumnMaterial, 9)
  columns.name = 'home:shower-water-columns'
  columns.frustumCulled = false
  columns.instanceMatrix.setUsage(THREE.StaticDrawUsage)
  let columnIndex = 0
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) {
    showerTransform.position.set(0.84 + x * 0.052, 1.12, -0.8 + z * 0.052)
    showerTransform.scale.set(1, 1, 1)
    showerTransform.updateMatrix()
    columns.setMatrixAt(columnIndex++, showerTransform.matrix)
  }
  columns.instanceMatrix.needsUpdate = true
  flow.add(columns)

  const drops = new THREE.InstancedMesh(showerDropGeometry, showerDropMaterial, 27)
  drops.name = 'home:shower-water-drops'
  drops.frustumCulled = false
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const phases: Array<{ phase: number; x: number; z: number }> = []
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) for (let drop = 0; drop < 3; drop++) {
    phases.push({
      phase: (drop / 3 + (x + 1) * 0.13 + (z + 1) * 0.07) % 1,
      x: x * 0.052,
      z: z * 0.052,
    })
  }
  drops.userData.showerDrops = phases
  flow.add(drops)
  return flow
}

/** Update the instanced bead batch for the supplied elapsed shower time. */
export function updateHomeShowerFlow(flow: THREE.Group, elapsed: number) {
  const drops = flow.getObjectByName('home:shower-water-drops') as THREE.InstancedMesh | undefined
  if (!drops) return
  const phases = drops.userData.showerDrops as Array<{ phase: number; x: number; z: number }>
  for (let i = 0; i < phases.length; i++) {
    const bead = phases[i]
    const phase = (elapsed + bead.phase) % 1
    showerTransform.position.set(
      0.84 + bead.x + Math.sin(elapsed * 1.7 + bead.phase * 8) * 0.008,
      1.98 - phase * 1.72,
      -0.8 + bead.z + Math.cos(elapsed * 1.3 + bead.phase * 6) * 0.008,
    )
    showerTransform.scale.set(0.011, 0.031, 0.011)
    showerTransform.updateMatrix()
    drops.setMatrixAt(i, showerTransform.matrix)
  }
  drops.instanceMatrix.needsUpdate = true
}

