import * as THREE from 'three'
import { chamfer, rough, blend, tinge, tone, tube, type Sculpt, type Tone } from '../../sculpt'

const bell = (d: number, width: number) => Math.exp(-((d / width) ** 2))
const step = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Высоты колец головы в метрах: у глаз и губ шаг 2–5 мм, на темени и шее — сантиметр. */
const ROWS = [114, 112, 106, 96, 82, 67, 54, 45, 39, 34, 29, 24.5, 20, 15.5, 11, 6, 1, -4, -9, -13.5, -17.5, -21, -24.5, -28, -32, -36, -39.5, -42.5, -45, -47.5, -50, -52, -54.5, -57.5, -61, -66, -72, -79, -87, -95, -103, -109.5, -113, -114].map((mm) => mm / 114)
const COLUMNS = 38
/** Сфера, у которой вершины собраны к лицу, а шов спрятан на затылке. */
function headGrid() {
  const columns = rough(COLUMNS), rows = columns === COLUMNS ? ROWS : ROWS.filter((_, i) => i % 3 === 0 || i === ROWS.length - 1)
  const position: number[] = [], uv: number[] = [], index: number[] = [], row = columns + 1
  rows.forEach((y, r) => {
    const around = Math.sqrt(Math.max(0, 1 - y * y))
    for (let c = 0; c <= columns; c++) {
      const u = (c / columns) * 2 - 1, angle = Math.sign(u) * Math.pow(Math.abs(u), 1.65) * Math.PI
      position.push(Math.sin(angle) * around, y, Math.cos(angle) * around)
      uv.push(c / columns, 0.5 + y / 2)
      if (r && c) { const b = r * row + c, a = b - row; index.push(a - 1, b - 1, a, a, b - 1, b) }
    }
  })
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  return geometry
}
const EYE = { x: 0.0305, y: 0.016, z: 0.0765 } as const

export interface FaceLook { skin: string; hair: string; /** 0 — гладко выбрит, 1 — борода. */ beard: number; /** Полнота лица: −1…1. */ build: number; woman?: boolean }

