import * as THREE from 'three'

/**
 * Глубокий бункер и вызовы отрисовки: draw-call аудит (декабрь 2026) показал,
 * что большинство мешей оболочки стартового бункера целиком под землёй, но
 * продолжает рендериться в карты теней (солнце/CSM/SpotLight) и в геометрию
 * GTAO, пока игрок на поверхности: 668 вызовов карт теней и ещё 444 вызова
 * геометрии GTAO из ~3520 за кадр на плазе.
 *
 * Механизм теней — снятие castShadow у глубоких мешей на поверхности: оно
 * работает для любой карты теней без правок в создателях светов. Слои для
 * этого не годятся: three r187 (WebGLShadowMap) использует layers камеры тени
 * только если в маске есть бит выше слоя 0, иначе откатывается на слои главной
 * камеры — а она глубокие меши видеть обязана (основной проход).
 *
 * Механизм GTAO — ContactAOPass прячет глубокие меши на время своего прохода
 * (тот же приём, что и для исключённых из AO объектов): под террейном они
 * всё равно не влияют на AO поверхности. Основной проход их видит как обычно,
 * поэтому вход в бункер с поверхности не меняется; цена — менее глубокий AO
 * в самой шахте при взгляде сверху (проверено скриншотами).
 *
 * Когда камера уходит под землю, исходные castShadow восстанавливаются и
 * меши возвращаются в GTAO: интерьер снова как раньше (солнце не протекает
 * сквозь оболочку). На поверхности глубокие меши и так в тени террейна в
 * карте солнца, поэтому картинка не меняется (проверено A/B скриншотами).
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

// Реестр живого бункера: собирает start-bunker при спавне чанка, чистит при
// выгрузке; ContactAOPass читает список мешей, которые надо спрятать на
// время геометрии GTAO при игре на поверхности.
let registered: DeepMesh[] = []
let appliedSurfaceMode: boolean | null = null

export function registerDeepMeshes(meshes: DeepMesh[]): void {
  registered = meshes
  appliedSurfaceMode = null
}

export function clearDeepMeshes(): void {
  registered = []
  appliedSurfaceMode = null
}

/**
 * Режим по высоте камеры: над землёй (`cameraY >= BUNKER_DEEP_Y`) глубокие
 * меши без теней и без геометрии GTAO, под землёй — в исходном виде.
 * Вызывается каждый кадр из updateStartBunkerEffects; работает только при
 * смене стороны порога.
 */
export function updateDeepSurfaceMode(cameraY: number | undefined): void {
  if (cameraY === undefined || registered.length === 0) return
  const surface = cameraY >= BUNKER_DEEP_Y
  if (surface === appliedSurfaceMode) return
  appliedSurfaceMode = surface
  setDeepMeshesSurfaceMode(registered, surface)
}

/** Меши, которые ContactAOPass прячет на время геометрии GTAO (пусто под землёй). */
export function deepMeshesHiddenFromAO(): readonly THREE.Object3D[] {
  if (!appliedSurfaceMode) return []
  return registered.map((entry) => entry.mesh)
}
