import * as THREE from 'three'
import { CSM } from 'three/examples/jsm/csm/CSM.js'

/**
 * Каскадные тени (CSM) за флагом `?csm=1` (или `archon.csm = '1'` в localStorage).
 *
 * По умолчанию драйвер не создаётся и рендер идёт прежним одним каскадом
 * (см. shadow-anchor.ts): это спайк с критерием «не хуже и измеримо», а не замена
 * основной тени. Включается на каждый кадр из Atmosphere.update вместо якоря солнца.
 *
 * Интеграция с нашими материалами: three-евский `CSM.setupMaterial` напрямую
 * перезаписывает `material.onBeforeCompile`, поэтому здесь обработчики компонуются —
 * сначала прежний (детали поверхности/земли), потом CSM (только юниформы); ключи
 * программ тоже компонуются, чтобы CSM-программы не делили кэш с обычными.
 * Воздух (shaders/air.ts) патчит глобальные ShaderChunk.fog_* и с CSM не конфликтует.
 *
 * Материалы без USE_CSM при включённом CSM получают fallback-ветку чанка:
 * освещение от всех каскадных светов сразу (каждый с полной силой солнца), то есть
 * заметно ярче. Поэтому покрытие должно быть почти полным: фабрики материалов
 * (surfaceDetail, std, finishMaterial, ground) зовут setupCsmMaterial при создании,
 * а setupScene после прогрева и смены качества добирает остальные.
 */
export const CSM_FLAG = 'csm'
export const CSM_STORAGE_KEY = 'archon.csm'

/** Флаг включается параметром `?csm=1` или записью `archon.csm = '1'` в хранилище. */
export function csmEnabled(search: string, stored: string | null): boolean {
  return new URLSearchParams(search).get(CSM_FLAG) === '1' || stored === '1'
}

/** Контракт драйвера теней: Atmosphere каждый кадр отдаёт ему свет вместо якоря. */
export interface CsmDriver {
  /** Цвет, сила и направление полёта света (от солнца к сцене), единичный вектор. */
  sync(color: THREE.Color, intensity: number, travelDirection: THREE.Vector3): void
  /** Пересчитать каскады по камере; после смены позиции камеры, до рендера. */
  update(): void
  /** Размер карты на каскад; 0 — тени выключены. */
  setShadowSize(size: number): void
}

export interface CsmSunOptions {
  /** Число каскадов. По умолчанию 4. */
  cascades?: number
  /** Дальше этого расстояния теней нет, метры. По умолчанию 900. */
  maxFar?: number
  /** Размер shadow map каждого каскада, обычно берут из профиля качества. */
  shadowMapSize: number
}

interface SavedMaterialFx {
  onBeforeCompile: THREE.Material['onBeforeCompile']
  customProgramCacheKey: THREE.Material['customProgramCacheKey']
}

export class CsmSun implements CsmDriver {
  readonly csm: CSM
  private readonly setupDone = new WeakSet<THREE.Material>()
  private readonly restoreFx = new Map<THREE.Material, SavedMaterialFx>()

  constructor(
    scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    opts: CsmSunOptions,
  ) {
    this.csm = new CSM({
      camera,
      parent: scene,
      cascades: opts.cascades ?? 4,
      maxFar: opts.maxFar ?? 900,
      shadowMapSize: opts.shadowMapSize,
      shadowBias: -0.0006,
      lightNear: 1,
      lightFar: 4000,
      lightMargin: 250,
      mode: 'practical',
    })
    // Мягкий переход между каскадами вместо видимого шва на границах.
    this.csm.fade = true
    this.csm.updateFrustums()
  }

  get lights(): THREE.DirectionalLight[] {
    return this.csm.lights
  }

  sync(color: THREE.Color, intensity: number, travelDirection: THREE.Vector3): void {
    this.csm.lightDirection.copy(travelDirection)
    for (const light of this.csm.lights) {
      light.color.copy(color)
      light.intensity = intensity
    }
  }

  update(): void {
    this.camera.updateMatrixWorld()
    this.csm.update()
    // normalBias долей текселя своего каскада: у дальней карты тексель крупнее,
    // и фиксированные сантиметры там перестают работать против акне.
    for (const light of this.csm.lights) {
      const cam = light.shadow.camera as THREE.OrthographicCamera
      const texel = (cam.right - cam.left) / Math.max(1, light.shadow.mapSize.width)
      light.shadow.normalBias = texel * 0.75
    }
  }

  setShadowSize(size: number): void {
    this.csm.shadowMapSize = Math.max(1, size)
    for (const light of this.csm.lights) {
      light.castShadow = size > 0
      if (size > 0) {
        light.shadow.mapSize.set(size, size)
        light.shadow.map?.dispose()
        light.shadow.map = null
      }
    }
  }

  /**
   * Подключает материал к каскадам, компоновав обработчики вместо перезаписи:
   * прежний onBeforeCompile (детали) продолжает работать, CSM добавляет юниформы.
   * Повторный вызов на том же материале — no-op.
   */
  setupMaterial<T extends THREE.Material>(material: T): T {
    if (this.setupDone.has(material)) return material
    const prev = material.onBeforeCompile
    const prevKey = material.customProgramCacheKey?.bind(material)
    this.csm.setupMaterial(material)
    const csmHandler = material.onBeforeCompile
    this.restoreFx.set(material, {
      onBeforeCompile: prev,
      customProgramCacheKey: prevKey ?? (() => material.onBeforeCompile.toString()),
    })
    material.onBeforeCompile = (shader, renderer) => {
      if (prev) prev.call(material, shader, renderer)
      csmHandler.call(material, shader, renderer)
    }
    material.customProgramCacheKey = () => `${prevKey ? prevKey() : 'material'}|csm${this.csm.cascades}`
    material.needsUpdate = true
    this.setupDone.add(material)
    return material
  }

  /** Добирает все материалы поддерева, ещё не подключённые; возвращает их число. */
  setupScene(root: THREE.Object3D): number {
    let count = 0
    root.traverse((object) => {
      const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
      if (!material) return
      for (const m of Array.isArray(material) ? material : [material]) {
        if (!this.setupDone.has(m)) {
          this.setupMaterial(m)
          count++
        }
      }
    })
    return count
  }

  /** Снимает каскады и возвращает материалам их прежние обработчики и ключи программ. */
  dispose(): void {
    // dispose() у CSM чистит только материалы; светы из сцены убирает remove().
    this.csm.remove()
    this.csm.dispose()
    for (const [material, prev] of this.restoreFx) {
      material.onBeforeCompile = prev.onBeforeCompile
      material.customProgramCacheKey = prev.customProgramCacheKey
      material.needsUpdate = true
    }
    this.restoreFx.clear()
  }
}

let active: CsmSun | null = null

/** Делает драйвер глобальным для фабрик материалов; null — CSM выключен (no-op везде). */
export function activateCsm(csm: CsmSun | null): void {
  active = csm
}

export function activeCsmSun(): CsmSun | null {
  return active
}

/** Точка входа фабрик: при выключенном CSM возвращает материал как есть. */
export function setupCsmMaterial<T extends THREE.Material>(material: T): T {
  return active ? active.setupMaterial(material) : material
}

/** Страховочный обход сцены (после прогрева, при смене качества); без CSM — no-op. */
export function setupCsmOnScene(root: THREE.Object3D): number {
  return active ? active.setupScene(root) : 0
}