/** Голова: сфера, вылепленная по костям — глазницы, скулы, нос, губы, подбородок. Начало координат — между ушами. */
export function sculptHead(sculpt: Sculpt, { skin, hair, beard, build, woman = false }: FaceLook) {
  const soft = woman ? 1 : 0
  const geometry = headGrid(), at = geometry.getAttribute('position')
  const push = (x: number, y: number, z: number) => {
    const front = step(-0.1, 0.45, z), jaw = step(-0.02, -0.1, y * 0.114)
    let px = x * (0.0775 + build * 0.004) * (1 - jaw * (0.15 + soft * 0.1 - build * 0.07)), py = y * 0.114, pz = z * (z > 0 ? 0.094 : 0.099) * (1 - jaw * (z > 0 ? 0.0 : 0.32))
    // Нижняя челюсть: низ лица шире шара и выходит вперёд.
    px *= 1 + front * bell(py + 0.082, 0.024) * (0.16 - soft * 0.09)
    pz += front * step(-0.055, -0.1, py) * 0.009
    const ax = Math.abs(px)
    // Нос: переносица, спинка, кончик и крылья.
    const bridge = step(0.034, -0.016, py) * step(-0.0335, -0.0265, py)
    pz += front * bell(px, 0.0072 + step(0.012, -0.024, py) * 0.0052) * bridge * (0.0235 - soft * 0.004)
    pz += front * bell(ax - 0.0115, 0.0055) * bell(py + 0.0235, 0.0062) * 0.0062
    // Глазницы, надбровье, скулы, впадины под ними.
    pz -= front * bell(ax - EYE.x, 0.0155) * bell(py - EYE.y, 0.0105) * 0.0115
    pz += front * bell(ax - 0.026, 0.026) * bell(py - 0.036, 0.0085) * (0.0055 - soft * 0.0035)
    pz -= front * bell(ax - 0.05, 0.014) * bell(py + 0.045, 0.02) * (0.004 - build * 0.004)
    // Губы: желобок, верхняя с изломом, щель, нижняя полнее; под ней ямка и подбородок.
    const across = Math.max(0, 1 - (ax / 0.0245) ** 2), bow = bell(ax - 0.0055, 0.005) * 0.0012
    pz += front * (across * (bell(py + 0.0445 - bow, 0.0036) * 0.0052 + bell(py + 0.0535, 0.0042) * 0.006) - bell(px, 0.026) * bell(py + 0.0488, 0.0016) * 0.0042 - bell(px, 0.0032) * bell(py + 0.0365, 0.005) * 0.0014 - bell(px, 0.02) * bell(py + 0.0635, 0.0045) * 0.0028 + bell(px, 0.02) * bell(py + 0.086, 0.013) * 0.0065)
    px += Math.sign(px) * bell(py + 0.012, 0.018) * step(0.35, 0.75, z) * step(0.02, 0.05, ax) * (0.0045 + build * 0.002)
    return [px, py, pz] as const
  }
  for (let i = 0; i < at.count; i++) at.setXYZ(i, ...push(at.getX(i), at.getY(i), at.getZ(i)))
  geometry.computeVertexNormals()
  const base = tone(skin), warm: Tone = [base[0] * 1.03, base[1] * 0.8, base[2] * 0.76], shade = tinge(skin, 0.62), bristle = blend(tinge(skin, 0.55), tone(hair), 0.55)
  sculpt.add(geometry, (x, y, z) => {
    const ax = Math.abs(x)
    let color = base
    if (z > 0.03) {
      color = blend(color, shade, bell(ax - EYE.x, 0.016) * bell(y - EYE.y, 0.012) * 0.75)
      color = blend(color, warm, Math.min(1, Math.max(0, 1 - (ax / 0.0245) ** 2) * bell(y + 0.0495, 0.0085) * (0.95 + soft * 0.6) + bell(ax - 0.042, 0.02) * bell(y + 0.018, 0.018) * 0.4 + bell(x, 0.012) * bell(y + 0.016, 0.012) * 0.35))
      color = blend(color, shade, Math.min(1, bell(y + 0.0488, 0.0019) * step(0.027, 0.02, ax) * 1.2 + bell(ax - 0.0065, 0.0035) * bell(y + 0.0305, 0.0028) * 1.1))
    }
    const stubble = step(-0.03, -0.058, y + (z < 0.05 ? 0.012 : 0) - (ax > 0.045 ? 0.02 : 0)) * step(-0.035, 0.01, z) * (1 - bell(x, 0.018) * bell(y + 0.05, 0.007))
    const lip = bell(y + 0.037, 0.006) * bell(x, 0.024) * step(0.05, 0.08, z)
    return blend(color, bristle, Math.min(0.85, Math.max(stubble, lip) * (woman ? 0 : 0.18 + beard * 0.5)))
  })
  for (const side of [-1, 1]) {
    // Глаз: белок и радужка в одной сфере, полюс которой смотрит вперёд; веки прикрывают его сверху и снизу.
    sculpt.add(new THREE.SphereGeometry(0.0118, 12, 9).rotateX(Math.PI / 2), (_x, _y, z) => (z > 0.0109 ? [0.008, 0.007, 0.006] : z > 0.0092 ? [0.055, 0.04, 0.025] : [0.5, 0.46, 0.42]), { at: [side * EYE.x, EYE.y, EYE.z - 0.0035], turn: [0, side * 0.06, 0] })
    const lid = (from: number, sweep: number) => new THREE.SphereGeometry(0.0131, 12, 5, 0, Math.PI * 2, from, sweep)
    sculpt.add(lid(0, 1.24), tinge(skin, 0.7), { at: [side * EYE.x, EYE.y, EYE.z - 0.0036], turn: [0.2, 0, side * -0.09] })
    sculpt.add(lid(1.98, 1.1), tinge(skin, 0.78), { at: [side * EYE.x, EYE.y, EYE.z - 0.0036], turn: [0.08, 0, 0] })
    sculpt.add(tube([[side * 0.013, 0.0315, 0.0905, 0.0032, 0.0018], [side * 0.029, 0.0355 + soft * 0.0015, 0.0875 - soft * 0.002, 0.0042 - soft * 0.0017, 0.002], [side * 0.046, 0.031, 0.074, 0.0018, 0.0012]], { sides: 5, smooth: 2 }), tinge(hair, 0.8))
    // Ухо: плоская раковина, вдавленная внутрь, с мочкой.
    const ear = new THREE.SphereGeometry(1, 12, 10), shell = ear.getAttribute('position')
    for (let i = 0; i < shell.count; i++) {
      const y = shell.getY(i), z = shell.getZ(i), bowl = step(0.72, 0.4, Math.hypot(y * 1.02 - 0.12, z)), lobe = step(-0.2, -0.9, y)
      shell.setXYZ(i, shell.getX(i) * 0.0085 - (shell.getX(i) > 0 ? bowl * 0.0085 : 0), y * 0.0305, z * 0.0185 * (1 - lobe * 0.3) + y * -0.003)
    }
    ear.computeVertexNormals()
    if (side < 0) ear.rotateZ(Math.PI).scale(1, 1, 1).scale(1, -1, 1)
    const order = ear.index!
    if (side < 0) for (let i = 0; i < order.count; i += 3) { const first = order.getX(i); order.setX(i, order.getX(i + 1)); order.setX(i + 1, first) }
    sculpt.add(ear, (x, y, z) => (x * side > -0.001 && Math.hypot(y / 0.03 - 0.12, z / 0.0185) < 0.55 ? tinge(skin, 0.6) : tinge(skin, 0.95)), { at: [side * 0.0785, 0.0, -0.006], turn: [0, side * -0.42, side * -0.1] })
  }
  if (beard > 0.65) sculpt.add(tube([[0, -0.0585, 0.084, 0.018, 0.006], [0, -0.07, 0.079, 0.038, 0.0195], [0, -0.092, 0.07, 0.042, 0.0295], [0, -0.116, 0.06, 0.029, 0.022], [0, -0.134, 0.054, 0.007, 0.006]], { sides: 18, smooth: 4, fold: 0.07 }), (x, y) => tinge(hair, 0.8 + 0.25 * Math.sin(x * 420) * Math.sin(y * 90)))
  if (beard > 0.6) for (const side of [-1, 1]) sculpt.add(tube([[side * 0.0005, -0.0352, 0.1, 0.0036, 0.0036], [side * 0.0115, -0.0376, 0.0975, 0.0052, 0.0052], [side * 0.0225, -0.0432, 0.0885, 0.0038, 0.0036], [side * 0.0285, -0.0505, 0.0805, 0.0009, 0.0009]], { sides: 8, smooth: 3, fold: 0.1 }), (x, y) => tinge(hair, 0.75 + 0.2 * Math.sin(x * 900 + y * 500)))
}

