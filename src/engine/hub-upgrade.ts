// Авторская логика участка использует те же сборки, что могут использовать proc-сайты.
// Новые ID имеют свой namespace; старые динамические объекты не перенумеровываются.
import { hubSquare } from './hub-square'
import { clinicWeathering } from './clinic-weathering'
import type { Spec } from './sites'
import type { KitKind } from './kit-contract'
import { kitColliders } from './kit-contract'
import { HUB_BUILDINGS, rotateXZ, hubRelief } from './hub-layout'
import { mulberry } from './noise'
import { HUB_PATHS, allowsHubGrass } from './hub-ground-layout'

export interface HubShell { x: number; z: number; w: number; d: number; h: number; door: string | null; material: string; options: any; specs: Spec[] }
export function upgradeHub(source: Spec[], sourceShells: HubShell[]): Spec[] {
  // Позиции меняются только в своей копии: повторный проход не накапливает повороты.
  const copies = new Map(source.map((s) => [s, { ...s }]))
  const original = source.map((s) => copies.get(s)!)
  const shells = sourceShells.map((s) => ({ ...s, specs: s.specs.map((p) => copies.get(p)!) }))
  const out = [...original], r = mulberry(90017)
  let serial = 0
  const add = (s: Omit<Spec, 'id'> & { id?: string }) => { const sp = { id: s.id ?? `hub:detail:${serial++}`, ...s } as Spec; out.push(sp); return sp }
  const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, material: string, extra: Record<string, unknown> = {}) => add({ k: 'box', x, y, z, sx, sy, sz, mat: material, solid: true, ...extra })
  const kit = (kind: KitKind, x: number, y: number, z: number, ry = 0, variant = 0) => {
    const root = add({ k: 'kit', kind, x, y, z, ry, variant })
    for (const [i, c] of kitColliders(kind).entries()) {
      const [cx, cz] = rotateXZ(x + c.x, z + c.z, x, z, ry)
      box(cx, y + c.y, cz, c.sx, c.sy, c.sz, c.material, { hidden: true, ry, id: `${root.id}:collision:${i}` })
    }
    return root
  }
  // Убираем старые клинические заглушки до разворота здания: это не новые шкафы.
  for (const s of out) if (s.k === 'box' && ((s.x === 15.2 && s.z === 21.4 && s.sx === .9) || (s.x === 17.2 && s.z === 21.6 && s.sx === 1.8))) { s.hidden = true; s.solid = false }
  // Шкаф не должен стоять поперёк входа. Сохраняем его ID, переносим к глухой стене.
  for (const s of out) if (s.k === 'furn' && s.kind === 'lockerbank' && s.x === 18.2 && s.z === 15.2) Object.assign(s, { k: 'kit', kind: 'medicalCabinet', x: 15, z: 14.8 })
  // Мастерская: сохраняем ID мебели, но освобождаем центральный маршрут к панели.
  for(const s of out){
    if(s.k==='furn' && s.kind==='desk' && s.x===19.2 && s.z===-13.2) Object.assign(s,{k:'kit',kind:'workbench',x:17.9,z:-11.85})
    else if(s.k==='furn' && s.kind==='cratebox' && (s.x===21.2 || s.x===21.9) && s.z< -12 && s.z> -13) Object.assign(s,{k:'kit',kind:'partsBin',x:s.x===21.2?18.2:18.9,z:-15.2,ry:0})
  }
  // Небольшой остров мощения вместо бетонного ковра 56×56 м.
  const plaza = out.find((s) => s.k === 'box' && s.mat === 'plaza')!
  Object.assign(plaza, { sx: 15, sz: 16, y: .005, sy: .01, mat: 'ground', solid: false })
  // У старых блоков остаются ID, но нет ни меша, ни невидимой коллизии.
  for (const s of out) if (s.k === 'box' && ((s.x === 14 && s.z === 4 && s.sx === 3.2) || (s.x === 6 && s.z === 8 && s.sx === 2))) { s.hidden = true; s.solid = false }
  out.push(...hubSquare())
  const path = (ax: number, az: number, bx: number, bz: number, width: number) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 2.5)
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n
      const slab=box(ax + (bx - ax) * t, .002 + (i % 3) * .003, az + (bz - az) * t, width, .055, len / n - .055, 'castConcrete', { ry: Math.atan2(bx - ax, bz - az), seed: i+Math.round(ax*99+az*137) })
      slab.k='paving'
    }
  }
  for(const [ax,az,bx,bz,w] of HUB_PATHS)path(ax,az,bx,bz,w)
  // Тара на поддонах в разгрузочном кармане, а не одиночные ящики у оси ворот.
  for(const s of out){
    if(s.k==='prop' && s.type==='crate' && s.x===-6 && s.z===26)Object.assign(s,{x:-7.4,z:29.6,y:.64})
    else if(s.k==='prop' && s.type==='crate' && s.x===4 && s.z===30)Object.assign(s,{x:-8.9,z:29.6,y:.64})
    else if(s.k==='prop' && s.type==='barrel' && s.x===10 && s.z===30)Object.assign(s,{x:-7.2,z:31.5})
  }
  kit('pallet',-7.4,0,29.6);kit('pallet',-8.9,0,29.6)
  for(const z of [28,32,36,40,44])for(const side of [-1,1])kit('roadsideRubble',side*2.55,0,z,0,(Math.floor(z/4)+(side>0?1:0))%4)
  // Домам нужны настоящие проёмы, не нарисованные окна на сплошной стене.
  for (const shell of shells) {
    const b = HUB_BUILDINGS.find((b) => b.x === shell.x && b.z === shell.z)
    if (!b) continue // тайная пристройка сохраняет исходную механику
    const remove = new Set(shell.specs.filter((s) => s.k === 'box' && s.sy > .5).map((s) => s.id))
    for (let i = out.length - 1; i >= 0; i--) if (remove.has(out[i].id)) out.splice(i, 1)
    const freshStart = out.length
    const clinic = b.name === 'clinic', wallMat = clinic ? 'limePlaster' : shell.material
    for (const s of shell.specs) if (clinic && s.k === 'box' && s.sy === .1) { s.mat = 'castConcrete'; s.tile = 1.5 }
    for (const side of ['n', 's', 'e', 'w']) {
      const alongX = side === 'n' || side === 's', length = alongX ? b.w : b.d
      const center = alongX ? b.x : b.z, fixed = alongX ? b.z + (side === 's' ? 1 : -1) * b.d / 2 : b.x + (side === 'e' ? 1 : -1) * b.w / 2
      const gaps: { c: number; w: number; bottom: number; top: number }[] = []
      if (shell.door === side) gaps.push({ c: center, w: shell.options.doorW ?? 2.6, bottom: 0, top: 2.8 })
      for (const g of shell.options.gaps?.[side] ?? []) gaps.push({ bottom: 0, ...g })
      if (shell.door !== side && !gaps.length) {
        for (const offset of length >= 9 ? [-length * .26, length * .26] : [0]) {
          gaps.push({ c: center + offset, w: 1.5, bottom: 1.05, top: 2.35 })
          kit('window', alongX ? center + offset : fixed, 1.7, alongX ? fixed : center + offset, alongX ? (side === 's' ? 0 : Math.PI) : (side === 'e' ? Math.PI / 2 : -Math.PI / 2))
          // Подоконный радиатор — не загораживает проход в центре комнаты.
          if (b.name === 'clinic' || b.name === 'admin') kit('radiator', alongX ? center + offset : fixed + (side === 'e' ? -.4 : .4), 0, alongX ? fixed + (side === 's' ? -.4 : .4) : center + offset, alongX ? 0 : Math.PI / 2)
        }
      }
      const seg = (a: number, c: number, low: number, high: number) => {
        if (c - a < .01 || high <= low) return
        box(alongX ? (a + c) / 2 : fixed, (low + high) / 2, alongX ? fixed : (a + c) / 2, alongX ? c - a : .42, high - low, alongX ? .42 : c - a, wallMat, clinic ? { tile: 1 } : {})
      }
      let cursor = center - length / 2
      for (const gap of gaps.sort((a, b) => a.c - b.c)) { seg(cursor, gap.c - gap.w / 2, 0, b.h); seg(gap.c - gap.w / 2, gap.c + gap.w / 2, 0, gap.bottom); seg(gap.c - gap.w / 2, gap.c + gap.w / 2, gap.top, b.h); cursor = gap.c + gap.w / 2 }
      seg(cursor, center + length / 2, 0, b.h)
      // Цоколь/пояс над окнами связывают стену, но не перекрывают дверь.
      if (shell.door !== side && !shell.options.gaps?.[side]) box(alongX ? b.x : fixed, .22, alongX ? fixed : b.z, alongX ? length : .49, .42, alongX ? .49 : length, clinic ? 'castConcrete' : 'concrete2', clinic ? { tile: 1 } : {})
      box(alongX ? b.x : fixed, b.h - .22, alongX ? fixed : b.z, alongX ? length + .2 : .53, .18, alongX ? .53 : length + .2, clinic ? 'clinicTrim' : 'plasterB', { solid: false })
    }
    // Форма крыши зависит от назначения: администрация — парапет, остальные — скаты.
    if (b.name !== 'admin') {
      const rise = b.name === 'chapel' ? 2.1 : b.name === 'barracks' ? 1.3 : .8
      for (const sign of [-1, 1]) box(b.x + sign * b.w / 4, b.h + .3 + rise / 2, b.z, Math.hypot(b.w / 2 + .5, rise), .14, b.d + 1.1, clinic ? 'clinicTrim' : 'rust', { rz: -sign * Math.atan2(rise, b.w / 2 + .5) })
      box(b.x, b.h + rise + .32, b.z, .25, .15, b.d + 1.3, 'metal', { solid: false })
      for (const side of [-1, 1]) add({ k: 'gable', x: b.x, y: b.h + .3, z: b.z + side * b.d / 2, w: b.w, h: rise, mat: wallMat })
    } else for (const sign of [-1, 1]) box(b.x + sign * b.w / 2, b.h + .45, b.z, .35, .7, b.d + .6, 'concrete2')
    // Стропильные торцы, карниз, водосток и ремонтные накладки.
    for (const sign of [-1, 1]) {
      box(b.x + sign * (b.w / 2 + .3), b.h + .16, b.z, .17, .2, b.d + 1, 'dark', { solid: false })
      kit('downpipe', b.x + sign * (b.w / 2 + .32), b.h - 3.4, b.z - b.d / 2 + .3)
    }
    if (b.name === 'clinic') {
      // На глухом участке фасада: обслуживание с улицы, трубы не пересекают окна.
      box(b.x, .06, b.z - b.d / 2 - .1, 2.3, .12, .4, 'castConcrete', { tile: 1 })
      kit('wallVent', b.x - 2.8, 2.9, b.z - b.d / 2 - .3, Math.PI)
      kit('utilityBox', b.x + 2.7, 1.65, b.z - b.d / 2 - .25, Math.PI)
    }
    // Вход: стойки, перемычка, козырёк. Фасадные двери — распашные, не шлюз.
    if (shell.door) {
      const front = shell.door, ns = front === 'n' || front === 's', dir = front === 'n' || front === 'w' ? -1 : 1
      const dx = ns ? b.x : b.x + dir * b.w / 2, dz = ns ? b.z + dir * b.d / 2 : b.z
      const yaw = ns ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2), dw = shell.options.doorW ?? 2.6
      const local = (x: number, z: number) => rotateXZ(dx + x, dz + z, dx, dz, yaw)
      for (const side of [-1, 1]) { const [x, z] = local(side * (dw / 2 + .07), .02); box(x, 1.42, z, .13, 2.84, .23, 'metal', { ry: yaw }) }
      box(dx, 2.83, dz, ns ? dw + .3 : .23, .16, ns ? .23 : dw + .3, 'metal')
      const [ax, az] = local(0, .7)
      box(ax, 2.98, az, dw + .9, .13, 1.65, 'metal', { ry: yaw, solid: false })
      for (const side of [-1, 1]) { const [x, z] = local(side * dw * .48, .75); box(x, 2.65, z, .06, .6, .06, 'dark', { ry: yaw, solid: false }) }
      const [signX, signZ] = local(0, .3)
      kit(b.name === 'clinic' ? 'sign-clinic' : b.name === 'admin' ? 'sign-admin' : b.name === 'bar' ? 'sign-bar' : b.name === 'workshop' ? 'sign-workshop' : 'sign-market', signX, b.name === 'workshop' ? 3.75 : 3.5, signZ, yaw)
      if (b.name === 'admin' || b.name === 'clinic' || b.name === 'bar') {
        for (const side of [-1, 1]) {
          const [x, z] = local(side * dw / 4, 0)
          add({ id: `hub:entry:${b.name}:${side}`, k: 'door', x, y: 0, z, ry: yaw + (side > 0 ? Math.PI : 0), w: dw / 2 - .015, h: 2.72, mode: 'hinge', swing: side > 0 ? -1 : 1, defaultOpen: true, name: b.name === 'clinic' ? 'Дверь медпункта' : b.name === 'admin' ? 'Дверь регистрации' : 'Дверь закусочной' })
        }
      }
    }
    // Поворачиваем весь участок постройки вместе с внутренним наполнением и коллизией.
    if (b.angle) {
      const inside = original.filter((s) => !shell.specs.includes(s) && s.k !== 'npc' && s.x > b.x - b.w / 2 && s.x < b.x + b.w / 2 && s.z > b.z - b.d / 2 && s.z < b.z + b.d / 2)
      for (const s of new Set([...shell.specs.filter((s) => !remove.has(s.id)), ...inside, ...out.slice(freshStart)])) {
        ;[s.x, s.z] = rotateXZ(s.x, s.z, b.x, b.z, b.angle); s.ry = (s.ry ?? 0) + b.angle
      }
    }
  }
  // Обжитые помещения: оборудование вдоль стен, центральные проходы свободны.
  for (const s of out) if (s.k === 'furn' && s.kind === 'bed' && s.x > 13 && s.x < 23 && s.z > 13 && s.z < 23) { s.k = 'kit'; s.kind = 'medicalBed' }
  for (const s of out.filter((s) => s.k === 'kit' && (s.kind === 'medicalBed' || ['medicalCabinet','workbench','partsBin'].includes(s.kind)))) {
    const colliders=kitColliders(s.kind)
    for (const [i,c] of colliders.entries()) {
      const [x,z]=rotateXZ(s.x+c.x,s.z+c.z,s.x,s.z,s.ry??0)
      box(x, s.y + c.y, z, c.sx, c.sy, c.sz, c.material, { ry: s.ry, hidden: true, id: s.id + ':collision' + (colliders.length>1?':'+i:'') })
    }
  }
  for (const s of out) {
    if (s.k === 'furn' && s.kind === 'barrelfire' && s.x === -17.5) { s.x = -26; s.z = -9 }
    if (s.k === 'box' && s.x === -14 && s.z === 16 && s.sy === .2) s.hidden = true
    if (s.k === 'box' && s.x === -14 && s.z === 17.3 && s.sy === 1.2) s.hidden = true
  }
  // Небольшой медицинский двор: крытое ожидание отдельно от дверного створа.
  const clinic = HUB_BUILDINGS.find((b) => b.name === 'clinic')!
  const clinicPoint = (x: number, z: number) => rotateXZ(x, z, clinic.x, clinic.z, clinic.angle)
  const clinicKit = (kind: KitKind, x: number, z: number, yaw = Math.PI) => {
    const [px, pz] = clinicPoint(x, z); return kit(kind, px, 0, pz, yaw + clinic.angle)
  }
  const [padX, padZ] = clinicPoint(14.2, 11.5)
  box(padX, .025, padZ, 4.8, .05, 2.5, 'castConcrete', { ry: clinic.angle, tile: 1.5 })
  clinicKit('waitingCanopy', 14.2, 11.5)
  clinicKit('bench', 13.5, 11.8)
  clinicKit('planter', 10.8, 11.5, 0)
  clinicKit('bin', 16.1, 9.8)
  // Над оборудованием, не поперёк северного технологического прохода.
  kit('cableTray',21,3.12,-17.3); kit('cableTray',24,3.12,-17.3)
  kit('utilityBox',25.8,2.55,-17.75)
  kit('flue',23.9,2.21,-16.82)
  kit('supplyStack', -8.2, 0, 24.1)
  kit('marketStall', -14, 0, 16)
  kit('sign-market', -14, 2.65, 17.8)
  kit('sink', 21.7, 0, 20.2, -Math.PI / 2)
  kit('bench', -21, 0, -8, .04); kit('bench', 9, 0, 25, -.28); kit('bench', -22, 0, 25, -.6)
  kit('bin', -16.3, 0, -8.3); kit('bin', -9.6, 0, 20.2)
  for (const [x, z] of [[-18.5, 24], [-21, 22], [12, 25], [25, -8]]) kit('planter', x, 0, z, r() * .4)
  // Кроны дают средний план и тень, корневые зоны — мягкий рельеф.
  for (const [i, [x, z]] of [[-24, 29], [-28, 24], [-39, -15], [30, -32], [13, -36], [39, -19], [7, 35], [-9, 35], [-41, 23], [27, 39], [-15, -36]].entries()) {
    kit(i % 3 ? 'tree' : 'poplar', x, hubRelief(x, z), z, r() * 6, i % 4)
    for (let n = 0; n < 14; n++) { const a = r() * 6.28, rr = .5 + r() * 3, xx = x + Math.sin(a) * rr, zz = z + Math.cos(a) * rr; add({ k: 'bush', x: xx, y: hubRelief(xx, zz), z: zz, r: .13 + r() * .15, seed: r(), green: true }) }
  }
  for (const [cx, cz] of [[-7, 35], [7, 35], [-20, 24], [12, 26], [27, -5], [-26, -6]]) for (let n = 0; n < 20; n++) { const x = cx + (r() - .5) * 4, z = cz + (r() - .5) * 3; add({ k: 'bush', x, y: hubRelief(x, z), z, r: .13 + r() * .2, seed: r(), green: true }) }
  // Мусор на краях деятельности; ни на пути к двери, ни случайным ковром по плацу.
  for (const [x, z] of [[-9, 19], [-19, 20], [-24, -10], [27, -12], [40, 9], [-39, 15], [-19, 30]]) kit('litter', x, .025, z, r() * 6, serial % 4)
  kit('sign-gate', 0, 4.5, 50.57)
  // Забор и опоры читабельнее: усиление, сварные пластины и крепёж вместо тонкого контура.
  for (const x of [-5.9, 5.9]) {
    box(x, .2, 50, 1.2, .4, 1.8, 'concrete2'); box(x, 2.2, 50.6, .2, 3.4, .08, 'rust', { solid: false })
    kit('bulkhead', x, 3.65, 50.7)
    add({ k: 'lamp', x, y: 3.45, z: 50.8, kind: 'amber' })
  }
  for (const s of [...out]) if (s.k === 'lamp') {
    if (s.ceil && s.kind !== 'white') s.fixture = 'cage'
    else if (!s.ceil && s.kind === 'hub') {
      s.fixture = 'street'
      for (const part of out) if (part.k === 'box' && Math.abs(part.x - s.x) < .01 && Math.abs(part.z - s.z) < .01 && part.y > 1 && part.sx < 1) part.hidden = true
      kit('streetLamp', s.x, 0, s.z)
    }
  }
  for(let i=out.length-1;i>=0;i--)if(out[i].k==='bush' && out[i].id.startsWith('hub:detail:') && !allowsHubGrass(out[i].x,out[i].z))out.splice(i,1)
  out.push(...clinicWeathering())
  return out
}
