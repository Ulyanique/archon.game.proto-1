// Генерация содержимого сайтов и рассыпной декор чанков (спецификации объектов)
import { upgradeHub, type HubShell } from './hub-upgrade'
import { hash2, mulberry } from './noise'
import { CHUNK, heightAt, siteAt, siteForCell, cellOf, SEED, radAt, type Site } from './terrain'
import { NPCS, ARCH, PROC_LOGS } from '../game/story'
import { smooth } from './noise'

export type Spec = { id: string; k: string; x: number; y: number; z: number; [key: string]: any }
type Rnd = () => number

type Gap = { c: number; w: number; bottom?: number; top?: number }

class B {
  specs: Spec[] = []
  hubShells: HubShell[] = []
  n = 0
  constructor(public s: Site, public r: Rnd) {}
  id(t = 's') { return `${this.s.id}:${t}${this.n++}` }
  add(sp: Omit<Spec, 'id'> & { id?: string }) { this.specs.push({ id: sp.id ?? this.id(), ...sp } as Spec); return this }
  box(lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, mat: string, o: any = {}) {
    return this.add({ k: 'box', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, sx, sy, sz, mat, ry: o.ry ?? 0, solid: o.solid !== false, tilt: o.tilt })
  }
  /** стена вдоль оси с проёмами; axis 'x': вдоль X при фикс. z */
  wall(axis: 'x' | 'z', fixed: number, from: number, to: number, h: number, t: number, mat: string, gaps: Gap[] = []) {
    const gs = [...gaps].sort((a, b) => a.c - b.c)
    let cur = from
    const seg = (a: number, b: number, y0: number, y1: number) => {
      if (b - a < 0.05 || y1 - y0 < 0.05) return
      const cx = (a + b) / 2, cy = (y0 + y1) / 2
      if (axis === 'x') this.box(cx, cy, fixed, b - a, y1 - y0, t, mat); else this.box(fixed, cy, cx, t, y1 - y0, b - a, mat)
    }
    for (const g of gs) {
      seg(cur, g.c - g.w / 2, 0, h)
      if ((g.bottom ?? 0) > 0) seg(g.c - g.w / 2, g.c + g.w / 2, 0, g.bottom!)
      if ((g.top ?? 2.8) < h) seg(g.c - g.w / 2, g.c + g.w / 2, g.top ?? 2.8, h)
      cur = g.c + g.w / 2
    }
    seg(cur, to, 0, h)
  }
  building(lx: number, lz: number, w: number, d: number, h: number, door: 'n' | 's' | 'e' | 'w' | null, mat = 'concrete', o: any = {}) {
    const start = this.specs.length
    const t = o.t ?? 0.5, dw = o.doorW ?? 2.6, dh = o.doorH ?? 2.8
    const gapFor = (side: string): Gap[] => { const g: Gap[] = door === side ? [{ c: side === 'n' || side === 's' ? lx : lz, w: dw, top: dh }] : []; for (const x of (o.gaps?.[side] ?? [])) g.push(x); return g }
    if (!o.skip?.n) this.wall('x', lz - d / 2, lx - w / 2, lx + w / 2, h, t, mat, gapFor('n'))
    if (!o.skip?.s) this.wall('x', lz + d / 2, lx - w / 2, lx + w / 2, h, t, mat, gapFor('s'))
    if (!o.skip?.w) this.wall('z', lx - w / 2, lz - d / 2, lz + d / 2, h, t, mat, gapFor('w'))
    if (!o.skip?.e) this.wall('z', lx + w / 2, lz - d / 2, lz + d / 2, h, t, mat, gapFor('e'))
    if (o.roof !== false) this.box(lx, h + 0.15, lz, w + 0.6, 0.3, d + 0.6, o.roofMat ?? 'concrete2')
    if (o.floor !== false) this.box(lx, 0.05, lz, w, 0.1, d, 'concrete2')
    if (this.s.type === 'hub') this.hubShells.push({ x: lx, z: lz, w, d, h, door, material: mat, options: o, specs: this.specs.slice(start) })
  }
  /** мебель: статичная геометрия, сливается в чанк. ry — поворот вокруг Y */
  furn(kind: string, lx: number, lz: number, ly = 0, ry = 0) {
    return this.add({ k: 'furn', kind, x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, ry })
  }
  crate(lx: number, lz: number, ly = 0.5, size = 1) { return this.add({ k: 'prop', type: 'crate', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, size }) }
  barrel(lx: number, lz: number, ly = 0.5, kind = 'rust') { return this.add({ k: 'prop', type: 'barrel', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, kind }) }
  lamp(lx: number, lz: number, kind: 'hub' | 'amber' | 'red' | 'green' | 'white' = 'amber', h = 4.4) {
    this.box(lx, h / 2, lz, 0.18, h, 0.18, 'dark')
    this.box(lx + 0.0, h + 0.1, lz, 0.9, 0.12, 0.4, 'dark')
    return this.add({ k: 'lamp', x: this.s.x + lx, y: this.s.y0 + h - 0.1, z: this.s.z + lz, kind })
  }
  ceilLamp(lx: number, lz: number, ly: number, kind: 'hub' | 'amber' | 'red' | 'green' | 'white' = 'amber') { return this.add({ k: 'lamp', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, kind, ceil: true }) }
  container(lx: number, lz: number, ly: number, ry: number, name: string, loot: [string, number][], o: any = {}) {
    return this.add({ k: 'container', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, ry, name, loot, ...o })
  }
  terminal(lx: number, lz: number, ry: number, term: string, ly = 0) { return this.add({ k: 'terminal', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, ry, term }) }
  door(lx: number, lz: number, w: number, h: number, ry: number, o: any = {}) { return this.add({ k: 'door', x: this.s.x + lx, y: this.s.y0, z: this.s.z + lz, w, h, ry, ...o }) }
  device(lx: number, lz: number, dev: string, ry = 0, o: any = {}) { return this.add({ k: 'device', dev, x: this.s.x + lx, y: this.s.y0 + (o.ly ?? 0), z: this.s.z + lz, ry, ...o }) }
  npc(npc: string, lx = 0, lz = 0) { const n = NPCS[npc]; return this.add({ id: 'npc:' + npc, k: 'npc', npc, x: n ? n.post[0] : this.s.x + lx, y: this.s.y0, z: n ? n.post[1] : this.s.z + lz }) }
  enemy(type: string, lx: number, lz: number, o: any = {}) { return this.add({ k: 'enemy', type, x: this.s.x + lx, y: this.s.y0, z: this.s.z + lz, ...o, patrol: o.patrol?.map((p: number[]) => [this.s.x + p[0], this.s.z + p[1]]) }) }
  pickup(item: string, n: number, lx: number, lz: number, ly = 0.3) { return this.add({ k: 'pickup', item, n, x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz }) }
  secret(lx: number, lz: number, ly: number, w: number, h: number, ry: number, o: any = {}) { return this.add({ k: 'secret', x: this.s.x + lx, y: this.s.y0 + ly, z: this.s.z + lz, w, h, ry, ...o }) }
  rock(lx: number, lz: number, r: number) { const x = this.s.x + lx, z = this.s.z + lz; return this.add({ k: 'rock', x, y: heightAt(x, z) + r * 0.25, z, r, sq: 0.6 + this.r() * 0.5, seed: this.r() }) }
  tent(lx: number, lz: number, ry: number) {
    this.box(lx, 1.0, lz, 3.2, 0.12, 3.6, 'cloth', { ry, solid: false })
    this.box(lx, 0.55, lz - 1.9, 3.0, 1.0, 0.1, 'cloth', { ry: 0, solid: true })
    this.box(lx - 1.5, 0.5, lz, 0.1, 1.0, 3.4, 'cloth'); this.box(lx + 1.5, 0.5, lz, 0.1, 1.0, 3.4, 'cloth')
  }
}

