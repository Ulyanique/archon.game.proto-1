import * as THREE from 'three'
import { chamfer, tinge, tube, type Knot, type Sculpt, type Tone } from '../../sculpt'

const LEATHER = '#33291f', METAL = '#7c7a72', RUBBER = '#1d1b19'

export interface Outfit {
  coat: string
  trim: string
  trousers: string
  bulk: number
  seed: number
  /** Длина полы ниже пояса, метры. */
  hem: number
  scarf: boolean
  pack: 'none' | 'satchel' | 'rucksack'
  armour: 'none' | 'vest' | 'plates'
}

/** Куртка с воротником, поясом и полой; поверх — разгрузка или плиты, за спиной поклажа. */
export function sculptTorso(sculpt: Sculpt, { coat, trim, trousers, bulk, seed, hem, scarf, pack, armour }: Outfit) {
  const wide = (a: number) => a * bulk, deep = (b: number) => b * (0.5 + bulk * 0.5)
  // Тень в складках у пояса и под мышками: без неё ткань одного цвета читается пластиком.
  const cloth = (x: number, y: number, z: number): Tone => tinge(coat, 0.9 + (y > 1.4 ? 0.12 : 0) - 0.24 * Math.exp(-(((y - 1.03) / 0.05) ** 2)) - 0.22 * Math.exp(-(((y - 1.33) / 0.08) ** 2)) * (Math.abs(x) > wide(0.13) ? 1 : 0) + z * 0.35)
  sculpt.add(tube([[0, 0.775, 0.002, wide(0.03), deep(0.052)], [0, 0.81, 0.002, wide(0.09), deep(0.09)], [0, 0.86, 0, wide(0.15), deep(0.112)], [0, 0.93, 0, wide(0.16), deep(0.116)], [0, 1.02, 0, wide(0.15), deep(0.108)]], { sides: 16, square: 2.4, seed }), tinge(trousers, 0.8))
  sculpt.add(tube([[0, 1.0 - hem, 0, wide(0.166 + hem * 0.17), deep(0.121 + hem * 0.27)], [0, 1.0 - hem * 0.5, 0, wide(0.165 + hem * 0.09), deep(0.121 + hem * 0.13)], [0, 1.025, 0, wide(0.153), deep(0.112)], [0, 1.12, 0.002, wide(0.163), deep(0.12)], [0, 1.26, 0.004, wide(0.184), deep(0.131)], [0, 1.375, 0.002, wide(0.2), deep(0.13)], [0, 1.437, -0.003, wide(0.193), deep(0.113)], [0, 1.483, -0.007, wide(0.148), deep(0.09)], [0, 1.52, -0.009, wide(0.095), deep(0.075)], [0, 1.552, -0.009, wide(0.066), 0.065]], { sides: 22, smooth: 3, square: 2.45, fold: 0.022, seed, capStart: false }), cloth)
  // Планка с застёжкой, воротник, пояс с пряжкой.
  sculpt.add(tube([[0, 1.0 - hem * 0.9, deep(0.121 + hem * 0.25), 0.017, 0.006], [0, 1.03, deep(0.113), 0.017, 0.006], [0, 1.26, deep(0.134), 0.017, 0.006], [0, 1.4, deep(0.129), 0.016, 0.006], [0, 1.5, deep(0.088), 0.013, 0.005]], { sides: 6 }), tinge(coat, 0.72))
  for (let i = 0; i < 4; i++) sculpt.add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 8).rotateX(Math.PI / 2), tinge(METAL, 0.6), { at: [0, 1.12 + i * 0.09, deep(i === 3 ? 0.135 : i === 0 ? 0.128 : 0.139)] })
  sculpt.add(tube([[0, 1.5, -0.006, 0.088, 0.083], [0, 1.535, -0.008, 0.083, 0.082], [0, 1.575, -0.012, 0.079, 0.08], [0, 1.583, -0.012, 0.073, 0.074]], { sides: 18, fold: 0.02, seed, capStart: false, capEnd: false }), tinge(trim, 0.9))
  sculpt.add(tube([[0, 1.0, 0, wide(0.158), deep(0.117)], [0, 1.021, 0, wide(0.161), deep(0.12)], [0, 1.043, 0, wide(0.159), deep(0.118)]], { sides: 22, square: 2.45, smooth: 1, capStart: false, capEnd: false }), tinge(LEATHER, 1))
  sculpt.add(chamfer(0.05, 0.036, 0.01, 0.004), tinge(METAL, 0.9), { at: [0, 1.021, deep(0.121)] })
  for (const [x, w] of [[-0.115, 0.075], [0.105, 0.062]] as const) {
    sculpt.add(chamfer(w, 0.082, 0.04), tinge(LEATHER, 1.35), { at: [wide(x), 0.985, deep(0.106)], turn: [0, x * 3.4, 0] })
    sculpt.add(chamfer(w + 0.005, 0.03, 0.045, 0.006), tinge(LEATHER, 1), { at: [wide(x), 1.014, deep(0.108)], turn: [0, x * 3.4, 0] })
  }
  if (scarf) {
    sculpt.add(tube([[0, 1.515, 0.002, 0.095, 0.093], [0, 1.545, 0.004, 0.102, 0.103], [0, 1.578, 0.002, 0.092, 0.095], [0, 1.596, 0, 0.074, 0.078]], { sides: 18, fold: 0.07, seed: seed + 2, capStart: false, capEnd: false }), tinge(trim, 1.05))
    sculpt.add(tube([[0.045, 1.53, 0.1, 0.032, 0.013], [0.062, 1.44, 0.132, 0.036, 0.011], [0.066, 1.33, 0.146, 0.034, 0.008], [0.07, 1.27, 0.147, 0.031, 0.005]], { sides: 8, fold: 0.05 }), tinge(trim, 0.92))
  }
  if (armour !== 'none') {
    const plate = armour === 'plates', shell: Knot[] = [[0, 1.075, 0.002, wide(0.163), deep(0.123)], [0, 1.083, 0.002, wide(0.172), deep(0.131)], [0, 1.18, 0.003, wide(0.182), deep(0.142)], [0, 1.31, 0.004, wide(0.194), deep(0.149)], [0, 1.4, 0.001, wide(0.17), deep(0.139)], [0, 1.41, 0, wide(0.16), deep(0.128)]]
    sculpt.add(tube(shell, { sides: 20, square: 2.7, capStart: false, capEnd: false }), tinge(trim, 0.82))
    for (const side of [-1, 1]) sculpt.add(tube([[side * wide(0.105), 1.39, deep(0.137), 0.027, 0.009], [side * wide(0.11), 1.475, deep(0.096), 0.029, 0.012], [side * wide(0.106), 1.524, -0.004, 0.029, 0.012], [side * wide(0.11), 1.475, -deep(0.108), 0.029, 0.012], [side * wide(0.105), 1.38, -deep(0.137), 0.027, 0.009]], { sides: 8, side: [1, 0, 0] }), tinge(trim, 0.62))
    if (plate) {
      // Самодельная броня: нагрудник из листа с отбортовкой, наплечники, болты.
      sculpt.add(chamfer(wide(0.29), 0.25, 0.026, 0.012), tinge(METAL, 0.62), { at: [0, 1.29, deep(0.163)], turn: [-0.05, 0, 0] })
      sculpt.add(chamfer(wide(0.2), 0.1, 0.022, 0.01), tinge(METAL, 0.5), { at: [0, 1.125, deep(0.15)], turn: [0.1, 0, 0] })
      for (const side of [-1, 1]) for (const y of [1.2, 1.385]) sculpt.add(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 6).rotateX(Math.PI / 2), tinge(METAL, 1.1), { at: [side * wide(0.125), y, deep(0.178)] })
      for (const side of [-1, 1]) sculpt.add(new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, 1.45).scale(0.094, 0.078, 0.1), tinge(METAL, 0.66), { at: [side * wide(0.2), 1.428, 0], turn: [0, 0, side * -0.62] })
    } else for (const x of [-0.085, 0, 0.085]) {
      sculpt.add(chamfer(0.07, 0.125, 0.036), tinge(trim, 0.7), { at: [wide(x), 1.185, deep(0.163)], turn: [0, x * 2.2, 0] })
      sculpt.add(chamfer(0.073, 0.035, 0.042, 0.006), tinge(trim, 0.52), { at: [wide(x), 1.235, deep(0.164)], turn: [0, x * 2.2, 0] })
    }
  }
  if (pack === 'rucksack') {
    sculpt.add(chamfer(wide(0.27), 0.36, 0.15, 0.035), tinge(LEATHER, 1.7), { at: [0, 1.28, -deep(0.205)] })
    sculpt.add(chamfer(wide(0.28), 0.12, 0.165, 0.035), tinge(LEATHER, 1.35), { at: [0, 1.43, -deep(0.205)] })
    sculpt.add(chamfer(wide(0.17), 0.14, 0.05, 0.02), tinge(LEATHER, 1.5), { at: [0, 1.2, -deep(0.29)] })
    sculpt.add(new THREE.CylinderGeometry(0.058, 0.058, wide(0.36), 12).rotateZ(Math.PI / 2), (x) => tinge(coat, 0.75 + (Math.abs(x) > wide(0.17) ? -0.3 : 0)), { at: [0, 1.535, -deep(0.2)] })
    if (armour === 'none') for (const side of [-1, 1]) sculpt.add(tube([[side * wide(0.1), 1.45, -deep(0.13), 0.021, 0.007], [side * wide(0.112), 1.522, -0.02, 0.021, 0.008], [side * wide(0.112), 1.46, deep(0.112), 0.021, 0.007], [side * wide(0.13), 1.3, deep(0.137), 0.018, 0.006], [side * wide(0.165), 1.16, 0.02, 0.016, 0.006]], { sides: 7, side: [1, 0, 0] }), tinge(LEATHER, 1.1))
  } else if (pack === 'satchel') {
    sculpt.add(chamfer(0.07, 0.2, 0.24, 0.022), tinge(LEATHER, 1.6), { at: [wide(0.2), 0.93, -0.03], turn: [0, 0, 0.06] })
    sculpt.add(chamfer(0.078, 0.1, 0.246, 0.02), tinge(LEATHER, 1.25), { at: [wide(0.204), 0.985, -0.03], turn: [0, 0, 0.06] })
    sculpt.add(tube([[wide(0.19), 1.03, 0.05, 0.004, 0.02], [wide(0.1), 1.24, deep(0.142), 0.006, 0.02], [-wide(0.05), 1.42, deep(0.13), 0.006, 0.02], [-wide(0.12), 1.515, 0, 0.02, 0.008], [-wide(0.05), 1.4, -deep(0.137), 0.006, 0.02], [wide(0.12), 1.18, -deep(0.137), 0.006, 0.02], [wide(0.19), 1.03, -0.09, 0.004, 0.02]], { sides: 7, side: [0.5, 0.5, 0] }), tinge(LEATHER, 1.05))
  }
}

