import * as THREE from 'three'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { materials } from '../materials'
import { prewarmScene, warmGroup } from '../render-pipeline/prewarm'
import { currentBuggy } from '../vehicles/buggy'
import { setupCsmOnScene } from '../shadow-csm'
import { warmWaterMaterials } from '../water/render'
import { stormWallMaterial } from '../weather/wall'
import { lampMats } from '../world'

const target = (engine: Engine) => engine.worldPipeline?.composer?.renderTarget1 ?? null
const canCompile = () => typeof X.renderer?.compileAsync === 'function'

/**
 * Вспышки и искры рождаются только в бою, порт и лодка — только у моря. Материалы не
 * освобождаются, иначе видеокарта выгрузит собранную программу.
 */
const extras = [
  new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false }),
  new THREE.MeshBasicMaterial({ fog: false }),
  new THREE.MeshBasicMaterial(),
  new THREE.MeshBasicMaterial({ transparent: true }),
  new THREE.LineBasicMaterial(),
  new THREE.MeshStandardMaterial(),
  new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }),
  new THREE.MeshStandardMaterial({ transparent: true }),
  new THREE.MeshStandardMaterial({ vertexColors: true }),
  new THREE.MeshStandardMaterial({ flatShading: true }),
]
const warmCommon = async (engine: Engine) => {
  const warm = warmGroup([...Object.values(materials()), ...Object.values(lampMats), ...warmWaterMaterials(), stormWallMaterial(), ...extras])
  await prewarmScene(X.renderer, warm.group, X.camera, X.scene, target(engine))
  warm.dispose()
}

/** Оружие рисуется вторым проходом прямо на экран, у него свой набор источников. */
const warmHands = async () => {
  if (!X.vmCam) return
  const used = new Set<THREE.Material>()
  X.camera.traverse((node) => {
    const { material } = node as THREE.Mesh
    if (material) for (const one of Array.isArray(material) ? material : [material]) used.add(one)
  })
  const warm = warmGroup(used)
  await prewarmScene(X.renderer, warm.group, X.vmCam, X.scene, null)
  warm.dispose()
}

/** Общие материалы мира, вода и вспышки — пока ещё виден экран загрузки. */
export async function EngineWarmMaterials(this: Engine) {
  if (!canCompile()) return
  await warmCommon(this)
}

/** Содержимое конкретного места: до первого кадра после старта, загрузки или перехода. */
export function EngineWarmWorld(this: Engine) {
  if (!canCompile()) return
  // CSM: добираем материалы места до прогрева, чтобы программы собрались уже с каскадами.
  setupCsmOnScene(X.scene)
  const ticket = ++this.warmTicket
  this.warming = true
  X.lightBudget?.settle(X.player.pos)
  const current = () => ticket === this.warmTicket
  this.warmed = Promise.all([
    warmCommon(this),
    prewarmScene(X.renderer, X.scene, X.camera, X.scene, target(this)),
    warmHands(),
  ]).then(() => {
    if (!current()) return
    this.warming = false
    this.last = this.lastFrame = performance.now()
  })
  // Фары меняют набор источников, поэтому их вариант собирается заранее и незаметно.
  void this.warmed.then(() => {
    const beams = currentBuggy()?.model.lighting?.beams
    if (!current() || !beams?.length || beams[0].visible) return
    beams.forEach((beam) => { beam.visible = true })
    const work = prewarmScene(X.renderer, X.scene, X.camera, X.scene, target(this))
    beams.forEach((beam) => { beam.visible = false })
    return work
  })
}
