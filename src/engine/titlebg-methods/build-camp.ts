import * as THREE from 'three'
import { mat } from '../materials'
import { heightAt } from '../terrain'
import type { TitleBackdrop } from '../titlebg'
export function TitleBackdropBuildCamp(this: TitleBackdrop): void {
  const gx = 12,
    gz = 62
  const gy = heightAt(gx, gz)
  // костёр
  const fire = new THREE.Group()
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), mat('rock'))
    rock.position.set(Math.cos(a) * 0.95, 0.1, Math.sin(a) * 0.95)
    rock.castShadow = true
    fire.add(rock)
  }
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.5, 6), mat('rust'))
    log.rotation.set(Math.PI / 2.4, (i / 4) * Math.PI, 0.3)
    log.position.y = 0.2
    fire.add(log)
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 1.5, 7),
    new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9 }),
  )
  flame.position.y = 0.85
  fire.add(flame)
  const flame2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 1.0, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0.95 }),
  )
  flame2.position.y = 0.7
  fire.add(flame2)
  const fireLight = new THREE.PointLight(0xffa040, 22, 26, 2)
  fireLight.position.set(0, 1.4, 0)
  fire.add(fireLight)
  this.runtime.lampGlow.push(fireLight)
  fire.position.set(gx, gy, gz)
  this.scene.add(fire)
  this.fire = { group: fire, flame, flame2, light: fireLight }
  // палатка
  const tent = new THREE.Group()
  const cloth = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.2, 4), mat('concrete2'))
  cloth.rotation.y = Math.PI / 4
  cloth.castShadow = true
  tent.add(cloth)
  tent.position.set(gx - 5, gy + 1.05, gz - 1.4)
  tent.rotation.y = 0.4
  this.scene.add(tent)
  // ящики вокруг
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), mat(i % 2 ? 'rust' : 'metal'))
    const a = i * 1.6
    b.position.set(gx + 3 + Math.cos(a) * 2.2, gy + 0.45, gz + Math.sin(a) * 2.2 + 1)
    b.rotation.y = a
    b.castShadow = true
    this.scene.add(b)
  }
  // столб с фонарём — тёплая точка на среднем плане
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.2, 8), mat('metal'))
  pole.position.set(gx + 7, gy + 2.6, gz + 3)
  this.scene.add(pole)
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), new THREE.MeshBasicMaterial({ color: 0xffcf90 }))
  lamp.position.set(gx + 7, gy + 5.1, gz + 3)
  this.scene.add(lamp)
  const lampLight = new THREE.PointLight(0xffc070, 9, 20, 2)
  lampLight.position.set(gx + 7, gy + 4.9, gz + 3)
  this.scene.add(lampLight)
  this.runtime.lampGlow.push(lampLight)
}
