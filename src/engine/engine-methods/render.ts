import { currentBoat } from '../vehicles/boat/runtime'
import { motionPrefs } from '../motion-prefs'
import { boatEngineSound } from '../vehicles/boat/sound'
import { currentBuggy } from '../vehicles/buggy'
import { buggyEngineSound } from '../vehicles/buggy/sound'
import { restoreSubsurfaceView, subsurfaceView } from '../subsurface/view'
import { animateWater, hideSea, updateSea } from '../water/render'
import { waterView } from '../water/view'
import * as THREE from 'three'
import { renderVehicles, vehicleCamera } from '../vehicles'
import { markScouted } from '../../game/jobs'
import { derived } from '../../game/rules'
import { G } from '../../game/store'
import { audio, type AudioState } from '../audio'
import { updateEye } from '../light/eye'
import { roomLight } from '../light/room-light'
import { homeRoomAt } from '../../game/home'
import { suggestHeadphones } from '../hints/headphones'
import { mineSectionAt } from '../subsurface/layout'
import { surroundings } from './surroundings'
import { updateHomeFixtureEffects } from '../home/fixtures'
import { X, updateFx } from '../ctx'
import { cameraTrauma } from '../camera-trauma'
import type { Engine } from '../engine'
import { GAME_RECOVERY_SLOT } from '../saves/session-recovery'
import { renderProps, updateTerminalsGlow } from '../interact'
import { mat } from '../materials'
import { photo } from '../photo/state'
import { currentWeapon, eyeOffset, updateViewModel } from '../player'
import { down, Input } from '../player/input'
import { advanceLean, LEAN_MAX_OFFSET, leanInput, resolveLeanPose } from '../player/lean'
import { radAt, siteAt } from '../terrain'
import { setLevelEnvironmentOverrides } from '../level-editor/environment'
const cameraShakeOffset = new THREE.Vector3()
const cameraLeanRight = new THREE.Vector3()
const cameraLeanDirection = new THREE.Vector3()

