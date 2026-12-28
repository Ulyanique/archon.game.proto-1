import * as THREE from 'three'
import { bx } from '../../primitives'
import { barProfile, pin, sideProfile, type Corner } from '../profile'
import type { WeaponModelContext } from './context'

// Общие узлы длинного оружия. Рукоять стоит там же, где у пистолета: кисть одна на все стволы.
const GRIP: readonly Corner[] = [[-0.034, -0.036], [-0.045, -0.052, 0.01], [-0.05, -0.08, 0.02], [-0.066, -0.12, 0.02], [-0.075, -0.164, 0.008], [-0.002, -0.161, 0.008], [0.008, -0.118, 0.02], [0.014, -0.076, 0.012], [0.016, -0.036]]
const GUARD: readonly Corner[] = [[0.01, -0.036], [0.013, -0.078, 0.006], [0.026, -0.0885, 0.01], [0.072, -0.0905, 0.012], [0.088, -0.08, 0.014], [0.092, -0.036]]
const LOOP: readonly Corner[] = [[0.018, -0.06, 0.006], [0.028, -0.081, 0.008], [0.068, -0.0835, 0.01], [0.079, -0.075, 0.01], [0.082, -0.047, 0.004], [0.02, -0.047, 0.004]]
const TRIGGER: readonly Corner[] = [[0.035, -0.04], [0.044, -0.04, 0.002], [0.0475, -0.058, 0.01], [0.0545, -0.0755, 0.002], [0.0495, -0.0765, 0.002], [0.04, -0.06, 0.01]]

export function gripAndTrigger({ add, body, dark, steel }: WeaponModelContext, material: THREE.Material = dark) {
  add(sideProfile(material, GRIP, 0.047, { bevel: 0.006 }))
  for (const side of [-1, 1]) for (let i = 0; i < 8; i++) add(bx(body, 0.0014, 0.0022, 0.038, side * 0.0237, -0.079 - i * 0.0088, 0.0265 + i * 0.0021))
  add(sideProfile(steel, GUARD, 0.017, { holes: [LOOP], bevel: 0.0018 }))
  add(sideProfile(steel, TRIGGER, 0.0085, { bevel: 0.0012 }))
}
/** Приклад сбоку: шейка над большим пальцем, гребень под щёку, затыльник. */
export function stock({ add, dark, steel }: WeaponModelContext, material: THREE.Material, { from = 0.09, end = 0.4, top = 0.028, drop = 0.03, heel = 0.125, width = 0.044 } = {}) {
  add(sideProfile(material, [[-from, top, 0.004], [-from - 0.055, top - 0.012, 0.03], [-from - 0.1, top - 0.004, 0.02], [-end, top - drop, 0.004], [-end, -heel, 0.006], [-from - 0.13, -0.052, 0.05], [-from - 0.075, -0.034, 0.02], [-from, -0.036, 0.004]], width, { bevel: 0.008 }))
  add(sideProfile(dark, [[-end + 0.001, top - drop + 0.002, 0.004], [-end - 0.016, top - drop - 0.004, 0.008], [-end - 0.018, -heel - 0.002, 0.008], [-end + 0.001, -heel - 0.002, 0.004]], width + 0.003, { bevel: 0.004 }))
  add(pin(steel, 0.004, width + 0.002, -0.03, from + 0.05))
}
/** Мушка в кольце и целик на планке: сквозь них видно цель. */
export function ironSights({ add, dark, steel }: WeaponModelContext, rear: number, front: number, rearY: number, frontY: number, line: number) {
  add(bx(dark, 0.03, line - rearY - 0.006, 0.02, 0, (line + rearY - 0.006) / 2, rear))
  for (const x of [-0.0105, 0.0105]) add(barProfile(dark, [[x - 0.0055, line - 0.008], [x + 0.0055, line - 0.008], [x + 0.0045, line + 0.004, 0.001], [x - 0.0045, line + 0.004, 0.001]], rear + 0.006, rear - 0.006, 0.0006))
  add(bx(dark, 0.018, 0.012, 0.03, 0, frontY + 0.004, front))
  add(bx(steel, 0.003, line - frontY - 0.004, 0.004, 0, (line + frontY + 0.004) / 2, front))
  const hood = add(new THREE.Mesh(new THREE.TorusGeometry(0.0125, 0.0018, 6, 18), dark))
  hood.position.set(0, line - 0.001, front)
}
/** Продольные прорези по бокам цевья. */
export function vents({ add, dark }: WeaponModelContext, half: number, y: number, from: number, count: number, step = 0.045, length = 0.03) {
  for (const side of [-1, 1]) for (let i = 0; i < count; i++) add(bx(dark, 0.0016, 0.009, length, side * half, y, from - i * step))
}
/** Поперечные рёбра планки. */
export function rail({ add, dark }: WeaponModelContext, y: number, back: number, front: number, width = 0.022) {
  add(barProfile(dark, [[-width / 2, y], [width / 2, y], [width / 2 - 0.002, y + 0.005], [-width / 2 + 0.002, y + 0.005]], back, front, 0.0004))
  for (let z = back - 0.006; z > front + 0.004; z -= 0.0125) add(bx(dark, width, 0.004, 0.007, 0, y + 0.0065, z))
}
