import { Parts, batchStaticAssembly } from '../../assemblies'
import { mat } from '../../materials'

export function buildCompanionCorner() {
  const p = new Parts()
  const cloth = mat('cloth')
  const dark = mat('dark')
  const steel = mat('metal')
  const wood = mat('wood')
  // Реечный деревянный поддон под снаряжение напарника
  for (let i = -2; i <= 2; i++) {
    p.box('gear-mat-slat', wood, [0.66, 0.016, 0.08], [0, 0.008, i * 0.11])
  }
  p.cylinder('bedroll', cloth, 0.125, 0.6, [0, 0.14, -0.17], [0, 0, Math.PI / 2])
  for (const bx of [-0.18, 0.18]) {
    p.cylinder('bedroll-strap', dark, 0.13, 0.026, [bx, 0.14, -0.17], [0, 0, Math.PI / 2])
  }
  p.round('courier-pack', mat('rust'), [0.38, 0.44, 0.24], [-0.1, 0.25, 0.16], 0.025)
  p.round('pack-flap', dark, [0.39, 0.12, 0.25], [-0.1, 0.43, 0.16], 0.02)
  p.box('pack-pocket-side', mat('rust'), [0.07, 0.22, 0.15], [-0.31, 0.21, 0.16])
  p.box('pack-strap-l', dark, [0.04, 0.38, 0.26], [-0.19, 0.25, 0.16])
  p.box('pack-strap-r', dark, [0.04, 0.38, 0.26], [-0.01, 0.25, 0.16])
  p.cylinder('canteen', steel, 0.056, 0.17, [0.2, 0.1, 0.12])
  p.cylinder('canteen-cap', dark, 0.02, 0.03, [0.2, 0.195, 0.12])
  // Походный фонарь рядом с рюкзаком
  p.cylinder('camp-lamp-base', dark, 0.048, 0.036, [0.23, 0.034, -0.02])
  p.cylinder('camp-lamp-globe', mat('glass'), 0.038, 0.09, [0.23, 0.095, -0.02])
  p.cylinder('camp-lamp-top', mat('orange'), 0.05, 0.024, [0.23, 0.15, -0.02])
  batchStaticAssembly(p.g)
  return p.g
}
