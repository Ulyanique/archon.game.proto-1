import { buildSubsurface } from '../../subsurface/render'
import { buildWater } from '../../water/render'
import * as THREE from 'three'
import { buildRoads } from '../../roads/render'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mat } from '../../materials'
import { CHUNK } from '../../terrain'
import { Chunk } from '../chunk'
import { buildBox } from '../chunk-build/box'
import { buildBush } from '../chunk-build/bush'
import { buildFire } from '../chunk-build/fire'
import { buildFurn } from '../chunk-build/furn'
import { buildGable } from '../chunk-build/gable'
import { buildLamp } from '../chunk-build/lamp'
import { buildPaving } from '../chunk-build/paving'
import { buildPole } from '../chunk-build/pole'
import { buildRock } from '../chunk-build/rock'
import { buildTerrain } from '../chunk-build/terrain'
import { buildTurretpad } from '../chunk-build/turretpad'
import { buildWear } from '../chunk-build/wear'
import { buildWire } from '../chunk-build/wire'
import { indoorHubMat, lampMats, type LampKind } from '../lighting'
import type { World } from '../streaming'
export function WorldBuild(this: World, c: Chunk): void {
  const ox = c.cx * CHUNK,
    oz = c.cz * CHUNK
  buildTerrain(c, ox, oz)
  buildRoads(c)
  buildWater(c)
  buildSubsurface(c)

  // статическая геометрия по материалам
  const byMat = new Map<string, THREE.BufferGeometry[]>()
  // материалы мебели: uuid -> материал (нужны при слиянии геометрии)
  const furnMats = new Map<string, THREE.Material>()
  const fireSpots: { x: number; y: number; z: number }[] = []
  const push = (m: string, geo: THREE.BufferGeometry) => {
    ;(byMat.get(m) ?? byMat.set(m, []).get(m)!).push(geo)
  }
  const lampGeos: Record<LampKind | 'indoorHub', THREE.BufferGeometry[]> = {
    hub: [],
    amber: [],
    red: [],
    green: [],
    white: [],
    indoorHub: [],
  }
  for (const s of c.specs) {
    const lx = s.x - ox,
      lz = s.z - oz
    switch (s.k) {
      case 'paving':
        buildPaving({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'box':
        buildBox({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'wear':
        buildWear({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'gable':
        buildGable({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'turretpad':
        buildTurretpad({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'rock':
        buildRock({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'kit':
      case 'furn':
        buildFurn({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'bush':
        buildBush({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'pole':
        buildPole({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'wire':
        buildWire({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
      case 'lamp':
        buildLamp({ s, c, lx, lz, ox, oz, furnMats, fireSpots, push, lampGeos })
        break
    }
  }
  for (const [m, geos] of byMat) {
    const merged = mergeGeometries(
      geos.map((q) => (q.index ? q.toNonIndexed() : q)),
      false,
    )
    geos.forEach((q) => q.dispose())
    if (!merged) continue
    const mesh = new THREE.Mesh(merged, m.startsWith('furn:') ? (furnMats.get(m.slice(5)) ?? mat('wood')) : mat(m))
    mesh.userData.cast = !(
      (mesh.material as THREE.Material).userData.surfaceOverlay || (mesh.material as THREE.Material).userData.groundDetail
    )
    mesh.castShadow = this.castsShadows && mesh.userData.cast
    mesh.receiveShadow = true
    if ((mesh.material as THREE.Material).userData.surfaceOverlay) mesh.renderOrder = 1
    c.group.add(mesh)
    c.geos.push(merged)
  }
  for (const kind of Object.keys(lampGeos) as (LampKind | 'indoorHub')[]) {
    const geos = lampGeos[kind]
    if (!geos.length) continue
    // панель светильника — базовая геометрия: ей нужен UV, иначе текстурированный
    // материал лампы «ломается» (меш рисуется, но без развёртки)
    for (const q of geos)
      if (!q.attributes.uv) {
        q.deleteAttribute('uv')
      }
    const merged = mergeGeometries(
      geos.map((q) => q.toNonIndexed()),
      false,
    )
    if (merged) {
      c.group.add(new THREE.Mesh(merged, kind === 'indoorHub' ? indoorHubMat : lampMats[kind]))
      c.geos.push(merged)
    }
  }
  c.group.position.set(ox, 0, oz)
  this.scene.add(c.group)
  // Огонь: отдельная группа с языками пламени и искрами — анимируется в World.update
  for (const f of fireSpots) buildFire(c, f, ox, oz)
}
