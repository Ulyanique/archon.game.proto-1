/**
 * Подключение объёмных пещер к миру за флагом (по умолчанию выключено).
 *
 * Слой реагирует на активацию физики чанка: если в чанке может быть пещера, воркер строит
 * поверхность породы. Готовая поверхность становится мешем в группе чанка и статическим trimesh
 * в физике. Выгрузка физики чанка убирает коллайдер, выгрузка группы освобождает меш.
 *
 * Ограничения (решения владельца, см. docs/VOLUME-CAVES.md):
 * - пещера рядом со штольней, штольня не меняется;
 * - входа в пещеру в мире пока нет, поэтому меш закрыт и игрок его не видит;
 * - поверхность обрывается на границе чанка (шов в одну ячейку), потому что поле считается по чанкам.
 *
 * Модуль не импортирует материалы и рендерер: материал передаётся снаружи, поэтому его проверяют в Node.
 */
import type * as THREE from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import { CHUNK } from '../terrain/config'
import { addVolumeCollider } from './collision'
import { CAVE_BAND, CAVE_BLOCK, proceduralCave, type CaveWorld } from './cave-field'
import type { Entrance } from './entrances'
import type { Physics } from '../physics'
import type { VolumeMeshWorkerClient } from './mesh-worker-client'
import type { SurfaceMesh } from './surface-nets'

export const VOLUME_CAVES_FLAG = 'volumeCaves'
export const VOLUME_CAVES_STORAGE_KEY = 'archon.volumeCaves'

/** Шаг поля 1 м: достаточно для стен пещеры радиусом 2.5 м и не слишком дорого в воркере. */
export const CAVE_CELL = 1
/** Нижняя граница поля: на 6 м ниже полосы, чтобы нижние стены не обрезались. */
export const CAVE_FIELD_Y0 = CAVE_BAND.bottom - 6
/** Верхняя граница поля: 2 м над полосой, с запасом на радиусы блобов. */
export const CAVE_FIELD_Y1 = CAVE_BAND.top + 8
export const CAVE_DIMS: [number, number, number] = [
  CHUNK / CAVE_CELL + 1,
  Math.round((CAVE_FIELD_Y1 - CAVE_FIELD_Y0) / CAVE_CELL) + 1,
  CHUNK / CAVE_CELL + 1,
]
/** Размер куска поля в ячейках (как в тестах мешинга). */
export const CAVE_CHUNK_CELLS = 8

/** Флаг включается параметром `?volumeCaves=1` или записью `archon.volumeCaves = '1'` в хранилище. */
export function volumeCavesEnabled(search: string, stored: string | null): boolean {
  return new URLSearchParams(search).get(VOLUME_CAVES_FLAG) === '1' || stored === '1'
}

/**
 * Может ли в чанке быть пещера. Консервативно: блок 96 м без учёта штольни считается занятым,
 * поэтому пустой меш возможен, но пещера не пропускается.
 */
export function chunkMayHaveCave(world: CaveWorld, cx: number, cz: number, chunkSize = CHUNK): boolean {
  const x0 = cx * chunkSize, z0 = cz * chunkSize, x1 = x0 + chunkSize, z1 = z0 + chunkSize
  for (const a of world.authored)
    if (a.max[0] >= x0 && a.min[0] <= x1 && a.max[2] >= z0 && a.min[2] <= z1 && a.max[1] >= CAVE_BAND.bottom && a.min[1] <= CAVE_BAND.top) return true
  for (let bx = Math.floor(x0 / CAVE_BLOCK); bx <= Math.floor(x1 / CAVE_BLOCK); bx++)
    for (let bz = Math.floor(z0 / CAVE_BLOCK); bz <= Math.floor(z1 / CAVE_BLOCK); bz++)
      if (proceduralCave(world.seed, bx, bz)) return true
  return false
}

/**
 * Размеры поля: по высоте поле доходит до устья самого высокого входа, иначе провал обрывался бы
 * в воздухе. Без входов размеры постоянные (`CAVE_DIMS`).
 */
export function caveDimsFor(entrances: readonly Entrance[]): [number, number, number] {
  let top = CAVE_FIELD_Y1
  for (const e of entrances) top = Math.max(top, e.top[1] + 3)
  if (top === CAVE_FIELD_Y1) return CAVE_DIMS
  return [CAVE_DIMS[0], Math.round((top - CAVE_FIELD_Y0) / CAVE_CELL) + 1, CAVE_DIMS[2]]
}

/** Минимальная часть чанка, которую слой трогает. Совпадает с полями группы и физики `Chunk`. */
export interface CaveHost {
  key: string
  cx: number
  cz: number
  group: THREE.Group
  cols: Collider[]
  geos: THREE.BufferGeometry[]
}

interface Entry {
  host: CaveHost
  id: string
  surface: SurfaceMesh | null
  collider: Collider | null
}

/** Состояние, привязанное к объекту чанка: при выгрузке чанка оно уходит вместе с ним. */
interface HostState {
  surface: SurfaceMesh | null
  meshed: boolean
}

const EMPTY: SurfaceMesh = { positions: new Float32Array(0), normals: new Float32Array(0), indices: new Uint32Array(0), cells: new Float64Array(0) }