/** Линия роста по углу от лица к затылку: лоб, залысина, висок, над ухом, за ухом, шея. */
const HAIRLINE = [[0, 0.5], [0.45, 0.56], [0.85, 0.58], [1.15, 0.1], [1.4, -0.16], [1.55, 0.2], [1.85, 0.24], [2.05, -0.3], [2.5, -0.5], [Math.PI, -0.54]] as const
function hairline(angle: number) {
  for (let i = 1; i < HAIRLINE.length; i++) { const [to, high] = HAIRLINE[i]!, [from, low] = HAIRLINE[i - 1]!; if (angle <= to) return low + (high - low) * step(from, to, angle) }
  return -0.54
}
/** Волосы — скорлупа над линией роста с прядями; `volume` больше 0,75 — ещё и хвост на затылке. */
export function sculptHair(sculpt: Sculpt, hair: string, volume: number) {
  const shell = new THREE.SphereGeometry(1, rough(40), rough(22), Math.PI / 2, Math.PI * 2, 0, Math.PI * 0.7), at = shell.getAttribute('position')
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), angle = Math.atan2(Math.abs(x), z), limit = hairline(angle), line = step(limit - 0.05, limit + 0.12, y), fringe = Math.exp(-((angle / 0.8) ** 2)) * step(0.95, 0.6, y)
    const lock = 1 + (Math.sin(angle * 17 + y * 6) * 0.014 + Math.sin(angle * 29 - y * 11) * 0.01) * line, grow = (0.93 - (1 - line) * step(0.05, -0.35, y) * 0.28 + line * (0.085 + volume * (0.07 + fringe * 0.05))) * lock
    at.setXYZ(i, x * 0.0785 * grow, y * 0.115 * grow, z * (z > 0 ? 0.095 : 0.101) * grow)
  }
  shell.computeVertexNormals()
  sculpt.add(shell, (x, y, z) => tinge(hair, 0.72 + 0.4 * Math.abs(Math.sin(Math.atan2(Math.abs(x), z) * 21 + y * 40)) + y))
  if (volume > 0.75) sculpt.add(tube([[0, 0.045, -0.098, 0.022, 0.02], [0, 0.03, -0.135, 0.031, 0.028], [0, -0.03, -0.152, 0.029, 0.024], [0.004, -0.1, -0.142, 0.021, 0.017], [0.006, -0.145, -0.13, 0.006, 0.005]], { sides: 9, fold: 0.09 }), (_x, y) => tinge(hair, 0.85 + 0.2 * Math.sin(y * 260)))
}