export function sculptUpperArm(sculpt: Sculpt, coat: string, bulk: number, seed: number, side: number) {
  const k = 0.55 + bulk * 0.45
  sculpt.add(tube([[-side * 0.075, 0.024, 0, 0.03, 0.05], [-side * 0.045, 0.018, 0, 0.044 * k, 0.062 * k], [-side * 0.014, -0.006, 0, 0.057 * k, 0.068 * k], [0, -0.06, 0, 0.062 * k, 0.069 * k], [0, -0.17, 0, 0.059 * k, 0.062 * k], [0, -0.3, 0, 0.053 * k, 0.055 * k], [0, -0.345, 0, 0.034 * k, 0.036 * k]], { sides: 13, fold: 0.035, seed }), (_x, y) => tinge(coat, 0.98 - 0.18 * Math.exp(-(((y + 0.31) / 0.05) ** 2))))
}
/** Предплечье с манжетой и кистью: пальцы полусогнуты, большой отведён. `side` — в какую сторону он смотрит. */
export function sculptForearm(sculpt: Sculpt, { coat, hand, glove, bulk, seed, side }: { coat: string; hand: string; glove: boolean; bulk: number; seed: number; side: number }) {
  const k = 0.55 + bulk * 0.45
  sculpt.add(tube([[0, 0.045, 0, 0.032 * k, 0.034 * k], [0, 0.0, -0.002, 0.053 * k, 0.055 * k], [0, -0.1, 0, 0.051 * k, 0.052 * k], [0, -0.215, 0, 0.04 * k, 0.041 * k], [0, -0.235, 0, 0.041 * k, 0.042 * k]], { sides: 13, fold: 0.045, seed: seed + 4 }), (_x, y) => tinge(coat, 0.9 - 0.16 * Math.exp(-(((y - 0.02) / 0.05) ** 2))))
  if (glove) sculpt.add(tube([[0, -0.19, 0, 0.043 * k, 0.044 * k], [0, -0.225, 0, 0.0445 * k, 0.0455 * k], [0, -0.25, 0, 0.036, 0.036]], { sides: 12, capStart: false }), tinge(hand, 0.7))
  sculpt.add(tube([[0, -0.225, 0, 0.026, 0.028], [0, -0.255, 0.002, 0.025, 0.033], [0, -0.3, 0.004, 0.0215, 0.042], [0, -0.335, 0.006, 0.018, 0.041]], { sides: 11, square: 2.6 }), tinge(hand, 1))
  for (let i = 0; i < 4; i++) {
    const z = 0.0355 - i * 0.0195, long = i === 0 || i === 3 ? 0.9 : 1
    sculpt.add(tube([[side * 0.001, -0.325, z, 0.0105], [side * 0.008, -0.36 * (0.985 + long * 0.015), z, 0.0102], [side * 0.026, -0.378 * (0.96 + long * 0.04), z, 0.0094], [side * 0.042, -0.368, z, 0.0086], [side * 0.047, -0.356, z, 0.0045]], { sides: 6, smooth: 1 }), tinge(hand, 0.93 - i * 0.015))
  }
  sculpt.add(tube([[side * 0.006, -0.268, 0.03, 0.013], [side * 0.02, -0.29, 0.052, 0.0128], [side * 0.034, -0.318, 0.056, 0.0112], [side * 0.042, -0.338, 0.053, 0.005]], { sides: 6, smooth: 1 }), tinge(hand, 0.98))
}
export function sculptThigh(sculpt: Sculpt, trousers: string, bulk: number, seed: number) {
  const k = 0.6 + bulk * 0.4
  sculpt.add(tube([[0, 0.05, 0, 0.07 * k, 0.078 * k], [0, 0, 0, 0.092 * k, 0.1 * k], [0, -0.16, 0.004, 0.083 * k, 0.09 * k], [0, -0.33, 0.004, 0.067 * k, 0.072 * k], [0, -0.42, 0, 0.061 * k, 0.066 * k], [0, -0.465, 0, 0.036 * k, 0.04 * k]], { sides: 14, fold: 0.03, seed }), (_x, y) => tinge(trousers, 0.98 - 0.2 * Math.exp(-(((y + 0.4) / 0.06) ** 2)) - (y > -0.03 ? 0.2 : 0)))
}
/** Голень, заправленная в ботинок со шнуровкой, рантом и каблуком; на колене накладка. */
export function sculptShin(sculpt: Sculpt, trousers: string, pad: string | null, boot: string, bulk: number, seed: number) {
  const k = 0.6 + bulk * 0.4
  sculpt.add(tube([[0, 0.045, 0, 0.038 * k, 0.042 * k], [0, 0.0, 0.002, 0.063 * k, 0.068 * k], [0, -0.13, -0.004, 0.063 * k, 0.069 * k], [0, -0.235, 0, 0.057, 0.061], [0, -0.265, 0, 0.049, 0.052]], { sides: 13, fold: 0.05, seed: seed + 7 }), (_x, y) => tinge(trousers, 0.92 - 0.2 * Math.exp(-(((y + 0.25) / 0.05) ** 2))))
  if (pad) {
    sculpt.add(tube([[0, -0.07, 0.056 * k, 0.026, 0.01], [0, -0.045, 0.063 * k, 0.047, 0.018], [0, 0.01, 0.068 * k, 0.052, 0.022], [0, 0.052, 0.063 * k, 0.045, 0.018], [0, 0.072, 0.056 * k, 0.026, 0.01]], { sides: 10, smooth: 2, square: 3 }), (_x, y) => tinge(pad, 0.75 + y * 2))
    sculpt.add(tube([[0, -0.012, 0, 0.067 * k, 0.072 * k], [0, 0.012, 0, 0.067 * k, 0.072 * k]], { sides: 12, smooth: 1, capStart: false, capEnd: false }), tinge(pad, 0.45))
  }
  sculpt.add(tube([[0, -0.215, -0.002, 0.053, 0.058], [0, -0.225, -0.002, 0.057, 0.062], [0, -0.33, -0.004, 0.047, 0.053], [0, -0.4, 0.004, 0.047, 0.062], [0, -0.45, 0.012, 0.044, 0.066]], { sides: 13 }), tinge(boot, 1))
  sculpt.add(tube([[0, -0.425, -0.066, 0.034, 0.036], [0, -0.42, -0.025, 0.045, 0.047], [0, -0.418, 0.045, 0.047, 0.05], [0, -0.434, 0.115, 0.052, 0.036], [0, -0.444, 0.165, 0.044, 0.026], [0, -0.448, 0.187, 0.02, 0.014]], { sides: 13, square: 2.3, side: [1, 0, 0] }), tinge(boot, 1.12))
  sculpt.add(tube([[0, -0.4665, -0.072, 0.036, 0.0125], [0, -0.4665, 0.0, 0.049, 0.0125], [0, -0.4665, 0.105, 0.056, 0.0125], [0, -0.4655, 0.18, 0.036, 0.0125]], { sides: 9, square: 4, side: [1, 0, 0] }), tinge(RUBBER, 1))
  sculpt.add(chamfer(0.078, 0.02, 0.062, 0.006), tinge(RUBBER, 0.9), { at: [0, -0.4795 + 0.0095, -0.04] })
  for (let i = 0; i < 4; i++) sculpt.add(chamfer(0.05, 0.0055, 0.006, 0.0025), tinge('#8d8064', 0.7), { at: [0, -0.385 + i * 0.036, 0.0625 - i * 0.003], turn: [-0.2, 0, i % 2 ? 0.2 : -0.2] })
}
