import * as THREE from 'three'
import { X } from './state'

export const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06)

/**
 * Пул искр. Раньше каждая искра создавала свой Mesh и свой материал, а при
 * исчезновении материал уничтожался: это тысячи аллокаций и dispose в минуту боя.
 * Теперь объекты переиспользуются, материал не уничтожается, пока пул не полон.
 */
const SPARK_POOL_MAX = 160
const freeSparks: THREE.Mesh[] = []
export const FX_POOL = { created: 0, reused: 0, released: 0, disposed: 0 }
export function fxPoolStats() { return { ...FX_POOL, free: freeSparks.length } }

function acquireSpark(color: number): THREE.Mesh {
  const m = freeSparks.pop()
  if (m) {
    FX_POOL.reused++
    const mat = m.material as THREE.MeshBasicMaterial
    mat.color.setHex(color)
    mat.opacity = 1
    return m
  }
  FX_POOL.created++
  return new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color, fog: true }))
}

function releaseFx(o: FxEntry) {
  X.scene.remove(o.m)
  if (o.pooled && freeSparks.length < SPARK_POOL_MAX) {
    FX_POOL.released++
    freeSparks.push(o.m)
    return
  }
  FX_POOL.disposed++
  ;(o.m.material as THREE.Material).dispose()
}

type FxEntry = { m: THREE.Mesh; t: number; life: number; vel: THREE.Vector3; kind: string; pooled?: boolean }

export function sparks(pos: THREE.Vector3, normal: THREE.Vector3, color = 0xffc070, n = 5, speed = 4) {
  for (let i = 0; i < n; i++) {
    const m = acquireSpark(color)
    m.position.copy(pos)
    const v = new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.6, (Math.random() - 0.5) * speed).addScaledVector(
      normal,
      speed * 0.5,
    )
    X.scene.add(m)
    X.fxMeshes.push({ m, t: 0, life: 0.3 + Math.random() * 0.25, vel: v, kind: 'spark', pooled: true })
    if (X.fxMeshes.length > 140) releaseFx(X.fxMeshes.shift()!)
  }
}

export function updateFx(dt: number) {
  for (const f of X.fxLights) {
    if (f.t > 0) {
      f.t -= dt
      f.l.intensity = Math.max(0, f.t / f.max) * f.i
    } else f.l.intensity = 0
  }
  for (let i = X.fxMeshes.length - 1; i >= 0; i--) {
    const o = X.fxMeshes[i]
    o.t += dt
    if (o.kind === 'spark') {
      o.vel.y -= 9.8 * dt
      o.m.position.addScaledVector(o.vel, dt)
      ;(o.m.material as THREE.MeshBasicMaterial).opacity = 1 - o.t / o.life
    } else if (o.kind === 'blast') {
      const k = o.t / o.life
      o.m.scale.setScalar(1 + k * 6)
      ;(o.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.6
    }
    if (o.t >= o.life) {
      releaseFx(o)
      X.fxMeshes.splice(i, 1)
    }
  }
}
