import * as THREE from 'three'
import { chamfer, tinge, tube, type Sculpt } from '../../sculpt'

const DARK = '#24272a', STEEL = '#80878a', BRASS = '#8d7748'
const shaft = (r: number, h: number, sides = 12) => new THREE.CylinderGeometry(r, r, h, sides)

/** Машина: каркас и поршни видны между плитами, вес держат шарниры, а не «мышцы». */
export function sculptChassis(sculpt: Sculpt, color: string, accent: string, bulk: number) {
  const w = (x: number) => x * bulk
  sculpt.add(chamfer(w(0.27), 0.13, 0.2, 0.03), tinge(color, 0.8), { at: [0, 0.93, 0] })
  sculpt.add(shaft(0.052, w(0.34), 16).rotateZ(Math.PI / 2), tinge(DARK, 1), { at: [0, 0.9, 0] })
  // Гофрированный стык поясницы.
  for (let i = 0; i < 4; i++) sculpt.add(shaft(w(0.088) + (i % 2) * 0.008, 0.026, 16), tinge(DARK, 0.9 + (i % 2) * 0.4), { at: [0, 1.012 + i * 0.026, 0] })
  sculpt.add(tube([[0, 1.1, 0.0, w(0.135), 0.105], [0, 1.18, 0.004, w(0.182), 0.138], [0, 1.34, 0.006, w(0.21), 0.156], [0, 1.435, -0.004, w(0.186), 0.136], [0, 1.505, -0.012, w(0.13), 0.108], [0, 1.545, -0.012, w(0.082), 0.084]], { sides: 20, square: 4.2 }), (_x, y) => tinge(color, y > 1.44 ? 1.12 : 0.92))
  sculpt.add(chamfer(w(0.29), 0.17, 0.05), tinge(accent, 0.62), { at: [0, 1.385, 0.148], turn: [-0.12, 0, 0] })
  sculpt.add(chamfer(w(0.2), 0.1, 0.04), tinge(color, 1.18), { at: [0, 1.235, 0.15], turn: [0.1, 0, 0] })
  for (let i = 0; i < 4; i++) sculpt.add(chamfer(w(0.15), 0.008, 0.012, 0.003), tinge(DARK, 0.6), { at: [0, 1.205 + i * 0.021, 0.169], turn: [0.1, 0, 0] })
  for (const side of [-1, 1]) for (const y of [1.33, 1.445]) sculpt.add(shaft(0.009, 0.01, 6).rotateX(Math.PI / 2), tinge(STEEL, 1), { at: [side * w(0.118), y, 0.172] })
  // Ранец питания с радиатором и кабелями к голове.
  sculpt.add(chamfer(w(0.3), 0.32, 0.12, 0.025), tinge(color, 0.7), { at: [0, 1.31, -0.19] })
  for (let i = 0; i < 6; i++) sculpt.add(chamfer(w(0.24), 0.018, 0.03, 0.004), tinge(DARK, 1.2), { at: [0, 1.2 + i * 0.043, -0.252] })
  for (const side of [-1, 1]) {
    sculpt.add(shaft(0.03, 0.36), tinge(BRASS, 0.7), { at: [side * w(0.155), 1.31, -0.2] })
    sculpt.add(tube([[side * 0.075, 1.47, -0.18, 0.011], [side * 0.095, 1.58, -0.13, 0.011], [side * 0.062, 1.64, -0.06, 0.011]], { sides: 8 }), tinge(DARK, 0.8))
    sculpt.add(tube([[side * w(0.145), 1.1, 0.02, 0.012], [side * w(0.115), 1.02, 0.035, 0.012], [side * w(0.12), 0.95, 0.03, 0.012]], { sides: 8 }), tinge(STEEL, 0.9))
  }
  sculpt.add(tube([[0, 1.49, -0.008, 0.062, 0.062], [0, 1.6, -0.004, 0.05, 0.05]], { sides: 14, smooth: 4, fold: 0.05 }), tinge(DARK, 1.1))
}
/** Голова-сенсор: броневой колпак, щель визора, боковой прожектор и антенна. Светящийся глаз ставится отдельно. */
export function sculptSensorHead(sculpt: Sculpt, color: string, accent: string) {
  sculpt.add(tube([[0, -0.1, 0.012, 0.072, 0.08], [0, -0.05, 0.012, 0.105, 0.112], [0, 0.04, 0.006, 0.116, 0.124], [0, 0.105, -0.004, 0.1, 0.108], [0, 0.13, -0.01, 0.05, 0.058]], { sides: 18, square: 3.6 }), tinge(color, 1))
  sculpt.add(chamfer(0.205, 0.052, 0.05, 0.012), tinge(DARK, 0.5), { at: [0, 0.018, 0.108] })
  sculpt.add(chamfer(0.215, 0.03, 0.075, 0.01), tinge(accent, 0.6), { at: [0, 0.062, 0.1], turn: [0.16, 0, 0] })
  sculpt.add(chamfer(0.12, 0.055, 0.04, 0.012), tinge(color, 0.75), { at: [0, -0.052, 0.106], turn: [-0.14, 0, 0] })
  for (let i = 0; i < 3; i++) sculpt.add(chamfer(0.075, 0.006, 0.01, 0.002), tinge(DARK, 0.5), { at: [0, -0.067 + i * 0.014, 0.128 + i * 0.001] })
  for (const side of [-1, 1]) sculpt.add(shaft(0.034, 0.026, 16).rotateZ(Math.PI / 2), tinge(STEEL, 0.75), { at: [side * 0.122, 0.0, -0.005] })
  sculpt.add(shaft(0.004, 0.2, 6), tinge(DARK, 1), { at: [0.125, 0.12, -0.05], turn: [-0.2, 0, -0.08] })
}
export function sculptArmLink(sculpt: Sculpt, color: string, accent: string, bulk: number, side: number) {
  sculpt.add(new THREE.SphereGeometry(0.062, 14, 10), tinge(DARK, 1.2))
  sculpt.add(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, 1.5).scale(0.076 * bulk, 0.076, 0.09), tinge(accent, 0.6), { at: [side * 0.006, 0.0, 0], turn: [0, 0, side * -0.7] })
  sculpt.add(shaft(0.028, 0.27), tinge(STEEL, 0.6), { at: [0, -0.155, 0] })
  sculpt.add(chamfer(0.092 * bulk, 0.17, 0.1, 0.02), tinge(color, 1), { at: [side * 0.008, -0.155, 0] })
  sculpt.add(shaft(0.043, 0.1, 16).rotateZ(Math.PI / 2), tinge(DARK, 1.3), { at: [0, -0.31, 0] })
}
export function sculptForearmLink(sculpt: Sculpt, color: string, bulk: number, side: number) {
  sculpt.add(shaft(0.022, 0.24), tinge(STEEL, 0.6), { at: [0, -0.13, 0] })
  sculpt.add(tube([[0, -0.045, 0, 0.044 * bulk, 0.047], [0, -0.13, 0, 0.055 * bulk, 0.06], [0, -0.23, 0, 0.042 * bulk, 0.046]], { sides: 12, square: 3.4 }), tinge(color, 0.88))
  sculpt.add(shaft(0.0095, 0.17), tinge(STEEL, 1.1), { at: [-side * 0.05, -0.12, -0.03], turn: [0.08, 0, 0] })
  sculpt.add(chamfer(0.05, 0.075, 0.082, 0.014), tinge(DARK, 1.15), { at: [0, -0.285, 0.004] })
  for (const z of [-0.026, 0.004, 0.034]) sculpt.add(tube([[side * 0.004, -0.31, z, 0.0125], [side * 0.012, -0.355, z, 0.0115], [side * 0.036, -0.375, z, 0.0095], [side * 0.05, -0.36, z, 0.005]], { sides: 6, smooth: 1 }), tinge(STEEL, 0.55))
  sculpt.add(tube([[side * 0.012, -0.285, 0.045, 0.0125], [side * 0.034, -0.32, 0.06, 0.0105], [side * 0.045, -0.345, 0.055, 0.005]], { sides: 6, smooth: 2 }), tinge(STEEL, 0.55))
}
export function sculptThighLink(sculpt: Sculpt, color: string, bulk: number) {
  sculpt.add(new THREE.SphereGeometry(0.07, 12, 9), tinge(DARK, 1.2))
  sculpt.add(shaft(0.036, 0.4), tinge(STEEL, 0.55), { at: [0, -0.21, 0] })
  sculpt.add(tube([[0, -0.06, 0.006, 0.07 * bulk, 0.08], [0, -0.17, 0.01, 0.079 * bulk, 0.09], [0, -0.32, 0.006, 0.058 * bulk, 0.066]], { sides: 13, square: 3.6 }), tinge(color, 0.95))
  sculpt.add(shaft(0.056, 0.115, 16).rotateZ(Math.PI / 2), tinge(DARK, 1.3), { at: [0, -0.42, 0] })
}
export function sculptShinLink(sculpt: Sculpt, color: string, accent: string, bulk: number) {
  sculpt.add(chamfer(0.1 * bulk, 0.1, 0.04, 0.016), tinge(accent, 0.55), { at: [0, 0.005, 0.066] })
  sculpt.add(shaft(0.03, 0.38), tinge(STEEL, 0.55), { at: [0, -0.21, 0] })
  sculpt.add(tube([[0, -0.07, 0.004, 0.056 * bulk, 0.064], [0, -0.17, -0.004, 0.065 * bulk, 0.077], [0, -0.32, 0.004, 0.046 * bulk, 0.054]], { sides: 13, square: 3.4 }), tinge(color, 0.86))
  for (const side of [-1, 1]) sculpt.add(shaft(0.0105, 0.24), tinge(STEEL, 1.1), { at: [side * 0.036, -0.24, -0.066], turn: [0.07, 0, 0] })
  sculpt.add(shaft(0.036, 0.1, 14).rotateZ(Math.PI / 2), tinge(DARK, 1.3), { at: [0, -0.405, 0] })
  // Ступня: пятка и два широких пальца на резине.
  sculpt.add(chamfer(0.112 * bulk, 0.042, 0.13, 0.012), tinge(color, 0.75), { at: [0, -0.44, -0.012] })
  for (const side of [-1, 1]) sculpt.add(chamfer(0.05 * bulk, 0.036, 0.15, 0.012), tinge(color, 0.9), { at: [side * 0.031 * bulk, -0.443, 0.115], turn: [0.05, side * 0.07, 0] })
  sculpt.add(chamfer(0.12 * bulk, 0.018, 0.26, 0.006), tinge('#1b1a19', 1), { at: [0, -0.471, 0.052] })
}