const hubOK = (id: string) => id

// ───────────────────────── ХАБ «Приёмная-9» ─────────────────────────
function buildHub(b: B) {
  // плац и памятник
  b.box(0, 0.04, 0, 56, 0.08, 56, 'plaza', { solid: false })
  b.box(0, 0.5, 0, 3.4, 1.0, 3.4, 'concrete'); b.box(0, 3, 0, 1.1, 4, 1.1, 'concrete'); b.box(0, 5.2, 0, 2.2, 0.15, 1.5, 'orange', { ry: 0.4 })
  b.box(0, 1.1, 1.75, 2.6, 0.5, 0.1, 'dark', { solid: false })
  // периметр: 28 секций, ворота (i=7) и «технологический проём» (i=16)
  const N = 28
  for (let i = 0; i < N; i++) {
    if (i === 7 || i === 16) continue
    const th = (i / N) * Math.PI * 2
    const len = ((2 * Math.PI * 50) / N) * 1.03
    b.box(50 * Math.cos(th), 1.4, 50 * Math.sin(th), len, 2.8, 0.7, i % 3 === 0 ? 'rust' : 'concrete2', { ry: Math.atan2(-Math.cos(th), -Math.sin(th)) })
  }
  b.box(-45.5, 0.4, -18.5, 4.2, 0.6, 0.6, 'concrete2', { ry: 0.5, tilt: undefined })
  // сухие кусты/трава по краям плаца: разрывают монотонную плоскость у стен
  { const r = b.r
    // Куртины сухой травы: несколько «пятен» по краям плаца, в каждом 3–7 кустов.
    for (let p = 0; p < 22; p++) {
      const th = 0.15 + r() * Math.PI * 1.7, rr = 20 + r() * 24
      const cx = Math.cos(th) * rr, cz = Math.sin(th) * rr
      if (Math.abs(cx) < 14 && cz > 26) continue
      const n = 3 + Math.floor(r() * 5)
      for (let i = 0; i < n; i++) {
        const x = cx + (r() - 0.5) * 5, z = cz + (r() - 0.5) * 5
        if (Math.abs(x) < 12 && Math.abs(z) < 12) continue
        b.add({ k: 'bush', x: b.s.x + x, y: b.s.y0, z: b.s.z + z, r: 0.16 + r() * 0.24, seed: r() })
      }
    } }
  b.box(0, 3.6, 50, 11.4, 0.5, 0.9, 'hazard', { solid: false })
  // рама ворот: без стоек и перекладины при поднятом полотне ворота висят в воздухе
  for (const sx of [-5.9, 5.9]) {
    b.box(sx, 2.1, 50, 0.55, 4.2, 1.1, 'metal')
    b.box(sx, 4.35, 50, 0.9, 0.25, 1.3, 'dark', { solid: false })
  }
  b.box(0, 4.5, 50, 12.6, 0.6, 1.0, 'metal', { solid: false })
  b.box(0, 4.15, 50, 11.2, 0.12, 0.7, 'dark', { solid: false })
  b.door(0, 50, 11, 3.2, 0, { mode: 'up', name: 'Ворота «Приёмной-9»', lockFlag: 'gate_open', gate: true, openFlag: 'gate_open' })
  // Администрация
  b.building(-18, -16, 14, 10, 4.2, 's', 'concrete', { doorW: 2.8 })
  b.terminal(-23.2, -20.4, 0, 'admin', 0)
  b.box(-12.5, 0.45, -19.5, 1.8, 0.9, 0.9, 'metal'); b.box(-12.5, 1.0, -19.5, 0.4, 0.3, 0.5, 'screen', { solid: false })
  b.box(-15.5, 0.4, -18.2, 3.0, 0.8, 1.2, 'metal')
  // кабинет: стол со стулом, картотека, полки, койка дежурного
  b.furn('desk', -21.4, -19.8, 0, 0)
  b.furn('chair', -21.4, -18.6, 0, Math.PI)
  b.furn('shelf', -12.4, -14.2, 0, -Math.PI / 2)
  b.furn('shelf', -12.4, -16.6, 0, -Math.PI / 2)
  b.furn('table', -22.6, -12.8, 0, 0)
  b.furn('chair', -22.6, -11.7, 0, Math.PI)
  b.furn('chair', -23.8, -13.6, 0, -0.4)
  b.furn('cratebox', -13.2, -20.6, 0, 0.3)
  b.furn('barrelfire', -17.5, -12.6, 0, 0)
  b.ceilLamp(-18, -16, 3.7, 'hub'); b.ceilLamp(-22, -16, 3.7, 'hub')
  // Генераторная
  b.building(22, -14, 10, 8, 4.2, 's', 'concrete', { doorW: 2.8, gaps: { n: [{ c: 22, w: 1.4, top: 2.6 }] } })
  b.device(24.4, -16.4, 'generator', 0)
  b.terminal(19.5, -17.4, 0, 'gen', 0)
  b.ceilLamp(22, -14, 3.7, 'hub')
  // мастерская: верстак у стены, шкафчики, стеллаж с деталями
  b.furn('desk', 19.2, -13.2, 0, Math.PI / 2)
  b.furn('lockerbank', 24.8, -11.6, 0, Math.PI)
  b.furn('shelf', 20.4, -18.6, 0, 0)
  b.furn('stove', 26.2, -18.4, 0, -Math.PI / 2)
  b.furn('cratebox', 21.2, -12.2, 0, 0.2)
  b.furn('cratebox', 21.9, -12.4, 0, -0.15)
  b.secret(22, -18, 0, 1.4, 2.6, 0, { id: 'secret_hub', name: 'Подозрительная панель', loot: 'secret_hub' })
  b.building(22, -21, 4.4, 5.6, 3, null, 'concrete2', { skip: { s: true }, floor: true })
  b.container(22.5, -22.6, 0, 0, 'Тайник Талии', [['doc_harper', 1], ['art_shunt', 1], ['m_stim', 2], ['w_plasma', 1], ['a_cell', 6]], { id: 'hub_secret_box', secret: true })
  b.ceilLamp(22, -21, 2.6, 'amber')
  // торговая лавка + навес
  b.box(-14, 0.6, 17.3, 6, 1.2, 1.1, 'metal')
  for (const dx of [-3, 3]) b.box(-14 + dx, 1.7, 14.4, 0.2, 3.4, 0.2, 'dark')
  b.box(-14, 3.45, 16, 7, 0.2, 5, 'green'); b.ceilLamp(-14, 15.8, 3.2, 'hub')
  b.crate(-18.5, 15.2); b.crate(-18.4, 16.4); b.barrel(-10.2, 14.6)
  // клиника
  b.building(18, 18, 9, 8, 3.8, 'n', 'concrete', { doorW: 2.4 })
  b.device(21.2, 20.8, 'medstation', 3.14); b.ceilLamp(18, 18, 3.3, 'hub')
  b.box(15.2, 0.5, 21.4, 0.9, 1.0, 1.8, 'metal'); b.box(17.2, 0.4, 21.6, 1.8, 0.8, 0.8, 'green')
  // палата: две койки, шкаф с медикаментами, стол
  b.furn('bed', 15.0, 17.4, 0, Math.PI / 2)
  b.furn('bed', 15.0, 20.4, 0, Math.PI / 2)
  b.furn('lockerbank', 18.2, 15.2, 0, 0)
  b.furn('table', 21.2, 17.0, 0, 0)
  b.furn('chair', 21.2, 18.2, 0, Math.PI)
  b.device(11, 17, 'vending', 1.57)
  // доска работ у ворот
  b.device(6, 0.9, 'jobs', 3.14)
  // казарма
  b.building(-34, 6, 8, 14, 3.6, 'e', 'concrete2', { doorW: 2.4 })
  for (let i = 0; i < 4; i++) {
    b.furn('bed', -36.6, 0.6 + i * 3.2, 0, Math.PI / 2)     // двухъярусные нары вдоль стены
    b.furn('bed', -36.6, 0.6 + i * 3.2, 1.05, Math.PI / 2)
  }
  b.furn('lockerbank', -30.6, 0.8, 0, Math.PI / 2)
  b.furn('lockerbank', -30.6, 3.0, 0, Math.PI / 2)
  b.furn('table', -33.4, 11.2, 0, 0)
  b.furn('chair', -33.4, 12.4, 0, Math.PI)
  b.furn('cratebox', -31.4, 11.4, 0, 0.25)
  b.ceilLamp(-34, 6, 3.2, 'amber')
  // часовня
  b.building(-30, -32, 8, 8, 4, 's', 'plasterB', { doorW: 2.2 })
  b.terminal(-33.3, -34.8, 0, 'church', 0)
  b.box(-30, 0.5, -35.4, 2.2, 1.0, 0.8, 'concrete'); b.box(-30, 1.7, -35.6, 0.15, 1.6, 0.15, 'metal', { solid: false }); b.box(-30, 2.0, -35.6, 0.9, 0.12, 0.12, 'metal', { solid: false })
  b.ceilLamp(-30, -32, 3.5, 'green'); b.ceilLamp(-33, -35, 2.6, 'green')
  for (let i = 0; i < 3; i++) {
    b.furn('chair', -32.6, -31.2 + i * 1.6, 0, Math.PI / 2)
    b.furn('chair', -27.6, -31.2 + i * 1.6, 0, -Math.PI / 2)
  }
  b.furn('barrelfire', -30, -28.6, 0, 0)   // свечи/огонь у входа
  // закусочная «Дно бочки»
  b.building(36, 4, 9, 8, 3.6, 'w', 'concrete2', { doorW: 2.4 })
  b.box(37.5, 0.55, 3.2, 1.0, 1.1, 5, 'rust'); b.crate(33, 7.8); b.barrel(39.8, 7.5)
  b.ceilLamp(36, 4, 3.2, 'amber')
  // смотровая башня с лифтом
  const TX = 32, TZ = 30
  for (const [sx, sz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) b.box(TX + sx, 4.4, TZ + sz, 0.6, 8.8, 0.6, 'metal')
  b.box(TX, 8.6, TZ - 2.5, 7.6, 0.3, 2.1, 'metal'); b.box(TX, 8.6, TZ + 2.5, 7.6, 0.3, 2.1, 'metal'); b.box(TX - 2.5, 8.6, TZ, 2.1, 0.3, 3.0, 'metal'); b.box(TX + 2.5, 8.6, TZ, 2.1, 0.3, 3.0, 'metal')
  b.box(TX, 9.3, TZ - 3.7, 7.8, 1.1, 0.12, 'dark'); b.box(TX, 9.3, TZ + 3.7, 7.8, 1.1, 0.12, 'dark'); b.box(TX - 3.7, 9.3, TZ, 0.12, 1.1, 7.4, 'dark'); b.box(TX + 3.7, 9.3, TZ, 0.12, 1.1, 7.4, 'dark')
  b.add({ k: 'lift', x: TX, y: b.s.y0, z: TZ, y1: 8.75, size: 2.7 })
  b.container(TX - 2.8, TZ - 2.8, 8.75, 0, 'Ящик наблюдателя', [['w_rifle', 1], ['a_762', 30], ['t_scanner', 1], ['g_frag', 2]], { id: 'tower_box' })
  // уличное освещение
  // светильники по периметру плаца, а не через центр: раньше столб стоял ровно на оси ворот
  for (const [x, z] of [[18, 22], [-18, 22], [18, -22], [-18, -22], [22, 0], [-22, 0], [12, 12], [-12, 12], [12, -12], [-12, -12], [28, 18], [-28, -10], [10, 44], [-10, 44], [24, 40], [-24, 40]]) b.lamp(x, z, 'hub')
  // хлам и атмосфера
  for (const [x, z] of [[8, -6], [9.2, -6.2], [-6, 26], [4, 30], [-20, 30], [40, -14], [41, -15.2], [-8, -26], [30, -28]]) b.crate(x, z, 0.5)
  for (const [x, z] of [[-3, -12], [10, 30], [-30, 20], [27, 25]]) b.barrel(x, z)
  b.box(-44, 0.9, 12, 0.6, 1.8, 6, 'rust'); b.box(14, 0.4, 4, 3.2, 0.8, 0.8, 'concrete')
  b.box(6, 0.45, 8, 2.0, 0.9, 0.8, 'concrete')
  for (const id of ['crowe', 'talia', 'oskar', 'mama', 'bollard', 'nul', 'max', 'op4', 'kira', 'ivonne', 'tim', 'ruth', 'dash']) b.npc(id)
  // курьерская посылка — для заметки: найдите дыру
  b.pickup('c_scrap', 3, -42, -16)
  b.pickup('f_ration', 1, 12, 40)
  b.enemy('hound', 0, 0, { disabled: true })
  b.specs.pop()
}

// ───────────────────────── ОБЪЕКТ К ─────────────────────────
function buildArchive(b: B) {
  const W = 30, D = 22, H = 6, T = 0.8
  b.box(0, 0.05, 0, W + 2, 0.1, D + 2, 'concrete2')
  b.wall('x', -D / 2, -W / 2, W / 2, H, T, 'concrete')
  b.wall('z', W / 2, -D / 2, D / 2, H, T, 'concrete')
  b.wall('z', -W / 2, -D / 2, D / 2, H, T, 'concrete', [{ c: -4, w: 1.6, bottom: 1.3, top: 3.8 }])
  b.wall('x', D / 2, -W / 2, W / 2, H, T, 'concrete', [{ c: 0, w: 3.6, top: 3.5 }])
  b.wall('x', 3, -W / 2, W / 2, H, 0.5, 'concrete2', [{ c: 0, w: 3.2, top: 3.2 }])
  b.box(0, H + 0.2, 0, W + 1.5, 0.4, D + 1.5, 'concrete2')
  b.door(0, D / 2, 3.6, 3.5, 0, { mode: 'up', name: 'Шлюз Объекта К', openFlag: 'archive_open', lock: { key: 'k_archive', pick: 70, hack: 'archive_door', power: 'archive_breaker' }, id: 'arch_gate' })
  b.box(0, 3.75, D / 2 + 0.3, 4.4, 0.4, 0.6, 'hazard', { solid: false })
  b.terminal(-3.8, D / 2 + 0.7, 0, 'archive_door', 0)
  b.device(3.8, D / 2 + 0.7, 'intercom', 0, { node: 'door' })
  b.device(W / 2 + 0.7, 3, 'breaker_ext', 1.57)
  // внутри
  for (let i = -3; i <= 3; i++) { b.box(i * 3.4, 0.35, -7, 1.5, 0.7, 1.5, 'dark'); b.box(i * 3.4, 2.1, -7, 1.2, 2.8, 1.2, 'bio'); b.box(i * 3.4, 3.65, -7, 1.5, 0.3, 1.5, 'dark', { solid: false }) }
  b.terminal(-4, -10.2, 0, 'archive_main', 0)
  b.device(5.5, -10.2, 'router', 0)
  b.device(-10, -10.3, 'breaker_main', 0)
  b.wall('x', -11, -3, 3, 0.01, 0.01, 'concrete')
  b.secret(0, -11, 0, 1.6, 2.7, 0, { id: 'secret_arch', name: 'Подозрительная панель', loot: 'secret_arch' })
  b.building(0, -14, 5.6, 5, 3.4, null, 'concrete2', { skip: { s: true }, roofMat: 'concrete2' })
  b.container(0, -15.4, 0, 0, 'Холодильная камера', [['art_mira', 1], ['doc_harper', 1], ['m_stim', 2]], { id: 'arch_secret_box', secret: true })
  b.container(10.5, -5, 0, 0, 'Технический шкаф', [['e_battery', 1], ['c_circuit', 4], ['t_hackkit', 1]], { id: 'arch_box1' })
  b.container(-12, 6, 0, 1.57, 'Склад персонала', [['f_ration', 3], ['d_water', 2], ['m_radaway', 1], ['a_cell', 4]], { id: 'arch_box2' })
  // комната персонала: стол, койка, шкафчики и обогрев — объект был «складом без людей»
  b.furn('desk', -9.6, 6.6, 0, Math.PI / 2)
  b.furn('chair', -8.4, 6.6, 0, -Math.PI / 2)
  b.furn('bed', 8.6, 8.4, 0, Math.PI / 2)
  b.furn('lockerbank', -12.4, 2.2, 0, Math.PI / 2)
  b.furn('shelf', -12.2, -1.6, 0, Math.PI / 2)
  b.furn('barrelfire', 6.2, 2.4, 0, 0)
  b.furn('cratebox', 11.4, 2.6, 0, 0.3)
  b.furn('stove', -6.4, -10.2, 0, 0)
  b.container(12.5, 7, 0, -1.57, 'Тайник маршрутизации', [['w_plasma', 1], ['a_cell', 10], ['ar_exo', 1], ['art_shunt', 1]], { id: 'arch_cache', needFlag: 'power_private', lockedMsg: 'Заперто. Система признаёт только владельца маршрута.' })
  for (const [x, z] of [[-10, -3], [10, -3], [-10, 8], [10, 8]]) b.ceilLamp(x, z, 5.5, 'red')
  b.ceilLamp(0, -9, 5.5, 'green'); b.ceilLamp(0, 7, 5.5, 'red')
  // кабель-каналы, декор
  b.box(0, 0.3, -9.5, 20, 0.2, 0.5, 'orange', { solid: false })
  // снаружи
  for (const [x, z] of [[-9, 15], [9, 15], [-20, -9], [20, 12]]) b.lamp(x, z, 'amber', 5)
  b.crate(-15.9, -4.0, 0.5); b.crate(-17.5, -1.2, 0.5); b.crate(-18.6, -6.5, 0.5); b.crate(-17.0, -7.2, 0.5)
  b.barrel(-14.2, -10.6); b.barrel(14, 14)
  b.pickup('f_noodle', 2, -17.2, -3.8)
  b.add({ k: 'turretpad', x: b.s.x - 7, y: b.s.y0, z: b.s.z + 15 }); b.add({ k: 'turretpad', x: b.s.x + 7, y: b.s.y0, z: b.s.z + 15 })
  b.enemy('turret', -7, 15, { guard: 'archive', pad: true }); b.enemy('turret', 7, 15, { guard: 'archive', pad: true })
  b.enemy('sentry', 0, 22, { guard: 'archive', patrol: [[-18, 20], [18, 20], [22, -14], [-22, -14]] })
  b.enemy('sentry', 10, -20, { guard: 'archive', patrol: [[22, -14], [-22, -14], [-20, 20], [20, 20]] })
  b.enemy('walker', -2, -2, { guard: 'archive', inside: true, patrol: [[-8, -4], [8, -4], [8, 6], [-8, 6]] })
  // антенна
  b.box(14, 9.5, 8, 0.5, 7, 0.5, 'metal'); b.box(14, 13.2, 8, 3, 0.15, 0.15, 'metal', { solid: false })
}

// ───────────────────────── Лагерь Крыс ─────────────────────────
function buildRaid(b: B) {
  b.lamp(0, 0, 'amber', 3.2)
  b.box(0, 0.12, 0, 2.6, 0.24, 2.6, 'rust', { solid: false })
  b.tent(-12, -8, 0); b.tent(11, -9, 0.4); b.tent(-13, 9, 1.2)
  b.box(0, 1.3, -18, 22, 2.6, 0.6, 'rust'); b.box(-18, 1.3, -2, 0.6, 2.6, 16, 'rust'); b.box(18, 1.3, 4, 0.6, 2.6, 22, 'rust', { ry: 0.0 })
  for (const [x, z] of [[-5, 6], [7, 6], [2, 14], [-9, -2], [14, -1]]) b.crate(x, z)
  for (const [x, z] of [[6, -2], [-3, -6], [10, 3]]) b.barrel(x, z)
  b.box(6, 0.4, -4, 2, 0.8, 1.2, 'metal'); b.terminal(6, -4.2, 0, 'raider', 0.8)
  b.container(-8, 4, 0, 0, 'Склад Крыс', [['a_9mm', 24], ['f_ration', 3], ['c_scrap', 6], ['m_stim', 1], ['w_smg', 1]], { id: 'raid_box1', lock: 40 })
  b.container(14, -6, 0, 1.2, 'Ящик с трофеями', [['e_relay', 1], ['c_circuit', 3], ['a_762', 12], ['ar_plates', 1]], { id: 'raid_box2' })
  b.npc('nails', 0, 3)
  b.enemy('raider', -6, -3, { raid: true, patrol: [[-6, -3], [8, -5], [6, 8]] })
  b.enemy('raider', 9, 5, { raid: true })
  b.enemy('raider', -10, 2, { raid: true, patrol: [[-10, 2], [-3, 10]] })
  b.enemy('raider_heavy', 3, -10, { raid: true })
  b.enemy('hound', 15, 10, { raid: true })
}

// ───────────────────────── Релейная станция ─────────────────────────
function buildRelay(b: B) {
  b.box(0, 13, 0, 0.9, 26, 0.9, 'metal'); b.box(0, 22, 0, 6, 0.2, 0.2, 'metal', { solid: false }); b.box(0, 18, 0, 4, 0.2, 0.2, 'metal', { solid: false })
  b.add({ k: 'lamp', x: b.s.x, y: b.s.y0 + 26.5, z: b.s.z, kind: 'red' })
  b.building(0, 12, 7, 6, 3.4, 'n', 'concrete', { doorW: 2.2 })
  b.terminal(2.4, 14.4, 3.14, 'relay', 0); b.ceilLamp(0, 12, 3.0, 'white')
  // пост радиста: аппаратный стол, стул, койка дежурного, шкафчики
  b.furn('desk', -1.8, 13.6, 0, 0.2)
  b.furn('chair', -1.8, 14.8, 0, Math.PI)
  b.furn('bed', 1.8, 10.4, 0, 0)
  b.furn('lockerbank', -2.6, 9.6, 0, 0)
  b.furn('shelf', 2.6, 9.8, 0, Math.PI)
  b.container(-2.4, 14.6, 0, 3.14, 'Шкаф радиста', [['c_circuit', 3], ['e_battery', 1], ['m_antibio', 1], ['doc_recipe_ammo', 1]], { id: 'relay_box1' })
  // фургон
  b.box(14, 1.2, 14, 4.8, 2.2, 2.2, 'rust', { ry: 0.3 }); b.box(16.3, 0.5, 14.6, 0.7, 1, 0.7, 'rubber', { solid: false })
  b.add({ k: 'pickup', item: 'q_package', n: 1, x: b.s.x + 11, y: b.s.y0 + 0.3, z: b.s.z + 11.4, id: 'pkg_max', questItem: 'side_package' })
  b.crate(8, 10); b.barrel(-8, 6); b.crate(-9, -8, 0.5)
  b.secret(-6, -6, 0.03, 1.5, 1.5, 0, { id: 'floorplate', name: 'Странная плита в земле', loot: 'relay_cache', floor: true })
  b.container(-6, -6, -0.6, 0, 'Тайник под плитой', [['art_shunt', 1], ['w_sniper', 1], ['a_50', 10], ['m_radaway', 2]], { id: 'relay_secret_box', secret: true, hidden: true })
  b.lamp(-12, 14, 'amber', 4); b.lamp(12, 0, 'amber', 4)
  b.enemy('sentry', 0, 0, { guard: 'relay', patrol: [[-18, 8], [18, 8], [18, -10], [-18, -10]] })
  b.enemy('sentry', 8, -8, { guard: 'relay', patrol: [[18, -10], [-18, -10], [-18, 12], [18, 12]] })
}

// ───────────────────────── Процедурные сайты ─────────────────────────
function buildProc(b: B) {
  const r = b.r, t = b.s.type
  // Отдельный генератор для мебели: основной поток r() трогать нельзя —
  // от него зависит вся застройка сайта (и тесты состава мира).
  const fr = mulberry(hash2(b.s.x, b.s.z) + 977)
  const furn = (kind: string, lx: number, lz: number, ry = 0) => b.furn(kind, lx, lz, 0, ry)
  /** «обжитой» интерьер: койка, стол со стулом, шкафчики, очаг */
  const furnishRoom = (w: number, d: number, o: { fire?: boolean; beds?: number } = {}) => {
    const beds = o.beds ?? 1
    for (let i = 0; i < beds; i++) furn('bed', -w / 2 + 0.9, -d / 2 + 1.6 + i * 2.4, Math.PI / 2)
    furn('table', w / 2 - 2.2, d / 2 - 1.6, fr() * 0.6)
    furn('chair', w / 2 - 2.2, d / 2 - 2.9, Math.PI + (fr() - 0.5) * 0.5)
    furn('lockerbank', 0.4 + (fr() - 0.5) * 1.2, -d / 2 + 0.5, 0)
    if (fr() > 0.4) furn('shelf', -w / 2 + 0.5, d / 2 - 2.0, Math.PI / 2)
    if (o.fire) furn('barrelfire', -1.4, 0.4)
    if (fr() > 0.55) furn('cratebox', w / 2 - 1.2, -d / 2 + 1.0, fr() * 0.8)
  }
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const loot = (): [string, number][] => {
    const pool: [string, number, number][] = [['a_9mm', 6, 20], ['a_762', 4, 10], ['a_12g', 3, 8], ['f_ration', 1, 2], ['d_water', 1, 2], ['m_bandage', 1, 3], ['m_stim', 1, 1], ['c_scrap', 2, 6], ['c_circuit', 1, 3], ['c_chem', 1, 3], ['c_powder', 1, 4], ['e_battery', 1, 1], ['t_lockpick', 1, 1], ['m_antibio', 1, 1], ['g_frag', 1, 2], ['a_cell', 2, 6], ['e_relay', 1, 1], ['w_pistol', 1, 1], ['w_crowbar', 1, 1], ['f_jerky', 1, 3], ['c_resin', 1, 2], ['m_antidote', 1, 1]]
    const out: [string, number][] = []
    for (let i = 0; i < 2 + Math.floor(r() * 3); i++) { const p = pick(pool); out.push([p[0], p[1] + Math.floor(r() * (p[2] - p[1] + 1))]) }
    return out
  }
  const termId = () => 'proc:' + Math.floor(r() * PROC_LOGS.length) + ':' + Math.floor(r() * PROC_LOGS.length)
  const danger = smooth(100, 1800, Math.hypot(b.s.x, b.s.z))
  if (t === 'ruin') {
    for (let i = 0; i < 4; i++) { const w = 5 + r() * 9, a = r() * 6.28, d = 6 + r() * 14; b.box(Math.cos(a) * d, 1.6, Math.sin(a) * d, w, 3.2 - r() * 1.2, 0.6, pick(['concrete', 'concrete2', 'rust']), { ry: a + r() }) }
    const rw = 10 + r() * 4
    b.building(0, 0, rw, 8, 3.6, pick(['n', 's', 'e', 'w']), 'concrete2', { roof: r() > 0.5, gaps: { e: [{ c: 0, w: 1.5, top: 2.2 }] } })
    // в руинах кто-то жил: обломки мебели, койка, очаг
    furnishRoom(rw, 8, { fire: fr() > 0.5 })
    b.container(1, 0, 0, 0, 'Ящик', loot(), { id: b.id('c') }); b.container(-3, 2, 0, 1.5, 'Шкаф', loot(), { id: b.id('c') })
    b.terminal(3.5, -3, 0, termId(), 0); b.lamp(8, 8, 'amber', 3.6)
    for (let i = 0; i < 5; i++) pick([b.crate.bind(b), (x: number, z: number) => b.barrel(x, z)])((r() - 0.5) * 24, (r() - 0.5) * 24)
    if (r() < 0.35 + danger * 0.4) b.enemy(pick(['hound', 'raider']), 8, -8)
    if (r() < 0.2 + danger * 0.3) b.enemy('hound', -9, 6)
  } else if (t === 'camp') {
    b.lamp(0, 0, 'amber', 3); b.tent(-7, -5, 0); b.tent(8, -3, 0.5)
    b.container(4, 5, 0, 0, 'Мешок добычи', loot(), { id: b.id('c') }); for (let i = 0; i < 6; i++) b.crate((r() - 0.5) * 20, (r() - 0.5) * 20)
    b.enemy('raider', -5, 4, { raid: true, alert: true }); b.enemy('raider', 6, -8, { raid: true, alert: true, patrol: [[6, -8], [-6, -8], [0, 6]] })
    if (danger > 0.25 || r() < 0.4) b.enemy('raider_heavy', 0, -12, { raid: true, alert: true })
    // логово роевиков рядом с лагерем — быстрый зверь, требует дистанции
    if (r() < 0.3 + danger * 0.4) { b.enemy('swarm', 10, 8, {}); b.enemy('swarm', 12, 6, {}) }
  } else if (t === 'bunker') {
    b.building(0, 0, 12, 10, 3.6, 's', 'concrete', { doorW: 2.4 })
    b.door(0, 5, 2.4, 2.8, 0, { mode: 'slide', name: 'Люк бункера', lock: { pick: 35 + Math.floor(r() * 35), hack: 'bunker' + b.s.id }, id: b.id('d') })
    b.terminal(2.5, -4.2, 0, termId(), 0)
    b.container(-3, -3.5, 0, 0, 'Сейф', [...loot(), ...loot()], { id: b.id('c'), lock: 30 + Math.floor(r() * 30) })
    b.container(3.5, 2, 0, 1.5, 'Ящик припасов', loot(), { id: b.id('c') })
    b.ceilLamp(0, 0, 3.1, 'red')
    // бункер обустроен: нары, стол с картой, шкафчик с фильтрами
    furn('bed', -3.6, 2.6, Math.PI / 2)
    furn('desk', 3.4, -1.2, -Math.PI / 2)
    furn('chair', 2.2, -1.2, Math.PI / 2)
    furn('lockerbank', 0.6, 3.6, Math.PI)
    furn('stove', -4.4, -3.4, 0)
    if (r() < 0.45) { b.secret(-6, 0, 0, 1.2, 2.4, 1.57, { id: b.id('x'), name: 'Подозрительная панель', loot: 'x' }); b.container(-9, 0, 0, 1.57, 'Потайной ящик', [['w_rifle', 1], ['a_762', 20], ['m_stim', 2]], { id: b.id('c'), secret: true }); b.wall('z', -6, -5, 5, 3.6, 0.5, 'concrete', []) }
    b.enemy('turret', 6, 10, { guard: 'free', pad: true }); if (r() < 0.6) b.enemy('sentry', 0, 12, { guard: 'free', patrol: [[-10, 12], [10, 12], [10, -10]] })
    b.lamp(-7, 9, 'amber', 3.6)
  } else if (t === 'outpost') {
    b.box(0, 7, 0, 1.2, 14, 1.2, 'metal'); b.add({ k: 'lamp', x: b.s.x, y: b.s.y0 + 14.3, z: b.s.z, kind: 'red' })
    b.box(0, 0.2, 0, 7, 0.4, 7, 'dark')
    b.container(5, 4, 0, 0, 'Ящик обслуживания', [['c_circuit', 3], ['c_scrap', 6], ['a_cell', 4], ['e_battery', 1]], { id: b.id('c') })
    for (let i = 0; i < 4; i++) b.box(Math.cos(i * 1.57 + 0.7) * 12, 0.8, Math.sin(i * 1.57 + 0.7) * 12, 3.5, 1.6, 0.7, 'concrete2', { ry: i * 1.57 + 0.7 })
    b.enemy('sentry', 8, 0, { guard: 'free', patrol: [[8, 0], [0, 10], [-10, 0], [0, -10]] }); b.enemy('sentry', -8, 2, { guard: 'free', patrol: [[-8, 2], [-2, -9], [9, -2]] })
    if (r() < 0.3 + danger * 0.5) b.enemy('walker', 0, 8, { guard: 'free' })
    // снайпер на вышке: держит дальний подход, заставляет пользоваться укрытиями
    if (r() < 0.25 + danger * 0.45) b.enemy('sniper_cult', 0, 1.2, { guard: 'free', pad: true })
  } else if (t === 'lab') {
    b.building(0, 0, 14, 10, 3.8, 'e', 'concrete', { doorW: 2.4, roof: true })
    for (let i = -2; i <= 2; i++) b.box(i * 2.4, 1.5, -3, 1.2, 2.8, 1.2, 'bio')
    b.container(5, 3, 0, 0, 'Лабораторный шкаф', [['c_chem', 4], ['m_antibio', 1], ['m_radaway', 1], ['m_stim', 1]], { id: b.id('c') })
    b.terminal(-5.4, 2, 1.57, termId(), 0); b.ceilLamp(0, 0, 3.3, 'white'); b.lamp(10, 8, 'green', 3.4)
    // лаборатория: рабочие столы, стеллажи с образцами, койка для осмотра
    furn('desk', 3.2, 2.6, 0)
    furn('desk', 3.2, 0.2, 0)
    furn('shelf', -5.6, -2.4, Math.PI / 2)
    furn('bed', 5.4, -3.0, 0)
    furn('chair', 1.6, 2.6, Math.PI / 2)
    b.enemy('hound', 4, 8, {}); b.enemy('hound', -5, 8, {}); if (danger > 0.3) b.enemy('hound', 0, 12, {})
    // «Эхо» — мутант-стрелок с залпом; на дальних лабораториях становится хозяином площадки
    if (danger > 0.35 || r() < 0.3) b.enemy('echo', -8, -8, {})
  } else if (t === 'hamlet') {
    b.building(-10, -4, 8, 7, 3.4, 's', 'concrete2'); b.building(10, 2, 7, 7, 3.4, 'w', 'rust')
    b.box(0, 0.5, 8, 4, 1, 1, 'metal'); b.lamp(0, 0, 'amber', 4); b.lamp(14, -6, 'amber', 4)
    b.container(-10, -6, 0, 0, 'Шкаф', loot(), { id: b.id('c') }); b.terminal(12.5, 5, 3.14, termId(), 0)
    // быт хутора: стол под навесом, койки в домах, костёр, ящики
    furn('table', 0, 8, 0)
    furn('chair', 0, 9.4, Math.PI)
    furn('chair', 1.2, 7.6, Math.PI * 0.5)
    furn('barrelfire', 0, 5.0)
    furn('bed', -12.2, -4.0, Math.PI / 2)
    furn('bed', 8.6, 2.0, -Math.PI / 2)
    furn('lockerbank', 12.0, 0.4, -Math.PI / 2)
    furn('shelf', -8.4, -1.0, Math.PI / 2)
    b.add({ k: 'npc', id: 'hn:' + b.s.id + ':a', npc: 'ruth', generic: true, name: pick(['Жилец', 'Сторож', 'Огородник', 'Механик']), x: b.s.x - 2, y: b.s.y0, z: b.s.z + 3 })
    b.add({ k: 'npc', id: 'hn:' + b.s.id + ':b', npc: 'dash', generic: true, name: pick(['Лудильщик', 'Староста', 'Скупщик']), x: b.s.x + 6, y: b.s.y0, z: b.s.z - 3 })
    for (let i = 0; i < 4; i++) b.crate((r() - 0.5) * 24, (r() - 0.5) * 24)
  }
  b.rock((r() - 0.5) * 40, (r() - 0.5) * 40, 1.5 + r() * 2)
  // Отдельные постоянные ID: свет не сдвигает ни r(), ни ID старых объектов.
  if (t === 'hamlet') for (const [suffix, x, z] of [['west', -10, -4], ['east', 10, 2]] as const) {
    b.add({ id: `${b.s.id}:light-${suffix}`, k: 'lamp', x: b.s.x + x, y: b.s.y0 + 2.95, z: b.s.z + z, kind: 'amber', ceil: true })
  }
}

const siteSpecCache = new Map<string, Map<string, Spec[]>>()
export function siteSpecsFor(site: Site): Map<string, Spec[]> {
  let m = siteSpecCache.get(site.id)
  if (m) return m
  const b = new B(site, mulberry(Math.floor(hash2(site.ci, site.cj, SEED + 7) * 1e9)))
  switch (site.type) {
    case 'hub': buildHub(b); b.specs = upgradeHub(b.specs, b.hubShells); break
    case 'archive': buildArchive(b); break
    case 'raidcamp': buildRaid(b); break
    case 'relay': buildRelay(b); break
    default: buildProc(b)
  }
  // «Хранитель» — мини-босс: только на самых дальних сайтах (800 м+), один на сайт
  const keeperDist = Math.hypot(site.x, site.z)
  // редкость мини-босса: 3% сайтов за 900 м, до 7% на дальних рубежах (>2,7 км)
  const keeperRoll = Math.floor(hash2(site.ci, site.cj, SEED + 31) * 1e9) % 100
  if (site.type !== 'hub' && keeperDist > 900 && keeperRoll < 3 + Math.min(4, Math.floor((keeperDist - 900) / 450))) {
    b.enemy('keeper', 6, -6, { guard: 'free' })
  }
  m = new Map()
  for (const sp of b.specs) {
    const k = Math.floor(sp.x / CHUNK) + ',' + Math.floor(sp.z / CHUNK)
    let a = m.get(k); if (!a) { a = []; m.set(k, a) }
    a.push(sp)
  }
  siteSpecCache.set(site.id, m)
  return m
}

// ───── ЛЭП от хаба до Объекта К ─────
const POLES: Spec[] = []
{
  const x0 = 62, z0 = 6, x1 = ARCH.x - 40, z1 = ARCH.z + 4
  const n = 9
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n
    POLES.push({ id: 'pole' + i, k: 'pole', x, y: heightAt(x, z), z })
  }
}
const poleBuckets = new Map<string, Spec[]>()
for (const p of POLES) { const k = Math.floor(p.x / CHUNK) + ',' + Math.floor(p.z / CHUNK); (poleBuckets.get(k) ?? poleBuckets.set(k, []).get(k)!).push(p) }
const POLE_NEXT = POLES