export function EngineRender(this: Engine, dt: number, alpha: number, ui: boolean): void {
  const s = G()
  const P = X.player
  const cam = X.camera
  // позиция камеры
  const tgtEye = eyeOffset()
  this.eyeY += (tgtEye - this.eyeY) * Math.min(1, dt * 14)
  const px = P.prev.x + (P.pos.x - P.prev.x) * alpha,
    py = P.prev.y + (P.pos.y - P.prev.y) * alpha,
    pz = P.prev.z + (P.pos.z - P.prev.z) * alpha
  // Покачивание и крен камеры — главный источник укачивания. Их отключает и
  // настройка «без тряски», и системная prefers-reduced-motion.
  const still = s.settings.noShake || motionPrefs.reduced
  const shake = cameraTrauma.update(dt, !still)
  const bob = P.moving && !still ? Math.sin(P.legT * 1.0) * (P.sprint ? 0.045 : 0.025) : 0
  const w = currentWeapon()
  cam.position.set(px, py + this.eyeY + bob, pz)
  if (P.dead) {
    P.lean = 0
    this.deathT += dt
    cam.position.y = py + 0.2 + Math.max(0, 0.5 - this.deathT)
    cam.rotation.set(Math.min(0.2, P.pitch), P.yaw, Math.min(1.4, this.deathT * 1.2), 'YXZ')
  } else
    cam.rotation.set(
      P.pitch + P.recoil * 0.012,
      P.yaw,
      P.moving && !still ? Math.cos(P.legT * 0.5) * 0.004 : 0,
      'YXZ',
    )
  const inVehicle = !!currentBoat()?.occupied || !!currentBuggy()?.occupied
  const leanTarget = !ui && !P.dead && !P.swimming && !inVehicle ? leanInput(down('leanLeft') || Input.pad.leanLeft, down('leanRight') || Input.pad.leanRight) : 0
  P.lean = advanceLean(P.lean, leanTarget, dt)
  if (!P.dead && Math.abs(P.lean) > 0.001) {
    cameraLeanRight.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw))
    cameraLeanDirection.copy(cameraLeanRight).multiplyScalar(Math.sign(P.lean))
    const obstruction = X.phys.raycast(cam.position, cameraLeanDirection, LEAN_MAX_OFFSET, P.body, (collider) => {
      const owner = X.phys.owners.get(collider.handle)
      return !owner || (owner.kind !== 'actor' && owner.kind !== 'player')
    })
    const leanPose = resolveLeanPose(P.lean, obstruction?.dist ?? null, !still)
    cam.position.addScaledVector(cameraLeanRight, leanPose.offset)
    cam.rotation.z += leanPose.roll
  }
  // FOV
  const baseFov = s.settings.fov
  const targetFov = P.aiming && !P.dead ? baseFov / Math.max(1.1, w.zoom) : baseFov + (P.sprint ? 5 : 0)
  cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 12)
  cam.updateProjectionMatrix()
  renderVehicles(alpha)
  vehicleCamera(cam, alpha)
  cam.rotateZ(shake.roll)
  cam.position.add(cameraShakeOffset.set(shake.x, shake.y, 0).applyQuaternion(cam.quaternion))
  this.photo.place(cam, dt)
  if (s.flags.editor_level_preview === true) {
    hideSea()
    X.far?.hide()
    X.cover?.hide()
    if (this.sceneRuntime) {
      this.sceneRuntime.render(dt, ui)
      updateFx(dt)
      this.updateDust(dt)
      ;(this.dust.material as THREE.PointsMaterial).opacity = 0.45 * this.sceneRuntime.document.look.dust
    } else {
      X.atmo.storm = 0
      X.atmo.update(cam.position, s.time, 0, dt)
      setLevelEnvironmentOverrides(this.editorLevelDocument?.environment)
    }
    for (const actor of X.actors) actor.render(alpha, dt)
    renderProps(alpha)
    updateViewModel(dt)
    this.interact(dt)
    updateTerminalsGlow(X.now)
    if (!ui) this.hud(dt)
    // В авторской сцене (вне предпросмотра студии) работают автосохранение и session recovery.
    if (this.sceneRuntime && !this.embedded && !s.gameOver) {
      this.gameRecoverySaveT += dt
      if (this.gameRecoverySaveT >= 20 && s.screen === 'game') {
        this.gameRecoverySaveT = 0
        void this.saveGame(GAME_RECOVERY_SLOT)
      }
      this.saveT += dt
      if (this.saveT > 150 && s.settings.autosave && !P.dead && !ui && !this.combat) {
        this.saveT = 0
        void this.saveGame('auto')
      }
    }
    drawFrame(this, dt)
    return
  }
  // игровые объекты
  for (const a of X.actors) a.render(alpha, dt)
  renderProps(alpha)
  updateViewModel(dt)
  updateFx(dt)
  updateTerminalsGlow(X.now)
  // мир
  // Бюджет стриминга — миллисекунды кадра (STREAM_BUDGET_MS), не «шаги»: кольцо чанков обязано поспевать за движением.
  X.world.update(P.pos.x, P.pos.z, ui ? 0 : Infinity)
  this.chunkActivations.update(ui ? 0 : 1)
  X.caves?.update()
  updateHomeFixtureEffects(dt)
  X.world.updateFires(dt)
  X.atmo.storm = this.storm.update(dt, s.time, () => this.isIndoor(), ui)
  const rad = radAt(P.pos.x, P.pos.z)
  restoreSubsurfaceView(X.atmo)
  this.storm.before()
  X.atmo.update(cam.position, s.time, rad, dt)
  roomLight(X.atmo, this.isIndoor(), dt)
  this.storm.draw(s.time)
  animateWater(X.now, X.atmo)
  updateSea(X.scene, cam.position, s.settings.quality)
  waterView(X.atmo, cam.position)
  subsurfaceView(X.atmo, cam.position)
  // Замкнутые места (стартовый бункер) сами ограничивают мир: горизонта у них нет.
  if (X.world.streamingLimit === null) {
    X.far?.update(P.pos.x, P.pos.z, X.world.viewR)
    X.cover?.update(P.pos.x, P.pos.y - 0.9, P.pos.z, X.now, 0.3 + X.atmo.storm * 0.7)
  } else {
    X.far?.hide()
    X.cover?.hide()
  }
  X.mega.update(P.pos.x, P.pos.z, X.atmo.fogCol, X.atmo.night)
  this.updateDust(dt)
  this.updateLights(dt)
  if (!ui) updateEye(X.renderer, dt)
  mat('bio')
  ;(mat('bio') as THREE.MeshStandardMaterial).emissiveIntensity = s.flags.archive_dead ? 0.03 : 0.45 + Math.sin(X.now * 1.5) * 0.1
  this.interact(dt)
  // Пока открыт UI, мир на паузе: не публикуем pose/radar 10–20 Гц в хранилище,
  // иначе весь App и HUD перерендериваются без изменений.
  if (!ui) this.hud(dt)
  // музыка и аудио
  const site = siteAt(P.pos.x, P.pos.z)
  const inSite = site && Math.hypot(P.pos.x - site.x, P.pos.z - site.z) < site.r + 10
  if (inSite && site.type !== 'hub') markScouted(site.type)
  const indoor = this.isIndoor()
  const as: AudioState = {
    threat: this.threatSmooth,
    combat: this.combat,
    night: X.atmo.night,
    rad,
    storm: X.atmo.storm,
    stormBearing: this.storm.bearing(s.time),
    indoor,
    ...surroundings(indoor),
    homeRoom: homeRoomAt(P.pos.x, P.pos.z) ?? undefined,
    homeShower: s.flags.home_shower_on === true,
    zone: inSite ? (site!.type === 'hub' || site!.type === 'hamlet' ? 'settlement' : site!.type === 'archive' ? 'archon' : 'wild') : 'wild',
    hp: s.hp / derived(s.character).hpMax,
    moving: P.moving,
    ...(this.editorLevelDocument?.audio ? {
      musicEnabled: this.editorLevelDocument.audio.musicEnabled,
      musicVolume: this.editorLevelDocument.audio.musicVolume,
      ambienceVolume: this.editorLevelDocument.audio.ambienceVolume,
    } : {}),
  }
  audio.update(dt, as)
  if (!ui) suggestHeadphones(() => as.zone === 'archon' || !!mineSectionAt(P.pos.x, P.pos.y, P.pos.z))
  audio.vehicleEngine(boatEngineSound(currentBoat()) ?? buggyEngineSound(currentBuggy()))
  // Внутренний session checkpoint не зависит от пользовательской настройки автосохранения.
  this.gameRecoverySaveT += dt
  if (this.gameRecoverySaveT >= 20 && s.screen === 'game' && !s.gameOver && s.flags.editor_level_preview !== true) {
    this.gameRecoverySaveT = 0
    void this.saveGame(GAME_RECOVERY_SLOT)
  }
  // Публичное автосохранение по пользовательскому интервалу
  this.saveT += dt
  if (this.saveT > 150 && s.settings.autosave && !P.dead && !ui && !this.combat) {
    this.saveT = 0
    this.saveGame('auto')
  }
  drawFrame(this, dt)
}

/** Последний шаг обоих миров, открытого и авторского: кадр, оружие поверх него и снимок фоторежима. */
function drawFrame(engine: Engine, dt: number) {
  const { on, focus, blur } = photo()
  engine.worldPipeline?.setFocus(focus, on ? blur : 0)
  if (engine.worldPipeline) engine.worldPipeline.render(dt)
  else X.renderer.render(X.scene, X.camera)
  if (on) engine.photo.finish(X.renderer.domElement)
  else engine.renderViewModel()
}
