import * as THREE from 'three'
import { smooth } from '../../noise'
import { shadowAnchor } from '../../shadow-anchor'
import type { Atmosphere } from '../atmosphere'
import { col, PAL } from '../palette'

const stormTop = col('#617386')
const stormHorizon = col('#a5a19a')
const stormCloud = col('#8995a1')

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
  this.hemi.intensity = 0.55 + day * 0.75 + dusk * 0.12
  this.amb.intensity = 0.18 + day * 0.42 + dusk * 0.16
  // окружение тускнеет к ночи, иначе металл «светится» в темноте
  if (this.scene.environment) this.scene.environmentIntensity = 0.16 + day * 0.5 + dusk * 0.22
  const moon = e < 0
  this.sun.color.set(moon ? '#8ea4d0' : '#ffe6c4').lerp(col('#ff9a50'), dusk * 0.7)
  this.sun.intensity = (moon ? 0.3 * (1 - smooth(-0.9, -0.1, e) * 0.2) : 3.1 * smooth(0.0, 0.3, e) + 0.12) * (1 - storm * 0.28)
  const ld = moon ? dir.clone().negate().setY(Math.abs(dir.y)) : dir
  const lightOffset = ld.clone().multiplyScalar(150)
  lightOffset.y += 40
  shadowAnchor(cam, lightOffset, this.sun.shadow.mapSize.x, 70, this.sun.target.position)
  this.sun.position.copy(this.sun.target.position).add(lightOffset)
  this.sun.target.updateMatrixWorld()
  // туман
  this.runtime.tmp.copy(this.uniforms.hor.value).multiplyScalar(0.9)
  this.runtime.tmp.lerp(col('#7a9a3a'), rad * 0.5).lerp(col('#a09a8c'), this.storm * 0.4)
  this.fogCol.copy(this.runtime.tmp)
  this.fog.color.copy(this.runtime.tmp)
  // базовая плотность выше прежней: дальние объекты «уходят в воздух», а не висят плоско
  // Плотность ниже: раньше средний план «съедался» дымкой и силуэты читались плоско.
  const target = 0.0032 + this.night * 0.0014 + rad * 0.002 + this.storm * 0.0035
  this.fog.density += (target - this.fog.density) * Math.min(1, dt * 0.8)
  this.dome.position.copy(cam)
  this.stars.position.copy(cam)
  this.clouds.position.set(cam.x, cam.y + 2500, cam.z)
  // звёзды только в настоящей темноте: night~0.5 в сумерках ещё даёт видимое небо
  ;(this.stars.material as THREE.PointsMaterial).opacity = smooth(0.55, 0.95, this.night) * 0.9
  const cm = this.clouds.material as THREE.MeshBasicMaterial
  cm.opacity = (0.16 + day * 0.5 + dusk * 0.42) * (1 - this.night * 0.8) * (1 + storm * 0.4)
  cm.color.setRGB(1, 0.96, 0.9).lerp(new THREE.Color('#e88a52'), dusk * 0.7).lerp(stormCloud, storm * 0.6)
  this.clouds.rotation.z += dt * (0.0025 + storm * 0.004)
}
