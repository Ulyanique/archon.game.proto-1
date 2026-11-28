import * as THREE from 'three'
import { Parts, label } from '../assemblies'
import { mat } from '../materials'
import { wearPatch } from '../weathering'
import { feet, indicator, screws, stainless } from './resources'
export function buildMedstation(p: Parts, _paint: THREE.Material, cream: THREE.Material, green: THREE.Material) {
  let lamp: THREE.Mesh

  feet(p, 0.32, 0.21)
  p.round('medical-pedestal', green, [0.82, 0.87, 0.5], [0, 0.52, -0.025])
  p.round('medical-upper-cabinet', cream, [0.86, 0.65, 0.48], [0, 1.27, -0.04], 0.035)
  p.box('service-door', cream, [0.7, 0.59, 0.024], [0, 0.54, 0.24])
  for (const y of [0.4, 0.62]) p.beam('drawer-pull', stainless, [-0.13, y, 0.277], [0.13, y, 0.277], 0.012)
  p.box('medical-header', label('+  МЕД / 09'), [0.69, 0.14, 0.008], [0, 1.48, 0.207])
  p.round('monitor-bezel', mat('dark'), [0.37, 0.26, 0.027], [-0.14, 1.24, 0.217], 0.018)
  lamp = p.box('status-monitor', indicator, [0.3, 0.19, 0.008], [-0.14, 1.24, 0.236])
  for (let i = 0; i < 6; i++) p.box('monitor-trace', cream, [0.014, 0.02 + (i % 3) * 0.022, 0.003], [-0.24 + i * 0.04, 1.24, 0.242])
  p.cylinder('pressure-gauge', stainless, 0.07, 0.025, [0.265, 1.27, 0.218], [Math.PI / 2, 0, 0])
  p.cylinder('gauge-face', cream, 0.057, 0.003, [0.265, 1.27, 0.233], [Math.PI / 2, 0, 0])
  p.box('gauge-needle', mat('dark'), [0.04, 0.004, 0.003], [0.277, 1.28, 0.236], [0, 0, 0.6])
  p.round('instrument-tray', stainless, [0.78, 0.035, 0.22], [0, 0.945, 0.25], 0.015)
  for (const x of [-0.32, 0.32]) p.box('tray-lip', stainless, [0.014, 0.04, 0.2], [x, 0.97, 0.25])
  for (const x of [-0.2, -0.08, 0.04]) {
    p.cylinder('sterile-bottle', cream, 0.027, 0.1, [x, 1.005, 0.27])
    p.cylinder('bottle-cap', green, 0.029, 0.025, [x, 1.067, 0.27])
  }
  p.beam('hose-bracket', stainless, [0.36, 1.1, 0.02], [0.44, 1.1, 0.02], 0.015)
  // Шланг сегментами: без отдельного материала/рисования на каждый отрезок.
  for (let i = 0; i < 12; i++) {
    const point = (t: number) => [0.46 + Math.sin(t * Math.PI) * 0.025, 1.1 - Math.sin(t * Math.PI) * 0.55, 0.02 + t * 0.18]
    p.beam('suction-hose', mat('rubber'), point(i / 12), point((i + 1) / 12), 0.012)
  }
  p.beam('handpiece', stainless, [0.46, 1.1, 0.2], [0.46, 1.22, 0.2], 0.02)
  screws(p, 0.36, [0.28, 0.78, 1.54], 0.253)
  p.g.add(wearPatch('paintChip', 0.025, 0.45, [-0.33, 0.52, 0.254], [], 2))

  return lamp
}
