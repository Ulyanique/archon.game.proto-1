// Кинематографичный фон титульного экрана: отдельная сцена, собранная из тех же
// процедурных функций, что и игра (рельеф, ЛЭП, мегаструктуры, актёры).
// Работает независимо от игрового мира и физики: только геометрия и свет,
// поэтому фон строится за считанные миллисекунды и ничего не стоит на CPU.
import * as THREE from 'three'
import { heightAt, SEED } from './terrain'
import { Atmosphere } from './world'
import { humanoid, hound } from './models'
import { mat } from './materials'

/** Точка обзора: гребень над хабом, на запад смотрит закат, впереди — ЛЭП к Архону. */
const VIEW = { x: 22, z: 74, yaw: -0.42 }

export interface TitleBackdropState {
  /** 0 — «О проекте», 1 — создание персонажа, 2 — загрузка */
  view: number
}

export class TitleBackdrop {
  scene = new THREE.Scene()
  cam = new THREE.PerspectiveCamera(52, 1, 0.1, 9000)
  atmo!: Atmosphere
  private time = 0
  private target = 0
  private look = new THREE.Vector3()
  private cloud?: THREE.Points
  private birds: { g: THREE.Group; ph: number; r: number }[] = []
  private actors: { g: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[]; ph: number; speed: number; path: THREE.Vector3[]; i: number }[] = []
  private beaconT = 0
  private lampGlow: THREE.PointLight[] = []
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
    const size = 1400, seg = 150
    const geo = new THREE.PlaneGeometry(size, size, seg, seg)
    geo.rotateX(-Math.PI / 2)
    const pos = geo.attributes.position as THREE.BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    const cA = new THREE.Color('#5f5344'), cB = new THREE.Color('#7d6a4e'), cC = new THREE.Color('#4a4235')
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.set(pos.getX(i), 0, pos.getZ(i))
      const h = heightAt(v.x, v.z)
      pos.setY(i, h)
      // пыль, сухая трава и камень по высоте и склону
      const n = Math.sin(v.x * 0.07) * Math.cos(v.z * 0.05) * 0.5 + 0.5
      const c = cA.clone().lerp(cB, n).lerp(cC, Math.min(1, Math.max(0, (h - 6) / 22)))
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0, flatShading: true })
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(VIEW.x, 0, VIEW.z)
    this.scene.add(mesh)
  }

  // ───── ЛЭП: цепочка опор, уходящая к горизонту ─────
  private buildPylons() {
    const steel = mat('rust'), dark = mat('metal')
    const legs: THREE.BufferGeometry[] = []
    const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number, arr: THREE.BufferGeometry[] = legs) => {
      const b = new THREE.BoxGeometry(sx, sy, sz); b.translate(x, y, z); arr.push(b)
    }
    const n = 9
    const x0 = 62, z0 = 6, x1 = 290, z1 = -6
    // точки крепления проводов для «провисающих» линий
    const tops: THREE.Vector3[] = []
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / (n - 1), z = z0 + ((z1 - z0) * i) / (n - 1)
      const y = heightAt(x, z)
      // четыре ноги, сходящиеся к вершине
      for (const [dx, dz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
        const h = 17
        const seg = 3
        for (let k = 0; k < seg; k++) {
          const t0 = k / seg, t1 = (k + 1) / seg
          const r0 = 1.9 * (1 - t0 * 0.85), r1 = 1.9 * (1 - t1 * 0.85)
          const ax = dx * (r0 / 1.9), az = dz * (r0 / 1.9)
          const bx = dx * (r1 / 1.9), bz = dz * (r1 / 1.9)
          const len = Math.hypot(bx - ax, h / seg, bz - az)
          const b = new THREE.BoxGeometry(0.16, len, 0.16)
          b.translate((ax + bx) / 2, h * (t0 + t1) / 2, (az + bz) / 2)
          legs.push(b)
          void len
        }
      }
      for (let k = 1; k <= 4; k++) add(0, k * 4.2, 0, 6, 0.18, 0.18)
      add(0, 4.2, 0, 0.25, 0.25, 5.4, legs)
      tops.push(new THREE.Vector3(x, y + 17, z))
      // сами опоры ставим в мировых координатах — сцену не сдвигаем
      const merged = mergeGeos(legs.splice(0))
      const mesh = new THREE.Mesh(merged, steel); mesh.castShadow = true
      mesh.position.set(x, y, z); this.scene.add(mesh)
      const armL = new THREE.Mesh(new THREE.BoxGeometry(9, 0.22, 0.22), dark)
      armL.position.set(x, y + 15.4, z); this.scene.add(armL)
    }
    // провода: провисающие кривые между вершинами
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1b1a18, transparent: true, opacity: 0.75 })
    for (let i = 0; i < tops.length - 1; i++) {
      for (const off of [-3.4, 0, 3.4]) {
        const a = tops[i].clone(), b = tops[i + 1].clone()
        const pts: THREE.Vector3[] = []
        for (let k = 0; k <= 14; k++) {
          const t = k / 14
          const p = a.clone().lerp(b, t)
          p.y -= Math.sin(t * Math.PI) * 4.2
          p.x += off
          pts.push(p)
        }
        this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat))
      }
    }
  }

  // ───── дальний силуэт: мегаструктуры Архона на горизонте ─────
  private buildFarSilhouette() {
    const sil = new THREE.MeshBasicMaterial({ color: 0x514b40, fog: false })
    const lit = new THREE.MeshBasicMaterial({ color: 0xc5a478, fog: false })
    // Декорация титула, не игровой маркер: силуэт должен быть в кадре,
    // а не за его правым краем, как при буквальном направлении на ARCH.
    const dist = 850, bearing = -VIEW.yaw + 0.32
    const cx = VIEW.x + Math.sin(bearing) * dist, cz = VIEW.z - Math.cos(bearing) * dist
    const gy = heightAt(cx, cz)
    // главный шпиль
    const spire = new THREE.Group()
    let y = 0, w = 26
    for (let i = 0; i < 8; i++) {
      const h = 46 + (i % 3) * 16
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), sil)
      box.position.set(0, y + h / 2, 0); spire.add(box)
      y += h; w *= 0.8
    }
    spire.name = 'title-spire'; spire.scale.setScalar(0.56)
    spire.position.set(cx, gy, cz); this.scene.add(spire)
    // огни на гранях
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, r = 10 + (i % 4) * 3
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 1.6), lit)
      m.position.set(cx + Math.cos(a) * r, gy + (30 + (i % 9) * 22) * 0.56, cz + Math.sin(a) * r)
      this.scene.add(m)
    }
    // соседние обломки: второй и третий силуэты
    for (const [ox, oz, sc] of [[-260, 120, 0.6], [210, 210, 0.45]]) {
      const g2 = new THREE.Group(); let yy = 0, ww = 18 * sc
      for (let i = 0; i < 5; i++) {
        const h = 24 + (i % 2) * 20
        const b = new THREE.Mesh(new THREE.BoxGeometry(ww, h, ww), sil); b.position.set(0, yy + h / 2, 0); g2.add(b)
        yy += h; ww *= 0.82
      }
      g2.position.set(cx + ox, heightAt(cx + ox, cz + oz), cz + oz); this.scene.add(g2)
    }
  }

  // ───── лагерь на переднем плане: костёр, палатка, ящики ─────
  private buildCamp() {
    const gx = 12, gz = 62
    const gy = heightAt(gx, gz)
    // костёр
    const fire = new THREE.Group()
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), mat('rock'))
      rock.position.set(Math.cos(a) * 0.95, 0.1, Math.sin(a) * 0.95); rock.castShadow = true; fire.add(rock)
    }
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.5, 6), mat('rust'))
      log.rotation.set(Math.PI / 2.4, (i / 4) * Math.PI, 0.3); log.position.y = 0.2; fire.add(log)
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 7), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9 }))
    flame.position.y = 0.85; fire.add(flame)
    const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.0, 6), new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0.95 }))
    flame2.position.y = 0.7; fire.add(flame2)
    const fireLight = new THREE.PointLight(0xffa040, 22, 26, 2)
    fireLight.position.set(0, 1.4, 0); fire.add(fireLight)
    this.lampGlow.push(fireLight)
    fire.position.set(gx, gy, gz)
    this.scene.add(fire)
    this.fire = { group: fire, flame, flame2, light: fireLight }
    // палатка
    const tent = new THREE.Group()
    const cloth = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.2, 4), mat('concrete2'))
    cloth.rotation.y = Math.PI / 4; cloth.castShadow = true; tent.add(cloth)
    tent.position.set(gx - 5, gy + 1.05, gz - 1.4); tent.rotation.y = 0.4
    this.scene.add(tent)
    // ящики вокруг
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), mat(i % 2 ? 'rust' : 'metal'))
      const a = i * 1.6
      b.position.set(gx + 3 + Math.cos(a) * 2.2, gy + 0.45, gz + Math.sin(a) * 2.2 + 1)
      b.rotation.y = a; b.castShadow = true; this.scene.add(b)
    }
    // столб с фонарём — тёплая точка на среднем плане
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.2, 8), mat('metal'))
    pole.position.set(gx + 7, gy + 2.6, gz + 3); this.scene.add(pole)
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), new THREE.MeshBasicMaterial({ color: 0xffcf90 }))
    lamp.position.set(gx + 7, gy + 5.1, gz + 3); this.scene.add(lamp)
    const lampLight = new THREE.PointLight(0xffc070, 9, 20, 2)
    lampLight.position.set(gx + 7, gy + 4.9, gz + 3); this.scene.add(lampLight)
    this.lampGlow.push(lampLight)
  }

  fire?: { group: THREE.Group; flame: THREE.Mesh; flame2: THREE.Mesh; light: THREE.PointLight }

  private buildClouds() {
    const n = 320
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 900
      pos[i * 3] = VIEW.x + Math.cos(a) * r
      pos[i * 3 + 1] = 120 + Math.random() * 260
      pos[i * 3 + 2] = VIEW.z + Math.sin(a) * r
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const m = new THREE.PointsMaterial({ color: 0xd9b48c, size: 9, transparent: true, opacity: 0.16, depthWrite: false, fog: true })
    this.cloud = new THREE.Points(g, m); this.cloud.frustumCulled = false
    this.scene.add(this.cloud)
  }

  private buildBirds() {
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group()
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.34), new THREE.MeshBasicMaterial({ color: 0x221f1c }))
      const w2 = w.clone(); w2.position.x = -0.75; w.position.x = 0.75
      g.add(w, w2)
      g.position.set(VIEW.x - 60, heightAt(VIEW.x, VIEW.z) + 45 + i * 3, VIEW.z - 160)
      this.scene.add(g)
      this.birds.push({ g, ph: i * 0.9, r: 0.5 + i * 0.06 })
    }
  }

  // ───── люди у костра: два силуэта и зверь ─────
  private buildActors() {
    const people: [number, number, number, number][] = [
      // x, z, yaw, скорость обхода
      [12.8, 64.6, 2.9, 0],
      [10.4, 61.2, 0.5, 0],
    ]
    for (const [x, z, yaw] of people) {
      const model = humanoid({ color: '#4c4238', accent: '#6d5a44', skin: '#b08a6a' })
      model.group.position.set(x, heightAt(x, z), z)
      model.group.rotation.y = yaw
      model.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true })
      this.scene.add(model.group)
      if (model.gun) model.gun.visible = false
      this.actors.push({ g: model.group, legs: model.legs, arms: model.arms, ph: Math.random() * 6, speed: 0, path: [], i: 0 })
    }
    const dog = hound('#3a3428', '#8a6a3a', 0.85)
    const dx = 14.4, dz = 60.6
    dog.group.position.set(dx, heightAt(dx, dz), dz)
    this.scene.add(dog.group)
    this.actors.push({ g: dog.group, legs: dog.legs, arms: [], ph: 1, speed: 0, path: [], i: 0 })
  }

  /** Смена «плана»: при уходе в меню персонажа камера поднимается и отъезжает. */
  setView(v: number) { this.target = v }
  setReducedMotion(value: boolean) { this.reducedMotion = value }

  update(dt: number) {
    if (!this.ready) return
    if (!this.reducedMotion) this.time += dt
    const t = this.reducedMotion ? 1.5 : this.time
    // медленный дрейф камеры + параллакс от выбранного режима
    const drift = Math.sin(t * 0.07) * 0.55
    const lift = this.target === 0 ? 0 : this.target === 1 ? 1 : 0.5
    this.look.set(VIEW.x, heightAt(VIEW.x, VIEW.z) + 3.6, VIEW.z)
    const camX = VIEW.x - drift * 0.6 + lift * 12
    const camZ = VIEW.z + 1.2 + Math.sin(t * 0.05) * 0.8 - lift * 10
    const camY = heightAt(camX, camZ) + 3.6 + lift * 5 + Math.sin(t * 0.11) * 0.06
    this.cam.position.lerp(new THREE.Vector3(camX, camY, camZ), this.reducedMotion ? 1 : Math.min(1, dt * 0.9))
    const yaw = VIEW.yaw + Math.sin(t * 0.045) * 0.02 + lift * 0.12
    this.cam.rotation.set(-0.045 + Math.sin(t * 0.09) * 0.006, yaw, 0, 'YXZ')
    // атмосфера: закат, медленно переходящий в сумерки
    // 17:30 — солнце низко над горизонтом: тёплый закат, но ещё видно силуэты
    const hours = 17.5 + Math.sin(t / 220) * 0.35
    this.atmo.storm = 0.18 + Math.sin(t * 0.02) * 0.1
    this.atmo.update(this.cam.position, hours, 0, this.reducedMotion ? 0 : dt)
    // костёр: живое пламя и дрожащий свет
    if (this.fire) {
      const f = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 27.3) * 0.05
      this.fire.flame.scale.set(1 + Math.sin(t * 9) * 0.08, f, 1 + Math.cos(t * 7) * 0.08)
      this.fire.flame2.scale.set(1 + Math.cos(t * 13) * 0.1, 0.9 + Math.sin(t * 17) * 0.12, 1)
      this.fire.light.intensity = 20 + Math.sin(t * 13) * 4 + Math.sin(t * 31) * 2.5
      this.fire.flame.rotation.y = t * 0.7
    }
    for (const l of this.lampGlow) if (l !== this.fire?.light) l.intensity = 9 + Math.sin(t * 3) * 0.3
    // маяк на шпиле
    this.beaconT += dt
    if (this.beaconT > 2.6) this.beaconT = 0
    // люди: дыхание и лёгкое покачивание
    for (const a of this.actors) {
      if (a.legs.length) {
        const breathe = Math.sin(t * 1.4 + a.ph) * 0.03
        for (const l of a.legs) l.rotation.x = breathe
        for (const arm of a.arms) arm.rotation.x = -0.12 + Math.sin(t * 1.1 + a.ph) * 0.04
      }
    }
    // птицы: круги в небе
    for (const b of this.birds) {
      const p = t * 0.12 * b.r + b.ph
      b.g.position.x = VIEW.x - 60 + Math.cos(p) * 130
      b.g.position.z = VIEW.z - 120 + Math.sin(p) * 90
      b.g.position.y = heightAt(VIEW.x, VIEW.z) + 42 + Math.sin(t * 0.5 + b.ph) * 3
      b.g.rotation.y = -p + Math.PI / 2
      const flap = Math.sin(t * 7 + b.ph) * 0.5
      b.g.children[0].rotation.z = flap; b.g.children[1].rotation.z = -flap
    }
    if (this.cloud) this.cloud.rotation.y = t * 0.004
  }

  resize(w: number, h: number) {
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix()
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
      const mm = m.material as THREE.Material | THREE.Material[] | undefined
      if (Array.isArray(mm)) mm.forEach((x) => x.dispose()); else mm?.dispose()
    })
    this.scene.clear()
    this.ready = false
  }
}

/** Сливает набор геометрий в одну — меньше draw calls на опорах ЛЭП. */
function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry()
  const pos: number[] = [], nor: number[] = []
  for (const g of list) {
    const p = g.attributes.position as THREE.BufferAttribute
    const n = g.attributes.normal as THREE.BufferAttribute | undefined
    const idx = g.index
    const push = (i: number) => {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      if (n) nor.push(n.getX(i), n.getY(i), n.getZ(i))
    }
    if (idx) for (let i = 0; i < idx.count; i++) push(idx.getX(i))
    else for (let i = 0; i < p.count; i++) push(i)
    g.dispose()
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  if (nor.length) out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  else out.computeVertexNormals()
  return out
}

export const titleViewSeed = SEED
