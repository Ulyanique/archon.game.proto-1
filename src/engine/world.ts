// Бесконечный мир: потоковая загрузка чанков, рельеф, статическая геометрия, атмосфера, мега-структуры
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CHUNK, heightAt, groundColor, megaForCell, MEGA_CELL, radAt, type Mega } from './terrain'
import { chunkSpecs, type Spec } from './sites'
import { wearMaterial } from './weathering'
import { kitMesh, bulbFixture } from './assemblies'
import { type KitKind } from './kit-contract'
import { furnitureMesh } from './models'
import { mat, boxGeo } from './materials'
import { Physics, type Owner } from './physics'
import { mulberry, smooth } from './noise'
import type { Collider } from '@dimforge/rapier3d-compat'
import { X } from './ctx'
import { surfaceForMaterial } from './surfaces'
import { shadowAnchor } from './shadow-anchor'
import { hubGroundMaterial } from './ground-surfaces'
import { pavingGeometry, pavingMaterial } from './paving'

let greenBushMat: THREE.MeshStandardMaterial | undefined
function greenBushMaterial() {
  if (!greenBushMat) { greenBushMat = mat('bush').clone() as THREE.MeshStandardMaterial; greenBushMat.color.set('#73985a') }
  return greenBushMat
}

const RES = 32
const STEP = CHUNK / RES

export type LampKind = 'hub' | 'amber' | 'red' | 'green' | 'white'
export interface LampInfo {
  x: number; y: number; z: number; kind: LampKind; indoor?: boolean
  source?: 'screen' | 'fire' | 'task'
  intensity?: number; distance?: number; color?: number
}

export const lampMats: Record<LampKind, THREE.MeshStandardMaterial> = {
  white: new THREE.MeshStandardMaterial({ color: '#fff0da', emissive: '#ffe6c5', emissiveIntensity: 1.6 }),
  hub: new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffb860', emissiveIntensity: 2 }),
  amber: new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9a3a', emissiveIntensity: 2 }),
  red: new THREE.MeshStandardMaterial({ color: '#ff8a7a', emissive: '#ff2a1a', emissiveIntensity: 2 }),
  green: new THREE.MeshStandardMaterial({ color: '#a0ffc0', emissive: '#4aff8a', emissiveIntensity: 1.6 }),
}
export const lampColor: Record<LampKind, number> = { hub: 0xffb860, amber: 0xff9a3a, red: 0xff2a1a, green: 0x4aff8a, white: 0xffead2 }
// Отдельный материал аварийного питания: наружные фонари могут мигать,
// но их общий материал не должен гасить потолочную панель внутри здания.
export const indoorHubMat = lampMats.hub.clone()
indoorHubMat.name = 'indoor-hub'

export function lampEnabled(l: Pick<LampInfo, 'kind' | 'indoor'>, power: number): boolean {
  return !!l.indoor || l.kind !== 'hub' || power > 0.04
}
export function lampIntensity(l: Pick<LampInfo, 'kind' | 'indoor' | 'intensity' | 'source'>, power: number, flick: number, time: number): number {
  if (l.intensity !== undefined) return l.intensity * (l.source === 'fire' ? 0.9 + Math.sin(time * 11) * 0.07 + Math.sin(time * 23.7) * 0.03 : 1)
  if (l.kind === 'hub') return l.indoor ? 55 : 70 * power * flick
  if (l.kind === 'white') return 42
  if (l.kind === 'amber') return 60
  if (l.kind === 'red') return 18 + 18 * Math.max(0, Math.sin(time * 3))
  return 30
}

/** В помещении рабочая лампа получает слот раньше далёкого уличного фонаря.
 *  Это приоритет ограниченного пула, не замена окклюзии/теней. */
export function lampPriority(l: LampInfo & { d: number }, indoor: boolean): number {
  return l.d - (indoor && l.indoor ? 4 : 0) - (l.source === 'task' ? 10 : 0) + (indoor && !l.indoor ? 16 : 0)
}

export class Chunk {
  key: string
  group = new THREE.Group()
  specs: Spec[]
  lamps: LampInfo[] = []
  fires?: { g: THREE.Group; inner: THREE.Mesh; outer: THREE.Mesh; sparks: THREE.Points; t: number }[]
  cols: Collider[] = []
  phys = false
  active: any[] = []
  geos: THREE.BufferGeometry[] = []
  verts: Float32Array | null = null
  idx: Uint32Array | null = null
  constructor(public cx: number, public cz: number) { this.key = cx + ',' + cz; this.specs = chunkSpecs(cx, cz) }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _s2 = new THREE.Vector3()

export class World {
  chunks = new Map<string, Chunk>()
  viewR = 4
  physR = 2
  onActivate: (c: Chunk) => void = () => {}
  onDeactivate: (c: Chunk) => void = () => {}
  private shadows = true
  constructor(public scene: THREE.Scene, public phys: Physics) {}

