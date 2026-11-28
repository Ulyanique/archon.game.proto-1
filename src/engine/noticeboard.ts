// Двусторонний уличный стенд. +Z — фасад; старый интерактивный ID не меняется.
import * as THREE from 'three'
import { Parts, label, batchStaticAssembly } from './assemblies'
import { finishMaterial } from './finishes'
import { mat } from './materials'
const cork = new THREE.MeshStandardMaterial({ color: '#625442', roughness: 1 })
const paper = new THREE.MeshStandardMaterial({ color: '#d6caaa', roughness: .97 })
const ink = new THREE.MeshStandardMaterial({ color: '#5c6052', roughness: 1 })
const signal = new THREE.MeshStandardMaterial({ color: '#d6b064', emissive: '#ffbd52', emissiveIntensity: 1.2 })
export function noticeboardAssembly(): { g: THREE.Group; size: [number, number, number]; light: THREE.Mesh } {
  const p = new Parts(), steel = finishMaterial('paintedSteel', '#536459'), wood = mat('wood')
  for (const x of [-1, 1]) {
    p.box('upright', steel, [.085, 2.25, .085], [x, 1.125, 0])
    p.box('baseplate', steel, [.22, .025, .26], [x, .025, 0])
    for (const dx of [-.07, .07]) for (const z of [-.09, .09]) p.cylinder('base-anchor', steel, .012, .027, [x + dx, .05, z])
  }
  p.box('backing', wood, [2.16, 1.48, .13], [0, 1.45, 0])
  for (const x of [-1.1, 1.1]) p.box('frame-stile', steel, [.065, 1.55, .19], [x, 1.45, 0])
  for (const y of [.69, 2.21]) p.box('frame-rail', steel, [2.26, .06, .19], [0, y, 0])
  p.box('rain-cap', steel, [2.42, .055, .5], [0, 2.32, 0], [.055, 0, 0])
  for (const side of [-1, 1]) {
    p.box('cork-face', cork, [2.07, 1.38, .02], [0, 1.45, side * .08])
    p.box('header', label('РАБОТА / ПРИЁМНАЯ — 9'), [1.94, .22, .008], [0, 2.02, side * .099], [0, side < 0 ? Math.PI : 0, 0])
    for (let i = 0; i < 5; i++) {
      const x = -.77 + (i % 3) * .75, y = i < 3 ? 1.63 : 1.1
      p.box('notice-paper', paper, [.48, .41, .008], [x, y, side * .1], [0, 0, (i - 2) * .018])
      p.cylinder('notice-pin', steel, .012, .008, [x, y + .17, side * .113], [Math.PI / 2, 0, 0])
      for (let line = 0; line < 5; line++) p.box('printed-line', ink, [line === 0 ? .27 : .32 - (line % 3) * .05, .008, .003], [x, y + .105 - line * .045, side * .107])
    }
  }
  const light = p.box('job-signal', signal, [.07, .07, .028], [.97, 2.03, .114])
  batchStaticAssembly(p.g, new Set([light]))
  return { g: p.g, size: [2.44, 2.37, .54], light }
}