export function chunkSpecs(cx: number, cz: number): Spec[] {
  const out: Spec[] = []
  const x0 = cx * CHUNK, z0 = cz * CHUNK
  const mx = x0 + CHUNK / 2, mz = z0 + CHUNK / 2
  const site = siteForCell(cellOf(mx), cellOf(mz))
  const sm = site ? siteSpecsFor(site).get(cx + ',' + cz) : undefined
  if (sm) out.push(...sm)
  const pl = poleBuckets.get(cx + ',' + cz)
  if (pl) for (const p of pl) {
    const i = POLES.indexOf(p); out.push(p)
    const nx = POLE_NEXT[i + 1]
    if (nx) { const dx = nx.x - p.x, dz = nx.z - p.z, dy = nx.y - p.y; const len = Math.hypot(dx, dy, dz); out.push({ id: 'wire' + i, k: 'wire', x: (p.x + nx.x) / 2, y: (p.y + nx.y) / 2 + 8.6, z: (p.z + nx.z) / 2, len, dx, dy, dz }) }
  }
  // рассыпной декор (не внутри сайтов)
  const r = mulberry(Math.floor(hash2(cx, cz, SEED + 11) * 1e9))
  const dist = Math.hypot(mx, mz)
  const danger = smooth(150, 1800, dist)
  const nearSite = (x: number, z: number, pad: number) => { const s = siteAt(x, z); return !!s && Math.hypot(x - s.x, z - s.z) < s.r + pad }
  const nRocks = 3 + Math.floor(r() * 6)
  for (let i = 0; i < nRocks; i++) {
    const x = x0 + r() * CHUNK, z = z0 + r() * CHUNK
    if (nearSite(x, z, 10) || Math.hypot(x - 0, z - 0) < 70) { r(); r(); continue }
    const rr = 0.8 + r() * r() * 3.5
    out.push({ id: `r${cx}_${cz}_${i}`, k: 'rock', x, y: heightAt(x, z) + rr * 0.2, z, r: rr, sq: 0.55 + r() * 0.6, seed: r() })
  }
  if (r() < 0.35) {
    const x = x0 + 8 + r() * (CHUNK - 16), z = z0 + 8 + r() * (CHUNK - 16)
    if (!nearSite(x, z, 14)) {
      const y = heightAt(x, z)
      const n = 2 + Math.floor(r() * 4)
      const rad = radAt(x, z) > 0.5
      for (let i = 0; i < n; i++) out.push({ id: `p${cx}_${cz}_${i}`, k: 'prop', type: r() < 0.5 ? 'crate' : 'barrel', kind: rad ? 'rad' : 'rust', x: x + (r() - 0.5) * 3, y: y + 0.6 + i * 0.1, z: z + (r() - 0.5) * 3, size: 0.8 + r() * 0.4 })
      if (r() < 0.55) out.push({ id: `c${cx}_${cz}`, k: 'container', x: x + 3, y, z: z + 1, ry: r() * 6, name: 'Брошенный ящик', loot: [[['f_ration', 'c_scrap', 'a_9mm', 'm_bandage', 'c_circuit', 'd_water'][Math.floor(r() * 6)], 1 + Math.floor(r() * 3)], [['c_chem', 'a_762', 'a_12g', 'c_powder'][Math.floor(r() * 4)], 2 + Math.floor(r() * 4)]] })
      if (r() < 0.25) out.push({ id: `pk${cx}_${cz}`, k: 'pickup', item: ['m_stim', 'e_battery', 'g_frag', 'a_cell', 't_lockpick'][Math.floor(r() * 5)], n: 1, x: x - 2, y: y + 0.3, z: z - 2 })
    }
  }
  if (r() < 0.15 + danger * 0.18 && dist > 200) {
    const x = x0 + 10 + r() * (CHUNK - 20), z = z0 + 10 + r() * (CHUNK - 20)
    if (!nearSite(x, z, 25)) {
      const roll = r()
      const type = roll < 0.4 ? 'hound' : roll < 0.7 ? 'raider' : roll < 0.9 ? 'sentry' : danger > 0.4 ? 'walker' : 'hound'
      out.push({ id: `e${cx}_${cz}`, k: 'enemy', type, x, y: heightAt(x, z), z, wander: true })
      if (type === 'hound' && r() < 0.5) out.push({ id: `e${cx}_${cz}b`, k: 'enemy', type, x: x + 3, y: heightAt(x + 3, z), z, wander: true })
    }
  }
  if (r() < 0.07) { // обломок стены / столб
    const x = x0 + r() * CHUNK, z = z0 + r() * CHUNK
    if (!nearSite(x, z, 14)) out.push({ id: `w${cx}_${cz}`, k: 'box', x, y: heightAt(x, z) + 1.4, z, sx: 6 + r() * 6, sy: 2.8, sz: 0.6, mat: 'concrete2', ry: r() * 6, solid: true })
  }
  return out
}
export { hubOK }