  setQuality(viewR: number, shadows: boolean) { this.viewR = viewR; this.shadows = shadows; for (const c of this.chunks.values()) c.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = shadows && (o.userData.cast ?? false) }) }

  private build(c: Chunk) {
    const ox = c.cx * CHUNK, oz = c.cz * CHUNK
    const n1 = RES + 1
    const pos = new Float32Array(n1 * n1 * 3), col = new Float32Array(n1 * n1 * 3), uv = new Float32Array(n1 * n1 * 2)
    const wv = new Float32Array(n1 * n1 * 3)
    const hs = new Float32Array((n1 + 2) * (n1 + 2))
    for (let j = -1; j <= n1; j++) for (let i = -1; i <= n1; i++) hs[(j + 1) * (n1 + 2) + i + 1] = heightAt(ox + i * STEP, oz + j * STEP)
    const H = (i: number, j: number) => hs[(j + 1) * (n1 + 2) + i + 1]
    const rgb: [number, number, number] = [0, 0, 0]
    for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) {
      const v = j * n1 + i, h = H(i, j)
      const wx = ox + i * STEP, wz = oz + j * STEP
      pos[v * 3] = i * STEP; pos[v * 3 + 1] = h; pos[v * 3 + 2] = j * STEP
      wv[v * 3] = wx; wv[v * 3 + 1] = h; wv[v * 3 + 2] = wz
      const sl = Math.hypot(H(i + 1, j) - H(i - 1, j), H(i, j + 1) - H(i, j - 1)) / (2 * STEP * 2)
      groundColor(wx, wz, h, sl, rgb)
      col[v * 3] = rgb[0]; col[v * 3 + 1] = rgb[1]; col[v * 3 + 2] = rgb[2]
      uv[v * 2] = wx / 9; uv[v * 2 + 1] = wz / 9
    }
    const idx = new Uint32Array(RES * RES * 6)
    let k = 0
    for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) {
      const a = j * n1 + i, b = a + 1, cc = a + n1, d = cc + 1
      idx[k++] = a; idx[k++] = cc; idx[k++] = b; idx[k++] = b; idx[k++] = cc; idx[k++] = d
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals()
    const ground=mat('ground') as THREE.MeshStandardMaterial
    const tm = new THREE.Mesh(g, c.cx>=-1 && c.cx<=0 && c.cz>=-1 && c.cz<=0 ? hubGroundMaterial(ground) : ground); tm.receiveShadow = true
    c.group.add(tm); c.geos.push(g)
    c.verts = wv; c.idx = idx

    // статическая геометрия по материалам
    const byMat = new Map<string, THREE.BufferGeometry[]>()
    // материалы мебели: uuid -> материал (нужны при слиянии геометрии)
    const furnMats = new Map<string, THREE.Material>()
    const fireSpots: { x: number; y: number; z: number }[] = []
    const push = (m: string, geo: THREE.BufferGeometry) => { (byMat.get(m) ?? byMat.set(m, []).get(m)!).push(geo) }
    const lampGeos: Record<LampKind | 'indoorHub', THREE.BufferGeometry[]> = { hub: [], amber: [], red: [], green: [], white: [], indoorHub: [] }
    for (const s of c.specs) {
      const lx = s.x - ox, lz = s.z - oz
      switch (s.k) {
        case 'paving': {
          const fm=pavingMaterial(), gg=pavingGeometry(s.sx,s.sz,s.seed,s.edgeWear??1)
          _q.setFromEuler(_e.set(0,s.ry??0,0));_m.compose(_p.set(lx,s.y,lz),_q,_s);gg.applyMatrix4(_m)
          furnMats.set(fm.uuid,fm);push('furn:'+fm.uuid,gg);break
        }
        case 'box': {
          if (s.hidden) break
          const gg = boxGeo(s.sx, s.sy, s.sz, s.tile ?? 4)
          if (s.tilt) _q.copy(s.tilt); else _q.setFromEuler(_e.set(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0, 'YXZ'))
          _m.compose(_p.set(lx, s.y, lz), _q, _s); gg.applyMatrix4(_m); push(s.mat, gg); break
        }
        case 'wear': {
          const gg = new THREE.PlaneGeometry(s.w, s.h), fm = wearMaterial(s.kind, s.variant ?? 0)
          _q.setFromEuler(_e.set(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0, 'YXZ'))
          _m.compose(_p.set(lx, s.y, lz), _q, _s); gg.applyMatrix4(_m)
          furnMats.set(fm.uuid, fm); push('furn:' + fm.uuid, gg); break
        }
        case 'gable': {
          const shape = new THREE.Shape(); shape.moveTo(-s.w / 2, 0); shape.lineTo(s.w / 2, 0); shape.lineTo(0, s.h); shape.closePath()
          const gg = new THREE.ExtrudeGeometry(shape, { depth: .16, bevelEnabled: false })
          _m.compose(_p.set(lx, s.y, lz), _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry ?? 0), _s)
          gg.applyMatrix4(_m); push(s.mat, gg); break
        }
        case 'turretpad': { const gg = boxGeo(1.4, 1.2, 1.4); _m.makeTranslation(lx, s.y + 0.6, lz); gg.applyMatrix4(_m); push('dark', gg); break }
        case 'rock': {
          const gg = new THREE.IcosahedronGeometry(1, 1)
          const p = gg.attributes.position as THREE.BufferAttribute
          for (let i = 0; i < p.count; i++) { const f = 0.8 + 0.35 * Math.sin(p.getX(i) * 3 + s.seed * 9) * Math.cos(p.getZ(i) * 2.6 + s.seed * 5); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f) }
          _e.set(0, s.seed * 6.28, 0); _q.setFromEuler(_e); _m.compose(_p.set(lx, s.y, lz), _q, _s2.set(s.r, s.r * s.sq, s.r)); gg.applyMatrix4(_m); gg.deleteAttribute('uv'); gg.computeVertexNormals()
          const uvs = new Float32Array(gg.attributes.position.count * 2)
          for (let i = 0; i < gg.attributes.position.count; i++) { uvs[i * 2] = gg.attributes.position.getX(i) / 3; uvs[i * 2 + 1] = gg.attributes.position.getZ(i) / 3 }
          gg.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); push('rock', gg); break
        }
        case 'kit':
        case 'furn': {
          // «живой» огонь (очаг/бочка): геометрия пламени не сливается в чанк — иначе
          // анимировать нечего. Собираем список и создаём после сборки чанка.
          if (s.kind === 'barrelfire') fireSpots.push({ x: s.x, y: s.y, z: s.z })
          // Мебель: инстансы собираются в общий групповой меш по материалам (см. ниже),
          // чтобы 20 предметов в комнате не давали 20 draw call.
          const grp = s.k === 'kit' ? kitMesh(s.kind as KitKind, s.variant ?? 0) : furnitureMesh(s.kind as string)
          if (!grp) break
          grp.position.set(lx, s.y, lz); grp.rotation.y = s.ry ?? 0
          grp.updateMatrixWorld(true)
          grp.traverse((o) => {
            const li = o as THREE.PointLight
            if (li.isLight) {
              // свет мебели регистрируем как обычную лампу чанка (пул ограничен, см. MAX_LIGHTS)
              const wp = new THREE.Vector3(); li.getWorldPosition(wp)
              c.lamps.push({
                // grp стоит в локальной системе чанка: getWorldPosition здесь ещё
                // не включает перенос c.group. Геометрия получает его после слияния.
                x: wp.x + ox, y: wp.y, z: wp.z + oz,
                kind: li.userData.lampKind === 'screen' ? 'green' : 'amber', indoor: true,
                source: li.userData.lampKind, intensity: li.intensity, distance: li.distance, color: li.color.getHex(),
              })
              return
            }
            const m = o as THREE.Mesh
            if (!m.isMesh) return
            const gg = (m.geometry as THREE.BufferGeometry).clone()
            gg.applyMatrix4(m.matrixWorld)
            // в мебели материалы общие (std кеширует по цвету) — ключ по uuid материала
            const fm = s.kind === 'streetLamp' && m.name === 'frosted-bulb' ? lampMats.hub : m.material as THREE.Material
            furnMats.set(fm.uuid, fm)
            push('furn:' + fm.uuid, gg)
          })
          break
        }
        case 'bush': {
          // Пучок травы: два скрещённых квада с альфа-текстурой стеблей (классический
          // «cross-billboard»). Комки листвы читались как зелёные валуны.
          const h = s.r * 3.2, w = s.r * 2.6
          for (let i = 0; i < 2; i++) {
            const gg = new THREE.PlaneGeometry(w, h)
            _e.set(0, s.seed * 6.28 + i * Math.PI / 2, 0); _q.setFromEuler(_e)
            _m.compose(_p.set(lx, s.y + h * 0.5 - 0.05, lz), _q, _s2.set(1, 1, 1))
            gg.applyMatrix4(_m); if (s.green) { const m = greenBushMaterial(); furnMats.set(m.uuid, m); push('furn:' + m.uuid, gg) } else push('bush', gg)
          }
          break
        }
        case 'pole': {
          const a = boxGeo(0.5, 9.5, 0.5); _m.makeTranslation(lx, s.y + 4.75, lz); a.applyMatrix4(_m); push('metal', a)
          const b2 = boxGeo(4.2, 0.2, 0.25); _m.makeTranslation(lx, s.y + 8.6, lz); b2.applyMatrix4(_m); push('metal', b2); break
        }
        case 'wire': {
          const gg = new THREE.BoxGeometry(s.len, 0.05, 0.05)
          const dir = new THREE.Vector3(s.dx, s.dy, s.dz).normalize(); _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir)
          _m.compose(_p.set(lx, s.y, lz), _q, _s); gg.applyMatrix4(_m); push('dark', gg); break
        }
        case 'lamp': {
          // Потолочный светильник: корпус в общем меше + светящаяся панель снизу.
          // Раньше лампа существовала только как источник света — в кадре висела пустота.
          if (s.ceil && s.fixture === 'cage') {
            const fixture = bulbFixture(); fixture.position.set(lx, s.y, lz); fixture.updateMatrixWorld(true)
            fixture.traverse((o) => {
              const mesh = o as THREE.Mesh; if (!mesh.isMesh) return
              const fm = mesh.name === 'frosted-bulb' ? (s.kind === 'hub' ? indoorHubMat : lampMats[s.kind as LampKind]) : mesh.material as THREE.Material, gg = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
              furnMats.set(fm.uuid, fm); push('furn:' + fm.uuid, gg)
            })
          } else if (s.ceil) {
            const body = boxGeo(0.62, 0.12, 0.34); _m.makeTranslation(lx, s.y, lz); body.applyMatrix4(_m); push('dark', body)
            const panel = boxGeo(0.5, 0.04, 0.24); _m.makeTranslation(lx, s.y - 0.08, lz); panel.applyMatrix4(_m); (s.kind === 'hub' ? lampGeos.indoorHub : lampGeos[s.kind as LampKind]).push(panel)
            for (const dx of [-0.24, 0.24]) { const rod = boxGeo(0.03, 0.3, 0.03); _m.makeTranslation(lx + dx, s.y + 0.2, lz); rod.applyMatrix4(_m); push('dark', rod) }
          } else if (s.fixture !== 'street') {
            const gg = new THREE.BoxGeometry(0.55, 0.1, 0.28); _m.makeTranslation(lx, s.y, lz); gg.applyMatrix4(_m); lampGeos[s.kind as LampKind].push(gg)
          }
          c.lamps.push({ x: s.x, y: s.y - 0.2, z: s.z, kind: s.kind, indoor: !!s.ceil }); break
        }
      }
    }
    for (const [m, geos] of byMat) {
      const merged = mergeGeometries(geos.map((q) => (q.index ? q.toNonIndexed() : q)), false)
      geos.forEach((q) => q.dispose())
      if (!merged) continue
      const mesh = new THREE.Mesh(merged, m.startsWith('furn:') ? (furnMats.get(m.slice(5)) ?? mat('wood')) : mat(m))
      mesh.userData.cast = !((mesh.material as THREE.Material).userData.surfaceOverlay || (mesh.material as THREE.Material).userData.groundDetail)
      mesh.castShadow = this.shadows && mesh.userData.cast; mesh.receiveShadow = true
      if ((mesh.material as THREE.Material).userData.surfaceOverlay) mesh.renderOrder = 1
      c.group.add(mesh); c.geos.push(merged)
    }
    for (const kind of Object.keys(lampGeos) as (LampKind | 'indoorHub')[]) {
      const geos = lampGeos[kind]; if (!geos.length) continue
      // панель светильника — базовая геометрия: ей нужен UV, иначе текстурированный
      // материал лампы «ломается» (меш рисуется, но без развёртки)
      for (const q of geos) if (!q.attributes.uv) { q.deleteAttribute('uv') }
      const merged = mergeGeometries(geos.map((q) => q.toNonIndexed()), false)
      if (merged) { c.group.add(new THREE.Mesh(merged, kind === 'indoorHub' ? indoorHubMat : lampMats[kind])); c.geos.push(merged) }
    }
    c.group.position.set(ox, 0, oz)
    this.scene.add(c.group)
    // Огонь: отдельная группа с языками пламени и искрами — анимируется в World.update
    for (const f of fireSpots) {
      const g = new THREE.Group()
      g.position.set(f.x - ox, f.y, f.z - oz)
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 7), mat('fire'))
      inner.position.y = 1.0
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 7), mat('fireOuter'))
      outer.position.y = 1.05
      g.add(inner, outer)
      c.group.add(g)
      // угли/искры: маленькие точки, поднимаются и гаснут
      const sparks = new THREE.Points(
        new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(18 * 3), 3)),
        new THREE.PointsMaterial({ color: 0xffb060, size: 0.07, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
      )
      sparks.position.y = 1.0
      g.add(sparks)
      c.fires = c.fires ?? []
      c.fires.push({ g, inner, outer, sparks, t: 0 })
      c.geos.push(inner.geometry, outer.geometry, sparks.geometry)
    }
  }

  /** Мерцание огня: масштаб языков, подъём искр и лёгкий поворот. */
  updateFires(dt: number) {
    for (const c of this.chunks.values()) {
      if (!c.fires) continue
      for (const f of c.fires) {
        f.t += dt
        const k = 0.85 + Math.sin(f.t * 11) * 0.09 + Math.sin(f.t * 23.7) * 0.05
        f.inner.scale.set(0.9 + Math.sin(f.t * 17) * 0.08, k, 0.9 + Math.cos(f.t * 15) * 0.08)
        f.outer.scale.set(1 + Math.sin(f.t * 7.3) * 0.06, 0.95 + Math.sin(f.t * 9.1) * 0.1, 1 + Math.cos(f.t * 6.1) * 0.06)
        f.outer.rotation.y += dt * 0.8
        f.inner.rotation.y -= dt * 1.4
        const p = (f.sparks.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute
        for (let i = 0; i < p.count; i++) {
          const ph = (f.t * (0.35 + (i % 5) * 0.07) + i * 0.137) % 1
          const a = i * 2.399 + f.t * 0.4
          const r = 0.16 * (1 - ph) + 0.02
          p.setXYZ(i, Math.cos(a) * r, ph * 1.1, Math.sin(a) * r)
        }
        p.needsUpdate = true
      }
    }
  }

  private activatePhys(c: Chunk) {
    const P = this.phys
    const o: Owner = { kind: 'terrain' }
    c.cols.push(P.staticTrimesh(c.verts!, c.idx!, o))
    const so: Owner = { kind: 'static' }
    for (const s of c.specs) {
      if (s.k === 'box' && s.solid) c.cols.push(P.staticBox(s.x, s.y, s.z, s.sx / 2, s.sy / 2, s.sz / 2, s.ry || 0, { kind: 'static', surface: surfaceForMaterial(s.mat) }, s.tilt ?? ((s.rx || s.rz) ? new THREE.Quaternion().setFromEuler(new THREE.Euler(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0, 'YXZ')) : undefined)))
      else if (s.k === 'paving') c.cols.push(P.staticBox(s.x,s.y+.0275,s.z,s.sx/2,.0275,s.sz/2,s.ry??0,{kind:'static',surface:'concrete'}))
      else if (s.k === 'gable') c.cols.push(P.staticBox(s.x, s.y + s.h / 2, s.z, s.w / 2, s.h / 2, .08, s.ry ?? 0, so))
      else if (s.k === 'rock') c.cols.push(P.staticBall(s.x, s.y + s.r * s.sq * 0.1, s.z, Math.max(0.5, s.r * 0.78 * Math.max(0.7, s.sq)), so))
      else if (s.k === 'pole') c.cols.push(P.staticBox(s.x, s.y + 4.75, s.z, 0.25, 4.75, 0.25, 0, so))
      else if (s.k === 'turretpad') c.cols.push(P.staticBox(s.x, s.y + 0.6, s.z, 0.7, 0.6, 0.7, 0, so))
    }
    c.phys = true
    this.onActivate(c)
  }
  private deactivatePhys(c: Chunk) {
    this.onDeactivate(c)
    for (const col of c.cols) this.phys.removeCollider(col)
    c.cols = []; c.phys = false
  }
  private dispose(c: Chunk) {
    if (c.phys) this.deactivatePhys(c)
    this.scene.remove(c.group)
    for (const g of c.geos) g.dispose()
    for (const f of c.fires ?? []) (f.sparks.material as THREE.PointsMaterial).dispose()
  }

  /** синхронно строит окрестность — для старта/телепорта */
  warm(px: number, pz: number, r = 1) {
    const pc = Math.floor(px / CHUNK), pz2 = Math.floor(pz / CHUNK)
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const key = pc + i + ',' + (pz2 + j)
      let c = this.chunks.get(key)
      if (!c) { c = new Chunk(pc + i, pz2 + j); this.build(c); this.chunks.set(key, c) }
      if (!c.phys) this.activatePhys(c)
    }
  }
  physReady(px: number, pz: number) { const c = this.chunks.get(Math.floor(px / CHUNK) + ',' + Math.floor(pz / CHUNK)); return !!c && c.phys }

  update(px: number, pz: number, budget = 1) {
    const pc = Math.floor(px / CHUNK), pr = Math.floor(pz / CHUNK)
    const want: [number, number, number][] = []
    for (let j = -this.viewR; j <= this.viewR; j++) for (let i = -this.viewR; i <= this.viewR; i++) {
      const d = Math.hypot(i, j); if (d <= this.viewR + 0.4) want.push([pc + i, pr + j, d])
    }
    want.sort((a, b) => a[2] - b[2])
    let built = 0
    for (const [cx, cz, d] of want) {
      const key = cx + ',' + cz
      let c = this.chunks.get(key)
      if (!c) { if (built >= budget) continue; c = new Chunk(cx, cz); this.build(c); this.chunks.set(key, c); built++ }
      if (d <= this.physR + 0.3 && !c.phys && built <= budget) { this.activatePhys(c); built++ }
    }
    for (const [key, c] of this.chunks) {
      const d = Math.hypot(c.cx - pc, c.cz - pr)
      if (d > this.viewR + 1.6) { this.dispose(c); this.chunks.delete(key) }
      else if (c.phys && d > this.physR + 1.3) this.deactivatePhys(c)
    }
  }

  clearAll() { for (const c of [...this.chunks.values()]) this.dispose(c); this.chunks.clear() }

  lampsNear(x: number, z: number, maxD = 90): (LampInfo & { d: number })[] {
    const out: (LampInfo & { d: number })[] = []
    for (const c of this.chunks.values()) for (const l of c.lamps) { const d = Math.hypot(l.x - x, l.z - z); if (d < maxD) out.push({ ...l, d }) }
    return out.sort((a, b) => a.d - b.d)
  }
}

