import * as THREE from 'three'
import { smooth } from '../../noise'
import { shadowAnchor } from '../../shadow-anchor'
import type { Atmosphere } from '../atmosphere'
import { clearFog, clearHaze } from '../air-density'
import { col, PAL } from '../palette'

const stormTop = col('#617386')
const stormHorizon = col('#a5a19a')
const stormCloud = col('#8995a1')
const duskCloud = col('#f0925c')
/** Погода меняется медленно и одинаково для одного и того же часа: от ясного утра до рваных облаков. */
const coverAt = (hours: number) => 0.34 + 0.2 * Math.sin(hours * 0.31 + 1.3) + 0.12 * Math.sin(hours * 0.83 + 4)

export function AtmosphereUpdate(this: Atmosphere, cam: THREE.Vector3, hours: number, rad: number, dt: number): void {
  const a = ((hours - 6) / 24) * Math.PI * 2
  const e = Math.sin(a)
  this.elev = e
  const day = smooth(-0.05, 0.4, e)
  const dusk = Math.max(0, 1 - Math.abs(e) / 0.28)
  this.night = 1 - smooth(-0.25, 0.05, e)
  const blend = (k: 'top' | 'hor' | 'hemiS' | 'hemiG', out: THREE.Color) => {
    out
      .copy(PAL.night[k])
      .lerp(PAL.day[k], day)
      .lerp(PAL.dusk[k], dusk * 0.85)
    return out
  }
  blend('top', this.uniforms.top.value)
  blend('hor', this.uniforms.hor.value)
  const storm = smooth(0.08, 0.72, Math.max(0, Math.min(1, this.storm)))
  this.uniforms.top.value.lerp(stormTop, storm * 0.42)
  this.uniforms.hor.value.lerp(stormHorizon, storm * 0.24)
  this.uniforms.sunCol.value.setRGB(1, 0.65, 0.35).multiplyScalar(smooth(-0.15, 0.2, e) * (0.4 + dusk) * (1 - storm * 0.22))
  const dir = new THREE.Vector3(Math.cos(a) * 0.8, e, 0.45).normalize()
  this.uniforms.sunDir.value.copy(dir)
  blend('hemiS', this.hemi.color)
  blend('hemiG', this.hemi.groundColor)
  // Отражённый свет: без него стены, стоящие спиной к солнцу, читались как чёрные плиты.
  this.hemi.intensity = 0.55 + day * 0.48 + dusk * 0.12
  this.amb.intensity = 0.18 + day * 0.25 + dusk * 0.14
  // окружение тускнеет к ночи, иначе металл «светится» в темноте
  if (this.scene.environment) this.scene.environmentIntensity = 0.16 + day * 0.5 + dusk * 0.22
  const moon = e < 0
  this.sun.color.set(moon ? '#8ea4d0' : '#ffe6c4').lerp(col('#ff9a50'), dusk * 0.7)
  this.sun.intensity = (moon ? 0.62 * (1 - smooth(-0.9, -0.1, e) * 0.2) : 3.7 * smooth(-0.02, 0.3, e) + 0.3) * (1 - storm * 0.28)
  const ld = moon ? dir.clone().negate().setY(Math.abs(dir.y)) : dir
  const lightOffset = ld.clone().multiplyScalar(150)
  lightOffset.y += 40
  if (this.csm) {
    // Каскады ставит CSM по камере сам; атмосфера отдаёт только свет и его направление
    // полёта (от солнца к сцене — противоположно смещению солнца от цели).
    this.csm.sync(this.sun.color, this.sun.intensity, lightOffset.clone().normalize().negate())
    this.csm.update()
  } else {
    shadowAnchor(cam, lightOffset, this.sun.shadow.mapSize.x, this.shadowHalfSpan, this.sun.target.position)
    this.sun.position.copy(this.sun.target.position).add(lightOffset)
    this.sun.target.updateMatrixWorld()
  }
  // туман
  this.runtime.tmp.copy(this.uniforms.hor.value).multiplyScalar(0.9)
  this.runtime.tmp.lerp(col('#7a9a3a'), rad * 0.5).lerp(col('#a09a8c'), this.storm * 0.4)
  this.fogCol.copy(this.runtime.tmp)
  this.fog.color.copy(this.runtime.tmp)
  // Два слоя воздуха: близкая пыль (квадратичная плотность) и общая дымка, в которой километр
  // ещё читается. Раньше дымка съедала всё за полкилометра, и мир кончался ровной линией.
  const target = clearFog(this.storm) + this.night * 0.0005 + rad * 0.002
  this.fog.density += (target - this.fog.density) * Math.min(1, dt * 0.8)
  this.haze = clearHaze(this.storm, dusk)
  this.skyFog = 1
  this.dome.position.copy(cam)
  this.stars.position.copy(cam)
  this.clouds.position.set(cam.x, cam.y + 4, cam.z)
  // звёзды только в настоящей темноте: night~0.5 в сумерках ещё даёт видимое небо
  ;(this.stars.material as THREE.PointsMaterial).opacity = smooth(0.55, 0.95, this.night) * 0.9
  const cm = this.clouds.material as THREE.MeshBasicMaterial
  // Ночью облака не исчезают, а становятся тёмными пятнами на звёздах.
  cm.opacity = Math.min(1, (0.62 + day * 0.24 + dusk * 0.2) * (1 + storm * 0.2))
  cm.color.setRGB(1, 0.98, 0.95).lerp(duskCloud, dusk * 0.62).lerp(stormCloud, storm * 0.6).multiplyScalar(0.02 + day * 0.86 + dusk * 0.4 * (1 - day))
  this.sky.cover.value = Math.min(1, coverAt(hours) + storm * 0.55)
  const wind = dt * (0.00055 + storm * 0.0016)
  this.sky.drift.value.x = (this.sky.drift.value.x + wind) % 64
  this.sky.drift.value.y = (this.sky.drift.value.y + wind * 0.35) % 64
  this.uniforms.moonDir.value.copy(ld)
  this.uniforms.moon.value = moon ? smooth(0.02, 0.2, -e) * (1 - storm * 0.8) : 0
  this.uniforms.ridges.value = 1 - smooth(0.15, 0.7, this.storm)
}