export type Headgear = 'cap' | 'beanie' | 'fur' | 'hood' | 'helmet' | 'none'
/** Головной убор: всё сидит на той же голове, поэтому размеры заданы от неё. */
export function sculptHeadgear(sculpt: Sculpt, kind: Headgear, color: string, trim: string) {
  if (kind === 'cap') {
    // Тулья из шести клиньев наклонена вперёд, околыш узкий, козырёк выгнут и опущен.
    sculpt.add(tube([[0, 0.03, -0.004, 0.0865, 0.107], [0, 0.052, -0.004, 0.0895, 0.1095], [0, 0.086, -0.002, 0.0835, 0.102], [0, 0.112, 0.0, 0.06, 0.074], [0, 0.123, 0.0, 0.024, 0.03], [0, 0.125, 0.0, 0.004, 0.005]], { sides: 24, fold: 0.012, seed: 3 }), (x, y, z) => tinge(color, 0.95 - (Math.abs(Math.sin(Math.atan2(z, x) * 3)) < 0.14 ? 0.22 : 0) + y))
    sculpt.add(tube([[0, 0.026, -0.004, 0.0868, 0.1072], [0, 0.03, -0.004, 0.0885, 0.109], [0, 0.044, -0.004, 0.0905, 0.111], [0, 0.047, -0.004, 0.089, 0.109]], { sides: 24, smooth: 1, capStart: false, capEnd: false }), tinge(color, 0.68))
    sculpt.add(new THREE.SphereGeometry(0.006, 7, 5), tinge(color, 0.7), { at: [0, 0.125, 0] })
    const visor = new THREE.BoxGeometry(2, 0.0045, 1, 12, 1, 4), at = visor.getAttribute('position')
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), out = at.getZ(i) + 0.5, reach = Math.sqrt(Math.max(0, 1 - (x * 0.96) ** 2)); at.setXYZ(i, x * 0.074, at.getY(i) - out * reach * 0.017 - x * x * 0.0135, reach * (0.03 + out * 0.062)) }
    visor.computeVertexNormals()
    sculpt.add(visor, tinge(trim, 0.6), { at: [0, 0.04, 0.066] })
  } else if (kind === 'beanie') {
    sculpt.add(tube([[0, 0.02, -0.004, 0.0875, 0.1065], [0, 0.055, -0.004, 0.0885, 0.107], [0, 0.09, -0.008, 0.077, 0.094], [0, 0.119, -0.012, 0.047, 0.058], [0, 0.13, -0.014, 0.01, 0.012]], { sides: 20, fold: 0.012 }), tinge(color, 1))
    sculpt.add(tube([[0, 0.022, -0.004, 0.089, 0.108], [0, 0.03, -0.004, 0.0945, 0.1135], [0, 0.048, -0.004, 0.0945, 0.1135], [0, 0.056, -0.004, 0.0895, 0.108]], { sides: 22, fold: 0.012, capStart: false, capEnd: false }), tinge(trim, 0.95))
  } else if (kind === 'fur') {
    sculpt.add(tube([[0, 0.028, -0.004, 0.088, 0.106], [0, 0.07, -0.006, 0.0865, 0.105], [0, 0.112, -0.008, 0.074, 0.09], [0, 0.123, -0.008, 0.02, 0.024]], { sides: 18 }), tinge(color, 0.95))
    sculpt.add(tube([[-0.079, -0.078, 0.0, 0.021, 0.009], [-0.086, -0.045, -0.004, 0.033, 0.0115], [-0.0925, 0.015, -0.004, 0.04, 0.0135], [-0.084, 0.05, 0.045, 0.024, 0.02], [-0.045, 0.06, 0.099, 0.016, 0.025], [0, 0.062, 0.112, 0.016, 0.026], [0.045, 0.06, 0.099, 0.016, 0.025], [0.084, 0.05, 0.045, 0.024, 0.02], [0.0925, 0.015, -0.004, 0.04, 0.0135], [0.086, -0.045, -0.004, 0.033, 0.0115], [0.079, -0.078, 0.0, 0.021, 0.009]], { sides: 8, fold: 0.09, side: [0, 0, 1] }), tinge(trim, 0.7))
  } else if (kind === 'hood') {
    const hood = new THREE.SphereGeometry(1, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.82), at = hood.getAttribute('position')
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i), y = at.getY(i), z = at.getZ(i), open = step(0.45, 0.85, z) * step(0.72, 0.4, y)
      at.setXYZ(i, x * (0.106 + open * 0.004), y * 0.136 + 0.008, z * 0.129 - open * 0.052 - 0.004)
    }
    hood.computeVertexNormals()
    // Проём капюшона — кромка вокруг лица.
    sculpt.add(hood, (_x, y, z) => tinge(color, z > 0.055 && y < 0.09 ? 0.35 : 0.95))
    const rim = Array.from({ length: 13 }, (_, i) => { const a = -2.55 + (i / 12) * 5.1; return [Math.sin(a) * 0.083, Math.cos(a) * 0.106 + 0.008, 0.079 + Math.cos(a) * 0.014, 0.0085, 0.013] as const })
    sculpt.add(tube(rim, { sides: 7, smooth: 2, side: [0, 0, 1] }), tinge(color, 0.82))
  } else if (kind === 'helmet') {
    sculpt.add(tube([[0, 0.004, -0.012, 0.106, 0.122], [0, 0.03, -0.01, 0.1035, 0.121], [0, 0.075, -0.008, 0.095, 0.113], [0, 0.115, -0.008, 0.066, 0.08], [0, 0.131, -0.008, 0.012, 0.015]], { sides: 22, capStart: false }), tinge(color, 1.05))
    sculpt.add(tube([[0, 0.0, -0.012, 0.109, 0.1255], [0, 0.0075, -0.012, 0.1095, 0.126]], { sides: 24, smooth: 1, capStart: false, capEnd: false }), tinge(trim, 0.7))
    sculpt.add(chamfer(0.044, 0.026, 0.016, 0.004), tinge(trim, 0.6), { at: [0, 0.066, 0.104], turn: [-0.28, 0, 0] })
  }
}
/** Респиратор или глухая маска с линзами: лицо врага не читается, угроза читается. */
export function sculptMask(sculpt: Sculpt, full: boolean, color: string, lens: string) {
  sculpt.add(tube([[0, -0.03, 0.055, 0.056, 0.037], [0, -0.05, 0.07, 0.05, 0.042], [0, -0.078, 0.066, 0.035, 0.031], [0, -0.095, 0.058, 0.02, 0.018]], { sides: 14, square: 2.5 }), tinge(color, 0.85))
  sculpt.add(new THREE.CylinderGeometry(0.019, 0.022, 0.024, 14).rotateX(Math.PI / 2), tinge(color, 0.5), { at: [0, -0.06, 0.118], turn: [0.25, 0, 0] })
  for (const side of [-1, 1]) sculpt.add(new THREE.CylinderGeometry(0.0245, 0.0245, 0.026, 14).rotateX(Math.PI / 2), tinge(color, 0.62), { at: [side * 0.049, -0.062, 0.093], turn: [0.2, side * 0.75, 0] })
  if (!full) return
  sculpt.add(tube([[0, -0.03, 0.02, 0.0815, 0.083], [0, 0.012, 0.022, 0.0865, 0.083], [0, 0.05, 0.016, 0.0835, 0.086], [0, 0.06, 0.012, 0.07, 0.078]], { sides: 18 }), tinge(color, 0.7))
  for (const side of [-1, 1]) {
    sculpt.add(new THREE.TorusGeometry(0.021, 0.0045, 6, 16), tinge(color, 0.4), { at: [side * 0.0335, 0.0165, 0.103], turn: [0, side * 0.32, 0] })
    sculpt.add(new THREE.SphereGeometry(0.02, 12, 6, 0, Math.PI * 2, 0, 1.2).rotateX(Math.PI / 2).scale(1, 1, 0.45), tinge(lens, 0.45), { at: [side * 0.0335, 0.0165, 0.0985], turn: [0, side * 0.32, 0] })
  }
}
