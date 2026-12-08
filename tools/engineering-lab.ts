import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { planRoad } from '../src/engine/roads/planner'
import { projectRoad } from '../src/engine/roads/network'
import { roadGeometry } from '../src/engine/roads/geometry'
import { roadMaterials } from '../src/engine/roads/materials'
import { surfaceRoadbedHeight } from '../src/engine/roads/earthworks'
import { clipTunnelTerrain } from '../src/engine/roads/terrain-cut'
import { buggyModel } from '../src/engine/vehicles/buggy/model'
import { buggyPhysics } from '../src/engine/vehicles/buggy/physics'

const scene = new THREE.Scene()
scene.background = new THREE.Color('#a6b7b6')
const camera = new THREE.PerspectiveCamera(57, innerWidth / innerHeight, 0.1, 600)
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setSize(innerWidth, innerHeight)
renderer.setPixelRatio(1)
renderer.shadowMap.enabled = true
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMappingExposure = 1.2
document.body.appendChild(renderer.domElement)
scene.add(new THREE.HemisphereLight('#dbe9ed', '#877652', 2.5))
const sun = new THREE.DirectionalLight('#fff0d0', 3)
sun.position.set(-70, 90, 50)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.camera.left = -110
sun.shadow.camera.right = 110
sun.shadow.camera.top = 130
sun.shadow.camera.bottom = -130
sun.target.position.set(0, 0, 100)
scene.add(sun, sun.target)
const phys = await Physics.create()
const kind = new URLSearchParams(location.search).get('kind') === 'bridge' ? 'bridge' : 'tunnel'
const height = (x: number, z: number) => (kind === 'bridge' ? -1 : 1) * 14 * Math.exp(-(((z - 96) / 20) ** 2))
const road = planRoad(kind, { x: 0, z: 0 }, { x: 0, z: 192 }, { height, blocked: (x) => Math.abs(x) > 6, margin: 64 })
const verts: number[] = [],
  idx: number[] = []
for (let j = 0; j <= 112; j++)
  for (let i = 0; i <= 48; i++) {
    const x = -48 + i * 2,
      z = -16 + j * 2
    let hit: { segment: (typeof road.segments)[number]; distance: number; y: number } | null = null
    for (const segment of road.segments) {
      const p = projectRoad(segment, x, z)
      if (p.distance < segment.width / 2 + 5 && (!hit || p.distance < hit.distance)) hit = { segment, ...p }
    }
    verts.push(x, surfaceRoadbedHeight(height(x, z), hit), z)
  }
for (let j = 0; j < 112; j++)
  for (let i = 0; i < 48; i++) {
    const a = j * 49 + i
    idx.push(a, a + 49, a + 1, a + 1, a + 49, a + 50)
  }
const v = new Float32Array(verts),
  index = clipTunnelTerrain(v, new Uint32Array(idx), (x, y, z, pad = 0) =>
    road.segments.some((s) => {
      const p = projectRoad(s, x, z)
      return s.kind === 'tunnel' && p.distance < s.width / 2 + 1.2 + pad && y < p.y + 5.2 && y > p.y - 1.5
    }),
  )
const terrain = new THREE.BufferGeometry()
  .setAttribute('position', new THREE.BufferAttribute(v, 3))
  .setIndex(new THREE.BufferAttribute(index, 1))
terrain.computeVertexNormals()
const tm = new THREE.Mesh(
  terrain,
  new THREE.MeshStandardMaterial({
    color: kind === 'bridge' ? '#9b9779' : '#9e9783',
    roughness: 1,
    side: THREE.DoubleSide,
  }),
)
tm.receiveShadow = true
scene.add(tm)
phys.staticTrimesh(v, index, { kind: 'terrain' })
for (const d of roadGeometry(road.segments, height)) {
  const g = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(d.vertices, 3))
    .setIndex(new THREE.BufferAttribute(d.indices, 1))
  g.computeVertexNormals()
  const uv = new Float32Array((d.vertices.length / 3) * 2)
  for (let i = 0; i < uv.length / 2; i++) {
    uv[i * 2] = d.vertices[i * 3]
    uv[i * 2 + 1] = d.vertices[i * 3 + 2]
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  const mesh = new THREE.Mesh(g, roadMaterials()[d.material])
  mesh.castShadow = true
  mesh.receiveShadow = true
  scene.add(mesh)
  if (d.solid) phys.staticTrimesh(d.vertices, d.indices, { kind: 'static' })
}
const car = buggyPhysics(phys, 0, 0.9, 0),
  model = buggyModel()
scene.add(model.group)
function sync() {
  model.group.position.copy(car.body.translation())
  model.group.quaternion.copy(car.body.rotation())
  model.wheels.forEach((w, i) => {
    w.steer.position.y = -(car.controller.wheelSuspensionLength(i) || 0.24)
    w.steer.rotation.y = car.controller.wheelSteering(i) ?? 0
    w.spin.rotation.x = -(car.controller.wheelRotation(i) ?? 0)
  })
}
function shot(view: string) {
  if (view === 'portal') {
    camera.position.set(10, 4.4, 45)
    camera.lookAt(0, 2, 88)
  } else if (view === 'under') {
    camera.position.set(15, -3, 92)
    camera.lookAt(0, -1, 104)
  } else {
    camera.position.set(57, 39, 143)
    camera.lookAt(0, 0, 96)
  }
  sync()
  renderer.render(scene, camera)
}
for (let i = 0; i < 120; i++) {
  car.step(1 / 60, { throttle: 0, steer: 0, brake: false, parking: true })
  phys.step()
}
document.getElementById('title')!.textContent =
  kind === 'bridge' ? 'Мост: обоснованное пересечение глубокой долины' : 'Туннель: сквозной проход под хребтом'
;(window as any).__transportLab = {
  ready: true,
  shot,
  run() {
    for (let i = 0; i < 1080; i++) {
      car.step(1 / 60, { throttle: car.body.linvel().z > 13 ? 0 : 1, steer: 0, brake: false, parking: false })
      phys.step()
      if (car.body.translation().z > 184) break
    }
    sync()
    return {
      pos: car.body.translation(),
      rotation: car.body.rotation(),
      contacts: [0, 1, 2, 3].map((i) => car.controller.wheelIsInContact(i)),
    }
  },
}
shot('overview')
