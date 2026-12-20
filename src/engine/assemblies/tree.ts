import * as THREE from 'three'
import { mulberry } from '../noise'
import { foliage } from './foliage'
import { Parts } from './parts'
import { bark, geo } from './resources'

export function tree(p: Parts, variant: number, narrow: boolean) {
  const r = mulberry(710 + variant * 53),
    h = (narrow ? 8 : 6) + r() * 1.7
  p.beam('root-flare', bark, [0, 0, 0], [0.07, 0.6, 0.06], 0.32, 0.65)
  p.beam('trunk', bark, [0.07, 0.5, 0.06], [0.23, h * 0.8, 0.04], 0.21, 0.26)
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + r(),
      y = h * (0.31 + i * 0.045),
      spread = narrow ? 0.8 + r() * 0.5 : 1.5 + r() * 1.2
    const tip = [Math.sin(a) * spread, y + 1.1 + r() * 0.8, Math.cos(a) * spread]
    p.beam('scaffold-branch', bark, [0.12, y, 0.04], tip, 0.085 - i * 0.004, 0.16)
    for (let j = 0; j < 4; j++) {
      const x = tip[0] + (r() - 0.5) * 1.5,
        z = tip[2] + (r() - 0.5) * 1.5,
        cy = tip[1] + (r() - 0.4) * 0.9
      p.beam('twig', bark, tip, [x, cy, z], 0.018, 0.2)
      for (let k = 0; k < 3; k++)
        p.add(
          'leaf-spray',
          geo('leaf-plane', () => new THREE.PlaneGeometry(1, 1)),
          foliage(),
          [1.6, 1.3, 1],
          [x, cy, z],
          [(r() - 0.5) * 2, (k * Math.PI) / 3 + a, r() - 0.5],
        )
    }
  }
}