// ───────────────────────── Атмосфера ─────────────────────────
const col = (h: string) => new THREE.Color(h)
const PAL = {
  day: { top: col('#4d7fa0'), hor: col('#cbb08a'), hemiS: col('#b9c9d4'), hemiG: col('#6b5c42') },
  dusk: { top: col('#463a63'), hor: col('#e8813c'), hemiS: col('#cf9468'), hemiG: col('#3a3028') },
  night: { top: col('#080e18'), hor: col('#18242e'), hemiS: col('#324461'), hemiG: col('#14171a') },
}

export class Atmosphere {
  dome: THREE.Mesh; stars: THREE.Points; clouds: THREE.Mesh
  sun = new THREE.DirectionalLight(0xffffff, 1)
  hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8)
  amb = new THREE.AmbientLight(0x9fb0c0, 0.3)
  fog = new THREE.FogExp2(0x9a9384, 0.0046)
  uniforms = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() } }
  night = 0
  envMap?: THREE.Texture
  elev = 1
  fogCol = new THREE.Color()
  private tmp = new THREE.Color()
  storm = 0
  constructor(public scene: THREE.Scene, shadowSize: number) {
    scene.fog = this.fog
    const geo = new THREE.SphereGeometry(1, 32, 16)
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      // Линейное небо: в прямом рендере преобразуют chunks, в HDR — OutputPass.
      // Не запекать ACES/sRGB здесь: иначе постобработка применит их второй раз.
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;
        void main(){
          vec3 d = normalize(vP);
          float h = max(d.y, 0.0);
          vec3 c = mix(hor, top, pow(h, 0.5));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          c += sunCol * (pow(s, 18.0) * 0.55 + pow(s, 500.0) * 2.5);
          // мягкая дымка у самого горизонта — воздух не «обрезан» линией
          c = mix(c, hor * 1.02, pow(1.0 - h, 6.0) * 0.5);
          gl_FragColor = vec4(c * 0.82, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    this.dome = new THREE.Mesh(geo, m); this.dome.scale.setScalar(4500); this.dome.renderOrder = -10; this.dome.frustumCulled = false
    scene.add(this.dome)
    const sp = new Float32Array(1500 * 3); const r = mulberry(99)
    for (let i = 0; i < 1500; i++) { const a = r() * 6.283, y = 0.05 + r() * 0.95, rr = Math.sqrt(1 - y * y); sp[i * 3] = Math.cos(a) * rr * 4200; sp[i * 3 + 1] = y * 4200; sp[i * 3 + 2] = Math.sin(a) * rr * 4200 }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3))
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }))
    this.stars.frustumCulled = false; scene.add(this.stars)
    // Тонкие волокна облаков в небе: без них верх кадра — ровная заливка.
    const cloudTex = (() => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 256
      const g = c.getContext('2d')!
      const r = mulberry(7)
      for (let i = 0; i < 240; i++) {
        const x = r() * 1024, y = 40 + r() * 170, w = 90 + r() * 320, h = 2 + r() * 9
        const grd = g.createRadialGradient(x, y, 0, x, y, w / 2)
        grd.addColorStop(0, `rgba(255,250,240,${0.16 + r() * 0.3})`)
        grd.addColorStop(1, 'rgba(255,250,240,0)')
        g.fillStyle = grd; g.beginPath(); g.ellipse(x, y, w / 2, h, 0, 0, 7); g.fill()
      }
      // радиальное затухание: край облачного слоя не должен «обрезаться» линией
      g.globalCompositeOperation = 'destination-in'
      const fade = g.createRadialGradient(512, 128, 0, 512, 128, 512)
      fade.addColorStop(0.45, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = fade; g.fillRect(0, 0, 1024, 256)
      g.globalCompositeOperation = 'source-over'
      const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 6)
      return tex
    })()
    // Плоский слой, а не сегмент сферы: у сферы на зените текстура сходится в «круги».
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.42, depthWrite: false, fog: false }))
    this.clouds.rotation.x = -Math.PI / 2; this.clouds.position.y = 2600
    this.clouds.renderOrder = -9; this.clouds.frustumCulled = false; scene.add(this.clouds)
    // Процедурная environment-карта: без неё металл (metalness>0) не имеет отражений и
    // превращается в чёрную плиту. Сфера «небо/горизонт/земля» + PMREM стоит ~2 мс на старте.
    try {
      if (!X.renderer || !('autoClear' in X.renderer)) throw new Error('renderer недоступен (тестовый стенд)')
      const pmrem = new THREE.PMREMGenerator(X.renderer)
      const envScene = new THREE.Scene()
      const envGeo = new THREE.SphereGeometry(10, 24, 16)
      const envMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { sky: { value: new THREE.Color('#8fb6cf') }, hor: { value: new THREE.Color('#d8c3a0') }, gnd: { value: new THREE.Color('#5a5040') } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 sky; uniform vec3 hor; uniform vec3 gnd; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = y > 0.0 ? mix(hor, sky, pow(y, 0.6)) : mix(hor, gnd, pow(-y, 0.5)); gl_FragColor = vec4(c, 1.0); }',
      })
      envScene.add(new THREE.Mesh(envGeo, envMat))
      this.envMap = pmrem.fromScene(envScene, 0.04).texture
      scene.environment = this.envMap
      scene.environmentIntensity = 0.55
      pmrem.dispose(); envGeo.dispose(); envMat.dispose()
    } catch (e) { (globalThis as any).__envSkip = String((e as Error)?.message ?? e) }
    this.sun.castShadow = true
    this.setShadow(shadowSize)
    const sc = this.sun.shadow.camera as THREE.OrthographicCamera
    sc.left = sc.bottom = -70; sc.right = sc.top = 70; sc.near = 1; sc.far = 400
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05
    scene.add(this.sun, this.sun.target, this.hemi, this.amb)
  }
  setShadow(size: number) { this.sun.castShadow = size > 0; if (size > 0) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null } }

  update(cam: THREE.Vector3, hours: number, rad: number, dt: number) {
    const a = ((hours - 6) / 24) * Math.PI * 2
    const e = Math.sin(a); this.elev = e
    const day = smooth(-0.05, 0.4, e)
    const dusk = Math.max(0, 1 - Math.abs(e) / 0.28)
    this.night = 1 - smooth(-0.25, 0.05, e)
    const blend = (k: 'top' | 'hor' | 'hemiS' | 'hemiG', out: THREE.Color) => {
      out.copy(PAL.night[k]).lerp(PAL.day[k], day).lerp(PAL.dusk[k], dusk * 0.85)
      return out
    }
    blend('top', this.uniforms.top.value); blend('hor', this.uniforms.hor.value)
    this.uniforms.sunCol.value.setRGB(1, 0.65, 0.35).multiplyScalar(smooth(-0.15, 0.2, e) * (0.4 + dusk))
    const dir = new THREE.Vector3(Math.cos(a) * 0.8, e, 0.45).normalize()
    this.uniforms.sunDir.value.copy(dir)
    blend('hemiS', this.hemi.color); blend('hemiG', this.hemi.groundColor)
    // Отражённый свет: без него стены, стоящие спиной к солнцу, читались как чёрные плиты.
    this.hemi.intensity = 0.55 + day * 0.75 + dusk * 0.12
    this.amb.intensity = 0.18 + day * 0.42 + dusk * 0.16
    // окружение тускнеет к ночи, иначе металл «светится» в темноте
    if (this.scene.environment) this.scene.environmentIntensity = 0.16 + day * 0.5 + dusk * 0.22
    const moon = e < 0
    this.sun.color.set(moon ? '#8ea4d0' : '#ffe6c4').lerp(col('#ff9a50'), dusk * 0.7)
    this.sun.intensity = moon ? 0.3 * (1 - smooth(-0.9, -0.1, e) * 0.2) : 3.1 * smooth(0.0, 0.3, e) + 0.12
    const ld = moon ? dir.clone().negate().setY(Math.abs(dir.y)) : dir
    const lightOffset = ld.clone().multiplyScalar(150); lightOffset.y += 40
    shadowAnchor(cam, lightOffset, this.sun.shadow.mapSize.x, 70, this.sun.target.position)
    this.sun.position.copy(this.sun.target.position).add(lightOffset)
    this.sun.target.updateMatrixWorld()
    // туман
    this.tmp.copy(this.uniforms.hor.value).multiplyScalar(0.9)
    this.tmp.lerp(col('#7a9a3a'), rad * 0.5).lerp(col('#a09a8c'), this.storm * 0.4)
    this.fogCol.copy(this.tmp); this.fog.color.copy(this.tmp)
    // базовая плотность выше прежней: дальние объекты «уходят в воздух», а не висят плоско
    // Плотность ниже: раньше средний план «съедался» дымкой и силуэты читались плоско.
    const target = 0.0032 + this.night * 0.0014 + rad * 0.002 + this.storm * 0.0035
    this.fog.density += (target - this.fog.density) * Math.min(1, dt * 0.8)
    this.dome.position.copy(cam); this.stars.position.copy(cam)
    this.clouds.position.set(cam.x, cam.y + 2500, cam.z)
    // звёзды только в настоящей темноте: night~0.5 в сумерках ещё даёт видимое небо
    ;(this.stars.material as THREE.PointsMaterial).opacity = smooth(0.55, 0.95, this.night) * 0.9
    const cm = this.clouds.material as THREE.MeshBasicMaterial
    cm.opacity = (0.16 + day * 0.5 + dusk * 0.42) * (1 - this.night * 0.8)
    cm.color.setRGB(1, 0.96, 0.9).lerp(new THREE.Color('#e88a52'), dusk * 0.7)
    this.clouds.rotation.z += dt * 0.0025
  }
}

