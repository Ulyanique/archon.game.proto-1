import { TitleBackdropBuildActors } from './titlebg-methods/build-actors'
import { TitleBackdropBuildBirds } from './titlebg-methods/build-birds'
import { TitleBackdropBuildCamp } from './titlebg-methods/build-camp'
import { TitleBackdropBuildClouds } from './titlebg-methods/build-clouds'
import { TitleBackdropBuildFarSilhouette } from './titlebg-methods/build-far-silhouette'
import { TitleBackdropBuildPylons } from './titlebg-methods/build-pylons'
import { TitleBackdropBuildTerrain } from './titlebg-methods/build-terrain'
import { TitleBackdropUpdate } from './titlebg-methods/update'
import { VIEW } from './titlebg-resources'
import { TitleBackdropRuntime } from './titlebg-state'
// Кинематографичный фон титульного экрана: отдельная сцена, собранная из тех же
// процедурных функций, что и игра (рельеф, ЛЭП, мегаструктуры, актёры).
// Работает независимо от игрового мира и физики: только геометрия и свет,
// поэтому фон строится за считанные миллисекунды и ничего не стоит на CPU.
import * as THREE from 'three'
import { heightAt, SEED } from './terrain'
import { Atmosphere } from './world'

/** Точка обзора: гребень над хабом, на запад смотрит закат, впереди — ЛЭП к Архону. */

export interface TitleBackdropState {
  /** 0 — «О проекте», 1 — создание персонажа, 2 — загрузка */
  view: number
}

export class TitleBackdrop {
  scene = new THREE.Scene()
  cam = new THREE.PerspectiveCamera(52, 1, 0.1, 9000)
  atmo!: Atmosphere
  /** @internal Состояние, общее для модулей поведения этого экземпляра. */
  readonly runtime = new TitleBackdropRuntime()

  reducedMotion = false
  ready = false

  async build() {
    const s = this.scene
    s.fog = new THREE.FogExp2(0x8a7358, 0.0038)
    this.atmo = new Atmosphere(s, 2048)
    this.atmo.fog.density = 0.0038
    this.buildTerrain()
    this.buildPylons()
    this.buildFarSilhouette()
    this.buildCamp()
    this.buildClouds()
    this.buildBirds()
    this.buildActors()
    this.cam.position.set(VIEW.x, heightAt(VIEW.x, VIEW.z) + 3.6, VIEW.z)
    this.cam.rotation.set(-0.045, VIEW.yaw, 0, 'YXZ')
    this.ready = true
  }

  // ───── рельеф: та же heightAt, что в игре, крупными треугольниками ─────
  private buildTerrain() {
    return TitleBackdropBuildTerrain.call(this)
  }

  // ───── ЛЭП: цепочка опор, уходящая к горизонту ─────
  private buildPylons() {
    return TitleBackdropBuildPylons.call(this)
  }

  // ───── дальний силуэт: мегаструктуры Архона на горизонте ─────
  private buildFarSilhouette() {
    return TitleBackdropBuildFarSilhouette.call(this)
  }

  // ───── лагерь на переднем плане: костёр, палатка, ящики ─────
  private buildCamp() {
    return TitleBackdropBuildCamp.call(this)
  }

  fire?: { group: THREE.Group; flame: THREE.Mesh; flame2: THREE.Mesh; light: THREE.PointLight }

  private buildClouds() {
    return TitleBackdropBuildClouds.call(this)
  }

  private buildBirds() {
    return TitleBackdropBuildBirds.call(this)
  }

  // ───── люди у костра: два силуэта и зверь ─────
  private buildActors() {
    return TitleBackdropBuildActors.call(this)
  }

  /** Смена «плана»: при уходе в меню персонажа камера поднимается и отъезжает. */
  setView(v: number) {
    this.runtime.target = v
  }
  setReducedMotion(value: boolean) {
    this.reducedMotion = value
  }

  update(dt: number) {
    return TitleBackdropUpdate.call(this, dt)
  }

  resize(w: number, h: number) {
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      // Модели людей и оружия лежат на общем складе: ими пользуется и сама игра.
      if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose()
      const mm = m.material as THREE.Material | THREE.Material[] | undefined
      for (const x of Array.isArray(mm) ? mm : mm ? [mm] : []) if (!x.userData.shared) x.dispose()
    })
    this.scene.clear()
    this.ready = false
  }
}

/** Сливает набор геометрий в одну — меньше draw calls на опорах ЛЭП. */

export const titleViewSeed = SEED
