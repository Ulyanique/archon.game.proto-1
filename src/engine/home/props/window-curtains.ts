import * as THREE from 'three'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { cyl, geo, metal } from '../../assemblies/resources'
import { mat } from '../../materials'
import { fabric } from '../../models/finish'

const TOP = 2.41, TIE = 1.5, HEM = 0.9, FOLDS = 5, COLUMNS = 40
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** Ширина, середина и глубина складок на высоте y: сборка на карнизе, подхват и расходящийся подол. */
function drapeAt(y: number) {
  const over = y > TIE, t = over ? ease(Math.pow((y - TIE) / (TOP - TIE), 0.72)) : ease(Math.pow((TIE - y) / (TIE - HEM), 0.8) * 0.8)
  return over ? { width: 0.15 + t * 0.33, center: 0.105 - t * 0.115, deep: 0.022 + Math.sin(t * Math.PI) * 0.014 + t * 0.006 }
    : { width: 0.15 + t * 0.19, center: 0.105 - t * 0.03, deep: 0.022 + t * 0.022 }
}
/** Полотно одной кривой: верх и низ сходятся в подхвате без шва, складки идут сквозь него. */
function drape(from: number, to: number, rows: number, side: number) {
  return geo(`home:drape:${from}:${to}:${side}`, () => {
    const position: number[] = [], uv: number[] = [], index: number[] = []
    for (let row = 0; row <= rows; row++) {
      const y = from + ((to - from) * row) / rows, { width, center, deep } = drapeAt(y), lean = (TOP - y) * 0.35
      for (let col = 0; col <= COLUMNS; col++) {
        const u = col / COLUMNS, turn = u * Math.PI * 2 * FOLDS + Math.sin(u * 9.4 + side) * 0.7 + Math.sin(lean + u * 5) * 0.35
        // Складка острее на гребне, чем во впадине, и у каждой своя глубина.
        const fold = Math.sin(turn) + Math.sin(turn * 2 + 0.6) * 0.22, own = 0.78 + 0.3 * Math.sin(u * 17 + side * 2)
        position.push(side * (center + (u - 0.5) * width) + Math.cos(turn) * deep * 0.22, y, fold * deep * own + (y < TIE ? 0.004 : 0) + Math.sin(u * Math.PI) * 0.012)
        uv.push(u, y)
      }
    }
    for (let row = 0; row < rows; row++) for (let col = 0; col < COLUMNS; col++) {
      const a = row * (COLUMNS + 1) + col, b = a + 1, c = a + COLUMNS + 1, d = c + 1
      index.push(...(side > 0 ? [a, d, b, a, c, d] : [a, b, d, a, d, c]))
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  })
}

/** Домашний карниз с кольцами и портьеры, собранные подхватом по сторонам окна. */
export function buildWindowCurtains(winWidth = 1.5) {
  const p = new Parts(), cloth = mat('curtain'), tie = fabric('#6c4334'), depth = 0.075
  const rodW = winWidth + 0.5
  p.cylinder('curtain-rod', metal, 0.011, rodW, [0, 2.44, depth], [0, 0, Math.PI / 2])
  for (const sx of [-rodW / 2, rodW / 2]) {
    p.cylinder('rod-finial', metal, 0.024, 0.04, [sx, 2.44, depth], [0, 0, Math.PI / 2])
    p.box('rod-bracket', metal, [0.02, 0.032, 0.075], [sx * 0.86, 2.44, 0.038])
  }
  for (const side of [-1, 1]) {
    const cx = side * (winWidth / 2 - 0.02)
    for (let r = 0; r < 6; r++) p.ring('drape-ring', metal, 0.019, [cx + side * (-0.01 + (r / 5 - 0.5) * 0.44), 2.432, depth], [0, Math.PI / 2, 0])
    p.add('drape-upper-pleated', drape(TOP, TIE, 14, side), cloth, [1, 1, 1], [cx, 0, depth])
    p.add('drape-lower-pleated', drape(TIE, HEM, 9, side), cloth, [1, 1, 1], [cx, 0, depth])
    p.add('drape-tieback', cyl, tie, [0.086, 0.052, 0.042], [cx + side * 0.105, TIE, depth + 0.004], [0, 0, side * 0.16])
  }
  batchStaticAssembly(p.g)
  return p.g
}
