import * as THREE from 'three'
import { hound, humanoid } from '../models'
import { heightAt } from '../terrain'
import type { TitleBackdrop } from '../titlebg'
export function TitleBackdropBuildActors(this: TitleBackdrop): void {
  const people: [number, number, number, number][] = [
    // x, z, yaw, скорость обхода
    [12.8, 64.6, 2.9, 0],
    [10.4, 61.2, 0.5, 0],
  ]
  for (const [x, z, yaw] of people) {
    const model = humanoid({ color: '#4c4238', accent: '#6d5a44', skin: '#b08a6a', who: `title:${x}` })
    model.group.position.set(x, heightAt(x, z), z)
    model.group.rotation.y = yaw
    model.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true
    })
    this.scene.add(model.group)
    if (model.gun) model.gun.visible = false
    this.runtime.actors.push({ g: model.group, legs: model.legs, arms: model.arms, ph: Math.random() * 6, speed: 0, path: [], i: 0 })
  }
  const dog = hound('#3a3428', '#8a6a3a', 0.85)
  const dx = 14.4,
    dz = 60.6
  dog.group.position.set(dx, heightAt(dx, dz), dz)
  this.scene.add(dog.group)
  this.runtime.actors.push({ g: dog.group, legs: dog.legs, arms: [], ph: 1, speed: 0, path: [], i: 0 })
}