export interface CaveLayerOptions {
  /** Входы чанка (провалы и трубки в скалах). Без функции входов нет. */
  entrancesFor?: (cx: number, cz: number) => Entrance[]
  /** Фабрика материала породы. Передаётся снаружи, чтобы модуль не тянул рендерер. */
  material: () => THREE.Material
  /** Создание меша через THREE: передаётся снаружи, поэтому модуль проверяется в Node без рендерера. */
  makeMesh: (geometry: THREE.BufferGeometry, material: THREE.Material) => THREE.Object3D
  makeGeometry: (positions: Float32Array, normals: Float32Array, indices: Uint32Array) => THREE.BufferGeometry
  onError?: (message: string) => void
}

export class CaveLayer {
  private readonly entries = new Map<string, Entry>()
  /** Готовые поверхности и отметка меша. Ключ — объект чанка, а не строка: пересозданный чанк начинает заново. */
  private readonly hosts = new WeakMap<CaveHost, HostState>()
  private meshedCount = 0
  private surfaceCount = 0
  failed = 0

  constructor(
    private readonly client: VolumeMeshWorkerClient,
    private readonly world: CaveWorld,
    private readonly physics: Physics,
    private readonly options: CaveLayerOptions,
  ) {}

  /** Вызывается, когда физика чанка готова. Пустые чанки ничего не заказывают. */
  activate(host: CaveHost): void {
    if (this.entries.has(host.key)) return
    const state = this.hosts.get(host) ?? { surface: null, meshed: false }
    this.hosts.set(host, state)
    const entry: Entry = { host, id: 'cave:' + host.key, surface: state.surface, collider: null }
    this.entries.set(host.key, entry)
    if (state.surface) {
      this.attach(entry, state.surface)
      return
    }
    if (!chunkMayHaveCave(this.world, host.cx, host.cz)) {
      this.complete(entry, EMPTY)
      return
    }
    const entrances = this.options.entrancesFor?.(host.cx, host.cz) ?? []
    this.client.enqueueCave(
      entry.id,
      { ...this.world, entrances },
      [host.cx * CHUNK, CAVE_FIELD_Y0, host.cz * CHUNK],
      CAVE_CELL,
      caveDimsFor(entrances),
      CAVE_CHUNK_CELLS,
    )
  }

  /**
   * Вызывается при выгрузке физики чанка до очистки `cols`: задание отменяется, коллайдер удаляется из физики
   * и из списка чанка, чтобы последующая очистка не удалила его повторно.
   */
  deactivate(key: string): void {
    const entry = this.entries.get(key)
    if (!entry) return
    this.entries.delete(key)
    if (entry.surface === null) this.client.cancel(entry.id)
    if (entry.collider) {
      this.physics.removeCollider(entry.collider)
      entry.host.cols = entry.host.cols.filter((c) => c !== entry.collider)
      entry.collider = null
    }
  }

  /** Раз в кадр: забирает готовые поверхности и отмечает ошибки. */
  update(): void {
    for (const entry of [...this.entries.values()]) {
      if (entry.surface) continue
      const error = this.client.error(entry.id)
      if (error) {
        this.failed++
        this.entries.delete(entry.host.key)
        this.options.onError?.(`пещера ${entry.host.key}: ${error}`)
        continue
      }
      const surface = this.client.take(entry.id)
      if (surface) this.complete(entry, surface)
    }
  }

  /** Накопленные счётчики: записи сейчас, готовые поверхности и меши с начала сессии (для тестов и проверки в браузере). */
  stats() {
    return { entries: this.entries.size, surfaces: this.surfaceCount, failed: this.failed, meshed: this.meshedCount }
  }

  dispose(): void {
    for (const entry of this.entries.values()) if (entry.surface === null) this.client.cancel(entry.id)
    this.entries.clear()
  }

  private complete(entry: Entry, surface: SurfaceMesh): void {
    const state = this.hosts.get(entry.host)!
    if (!state.surface) this.surfaceCount++
    state.surface = surface
    entry.surface = surface
    this.attach(entry, surface)
  }

  private attach(entry: Entry, surface: SurfaceMesh): void {
    const { host } = entry
    const state = this.hosts.get(host)!
    if (!state.meshed) this.render(host, surface)
    if (!entry.collider && surface.indices.length > 0) {
      entry.collider = addVolumeCollider(this.physics, surface)
      if (entry.collider) host.cols.push(entry.collider)
    }
  }

  private render(host: CaveHost, surface: SurfaceMesh): void {
    const state = this.hosts.get(host)!
    state.meshed = true
    this.meshedCount++
    if (surface.indices.length === 0) return
    // Вершины в мировых координатах; меш группы чанка стоит в его начале, поэтому сдвигаем к локальным.
    const ox = host.cx * CHUNK, oz = host.cz * CHUNK
    const positions = surface.positions.slice()
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] -= ox
      positions[i + 2] -= oz
    }
    const geometry = this.options.makeGeometry(positions, surface.normals.slice(), surface.indices.slice())
    host.geos.push(geometry)
    const mesh = this.options.makeMesh(geometry, this.options.material())
    host.group.add(mesh)
  }
}
