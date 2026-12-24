import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as THREE from 'three'
import { mat } from '../../materials'
import { fabric, painted } from '../finish'
import { bx, cy } from '../primitives'
import type { FurnitureMeshContext } from './context'

const WIDTH = 0.62, HEIGHT = 1.9, DEPTH = 0.5, FRONT = DEPTH / 2, DOOR = { w: 0.556, h: 1.735, y: 0.99 }
let slab: THREE.BufferGeometry | undefined
/** Дверца — гнутый лист: скругление по кромке ловит свет и отделяет её от корпуса. */
const doorGeometry = () => (slab ??= new RoundedBoxGeometry(DOOR.w, DOOR.h, 0.03, 2, 0.009))

/** Металлические шкафчики раздевалки: корпус с зазорами, дверцы, жалюзи, петли, замок и карточка владельца. */
export function buildLockerbank(ctx: FurnitureMeshContext) {
  const { g, dark } = ctx, paint = mat('lockerPaint'), steel = painted('#8b8f8c', 0.42, 0.7), paper = fabric('#cfc6a8'), brass = painted('#a08a52', 0.38, 0.75)
  const full = WIDTH * 3 - 0.02
  g.add(bx(paint, full, 0.03, DEPTH, 0, HEIGHT - 0.015, 0), bx(paint, full, 0.03, DEPTH, 0, 0.1, 0), bx(paint, full, HEIGHT - 0.1, 0.015, 0, HEIGHT / 2 + 0.05, -FRONT + 0.008))
  // Цоколь утоплен: под шкафом остаётся тень, и он стоит на полу, а не растёт из него.
  g.add(bx(dark, full - 0.04, 0.09, DEPTH - 0.07, 0, 0.045, -0.02))
  for (let i = 0; i <= 3; i++) g.add(bx(paint, 0.02, HEIGHT - 0.1, DEPTH, Math.max(-full / 2 + 0.01, Math.min(full / 2 - 0.01, (i - 1.5) * WIDTH)), HEIGHT / 2 + 0.045, 0))
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * WIDTH, face = FRONT + 0.008
    g.add(bx(dark, WIDTH - 0.03, HEIGHT - 0.14, 0.01, x, HEIGHT / 2 + 0.05, FRONT - 0.035))
    const door = new THREE.Mesh(doorGeometry(), paint)
    door.position.set(x, DOOR.y, FRONT - 0.007)
    g.add(door)
    for (const from of [1.6, 0.27]) for (let v = 0; v < 5; v++) {
      // Прорезь и отогнутый над ней козырёк.
      g.add(bx(dark, 0.25, 0.011, 0.004, x, from + v * 0.034, face + 0.001))
      const lip = bx(paint, 0.264, 0.017, 0.004, x, from + 0.011 + v * 0.034, face + 0.005)
      lip.rotation.x = -0.62
      g.add(lip)
    }
    for (const y of [0.36, 0.99, 1.62]) g.add(cy(steel, 0.008, 0.075, x - DOOR.w / 2 - 0.004, y, face - 0.002))
    const hx = x + 0.205
    g.add(bx(dark, 0.052, 0.17, 0.004, hx, 1.03, face + 0.001), bx(steel, 0.062, 0.18, 0.003, hx, 1.03, face), bx(steel, 0.02, 0.105, 0.014, hx, 1.035, face + 0.016))
    for (const y of [0.985, 1.085]) g.add(bx(steel, 0.02, 0.012, 0.018, hx, y, face + 0.008))
    g.add(bx(steel, 0.112, 0.056, 0.003, x, 1.5, face + 0.001), bx(paper, 0.096, 0.04, 0.003, x, 1.5, face + 0.0025))
    if (i !== 1) continue
    g.add(bx(brass, 0.04, 0.034, 0.016, hx, 0.905, face + 0.012), bx(steel, 0.006, 0.03, 0.006, hx - 0.012, 0.935, face + 0.012), bx(steel, 0.006, 0.03, 0.006, hx + 0.012, 0.935, face + 0.012), bx(steel, 0.03, 0.006, 0.006, hx, 0.95, face + 0.012))
  }
}
