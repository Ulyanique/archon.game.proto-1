import * as THREE from 'three'

/**
 * Тени глубокого бункера: draw-call аудит (декабрь 2026) показал, что
 * большинство кастеров оболочки стартового бункера целиком под землёй, но
 * продолжает рендериться в карты теней (солнце/CSM/SpotLight), пока игрок
 * на поверхности: 668 вызовов из ~3520 за кадр на плазе.
 *
 * Механизм — снятие castShadow у глубоких мешей на поверхности: оно работает
 * для любой карты теней без правок в создателях светов. Слои для этого не
 * годятся: three r187 (WebGLShadowMap) использует layers камеры тени только
 * если в маске есть бит выше слоя 0, иначе откатывается на слои главной
 * камеры — а она глубокие меши видеть обязана (рендер и GTAO).
 *
 * Когда камера уходит под землю, исходные castShadow восстанавливаются:
 * интерьер снова отбрасывает тени как раньше (солнце не протекает сквозь
 * оболочку). На поверхности глубокие меши и так в тени террейна в карте
 * солнца, поэтому картинка не меняется (проверено A/B скриншотами).
 */

/** Меш считается глубоким, если его мировой верх ниже этой отметки. */
export const BUNKER_DEEP_Y = -2

export interface DeepMesh {
  mesh: THREE.Object3D
  /** Исходный castShadow на момент сбора: восстанавливается под землёй. */
  castShadow: boolean
}

const CORNER_SIGNS: ReadonlyArray<readonly [number, number, number]> = [
  [-1, -1, -1], [-1, -1, 1], [-1, 1, -1], [-1, 1, 1],
  [1, -1, -1], [1, -1, 1], [1, 1, -1], [1, 1, 1],
]

/** Мировой максимум Y объекта по углам локального AABB геометрии. */
export function worldMaxY(object: THREE.Object3D): number {
  const mesh = object as THREE.Mesh
  const geometry = mesh.geometry
  if (!geometry) return -Infinity
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  const bb = geometry.boundingBox!
  object.updateWorldMatrix(true, false)
  const e = object.matrixWorld.elements
  let maxY = -Infinity
  for (const [sx, sy, sz] of CORNER_SIGNS) {
    const x = sx < 0 ? bb.min.x : bb.max.x
    const y = sy < 0 ? bb.min.y : bb.max.y
    const z = sz < 0 ? bb.min.z : bb.max.z
    const wy = e[1] * x + e[5] * y + e[9] * z + e[13]
    if (wy > maxY) maxY = wy
  }
  return maxY
}

/** Все меши корня целиком ниже {@link BUNKER_DEEP_Y} с исходным castShadow. Корень уже в сцене. */
export function collectDeepMeshes(root: THREE.Object3D): DeepMesh[] {
  const deep: DeepMesh[] = []
  root.updateWorldMatrix(true, true)
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (mesh.isMesh && worldMaxY(object) < BUNKER_DEEP_Y) {
      deep.push({ mesh: object, castShadow: mesh.castShadow })
    }
  })
  return deep
}

/**
 * Переключает глубокие меши: на поверхности castShadow снимается (меши не
 * попадают ни в одну карту теней), под землёй возвращается исходный.
 */
export function setDeepMeshesSurfaceMode(meshes: readonly DeepMesh[], surface: boolean): void {
  for (const { mesh, castShadow } of meshes) {
    mesh.castShadow = surface ? false : castShadow
  }
}