// ───────────────────────── Мега-структуры ─────────────────────────
export class MegaManager {
  group = new THREE.Group()
  built = new Map<string, { g: THREE.Group; m: Mega; col?: Collider; y: number }>()
  silMat = new THREE.MeshBasicMaterial({ color: 0x20282c, fog: false })
  lightMat = new THREE.MeshBasicMaterial({ color: 0xffb050, fog: false })
  constructor(scene: THREE.Scene, private phys: Physics) { scene.add(this.group) }

  private make(m: Mega): THREE.Group {
    const r = mulberry(m.seed); const g = new THREE.Group()
    const sil: THREE.BufferGeometry[] = [], lit: THREE.BufferGeometry[] = []
    const bx = (arr: THREE.BufferGeometry[], x: number, y: number, z: number, sx: number, sy: number, sz: number) => { const b = new THREE.BoxGeometry(sx, sy, sz); b.translate(x, y, z); arr.push(b) }
    if (m.type === 'spire') {
      let y = 0, w = m.w
      bx(sil, 0, 40, 0, w * 1.6, 80, w * 1.6); y = 80
      for (let i = 0; i < 7; i++) { const h = 40 + r() * (m.h / 6); bx(sil, 0, y + h / 2, 0, w, h, w); for (let k = 0; k < 4; k++) bx(lit, (k < 2 ? 1 : 0) * (k % 2 ? 1 : -1) * w / 2, y + h * (0.3 + r() * 0.4), (k >= 2 ? 1 : 0) * (k % 2 ? 1 : -1) * w / 2, k < 2 ? 1.2 : w * 0.7, 3, k < 2 ? w * 0.7 : 1.2); y += h; w *= 0.78 }
      bx(sil, 0, y + 60, 0, 3, 120, 3); bx(lit, 0, y + 124, 0, 6, 6, 6)
    } else if (m.type === 'slab') {
      const L = m.w * 3.2
      bx(sil, 0, 60, 0, L, 120, 44); bx(sil, 0, 120 + m.h * 0.25, 0, L * 0.7, m.h * 0.5, 36)
      for (let i = -4; i <= 4; i++) { bx(sil, i * L / 9, 120 + m.h * 0.3, 24, 6, m.h * 0.55, 8); bx(lit, i * L / 9, 40 + r() * 80, 22.4, 2, 18, 0.8) }
      bx(sil, L * 0.6, 100, 0, 40, 200, 40); bx(lit, L * 0.6, 202, 0, 10, 4, 10)
    } else {
      for (let k = 0; k < 3; k++) { const c = new THREE.CylinderGeometry(m.w * 0.35, m.w * 0.62, m.h * 0.6, 14, 1); c.translate((k - 1) * m.w * 1.5, m.h * 0.3, 0); sil.push(c); bx(lit, (k - 1) * m.w * 1.5, m.h * 0.6 + 3, 0, 8, 4, 8) }
      bx(sil, 0, 14, 0, m.w * 4.8, 28, m.w * 1.4)
    }
    const a = mergeGeometries(sil), b = mergeGeometries(lit)
    if (a) g.add(new THREE.Mesh(a, this.silMat))
    if (b) g.add(new THREE.Mesh(b, this.lightMat))
    g.children.forEach((c) => { c.frustumCulled = true })
    return g
  }
  update(px: number, pz: number, fog: THREE.Color, night: number) {
    const R = 3600
    const i0 = Math.floor((px - R) / MEGA_CELL), i1 = Math.floor((px + R) / MEGA_CELL), j0 = Math.floor((pz - R) / MEGA_CELL), j1 = Math.floor((pz + R) / MEGA_CELL)
    const keep = new Set<string>()
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const m = megaForCell(i, j); if (!m) continue
      if (Math.hypot(m.x - px, m.z - pz) > R) continue
      keep.add(m.id)
      let b = this.built.get(m.id)
      if (!b) { const g = this.make(m); const y = heightAt(m.x, m.z) - 22; g.position.set(m.x, y, m.z); this.group.add(g); b = { g, m, y }; this.built.set(m.id, b) }
      const near = Math.hypot(m.x - px, m.z - pz) < m.w * 4 + 260
      if (near && !b.col) {
        const hx = m.type === 'slab' ? m.w * 1.6 : m.type === 'spire' ? m.w * 0.8 : m.w * 2.4, hz = m.type === 'slab' ? 22 : m.type === 'spire' ? m.w * 0.8 : m.w * 0.7
        b.col = this.phys.staticBox(m.x, b.y + 50, m.z, hx, 50, hz, 0, { kind: 'static' })
      } else if (!near && b.col) { this.phys.removeCollider(b.col); b.col = undefined }
    }
    for (const [id, b] of this.built) if (!keep.has(id)) { this.group.remove(b.g); b.g.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); if (b.col) this.phys.removeCollider(b.col); this.built.delete(id) }
    // Силуэт, а не «белый памятник»: слабее подмешиваем туман и держим тон холодным.
    this.silMat.color.setRGB(0.026, 0.033, 0.042).lerp(fog, 0.34)
    this.lightMat.color.setRGB(1, 0.7, 0.32).multiplyScalar(0.25 + night * 0.9).lerp(fog, 0.25 * (1 - night))
  }
}
export { radAt }
