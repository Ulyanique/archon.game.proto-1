import * as THREE from 'three'
import { geo } from '../resources'
import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
import { mat } from '../../materials'

const basinGeo = geo('kit:sink:deep-ceramic-basin', () => new THREE.LatheGeometry([
  new THREE.Vector2(0, 0.805), new THREE.Vector2(0.13, 0.805), new THREE.Vector2(0.2, 0.83),
  new THREE.Vector2(0.27, 0.88), new THREE.Vector2(0.32, 0.95), new THREE.Vector2(0.34, 0.985),
  new THREE.Vector2(0.33, 1.005), new THREE.Vector2(0.305, 0.995), new THREE.Vector2(0.285, 0.96),
  new THREE.Vector2(0.25, 0.915), new THREE.Vector2(0.2, 0.875), new THREE.Vector2(0.13, 0.852),
  new THREE.Vector2(0, 0.85),
], 40))

export function buildSink(ctx: KitMeshContext) {
  const { p } = ctx

  // A rounded oval vessel, open and sloping inward to a softly shadowed drain.
  p.add('basin-shell', basinGeo, enamel, [1, 1, 0.72], [0, 0, 0])
  p.cylinder('basin-drain', metal, 0.034, 0.008, [0, 0.855, 0])
  p.ring('basin-drain-rim', metal, 0.042, [0, 0.86, 0], [Math.PI / 2, 0, 0])

  // Compact single-spout mixer with separate, color-marked hot/cold lever handles.
  const spout = [[0, 0.99, -0.17], [0, 1.135, -0.17], [0, 1.17, -0.13], [0, 1.17, -0.065], [0, 1.13, 0.015], [0, 1.075, 0.015]]
  for (let i = 0; i < spout.length - 1; i++) p.beam('faucet-spout-segment', metal, spout[i], spout[i + 1], i < 2 ? 0.014 : 0.012)
  p.cylinder('faucet-aerator', mat('dark'), 0.012, 0.026, [0, 1.074, 0.015], [Math.PI / 2, 0, 0])
  for (const side of [-1, 1]) {
    p.cylinder('tap-escutcheon', metal, 0.029, 0.012, [side * 0.13, 1.005, -0.17])
    p.cylinder('tap-stem', metal, 0.012, 0.035, [side * 0.13, 1.028, -0.17])
    p.round('tap-lever', mat(side < 0 ? 'green' : 'rust'), [0.075, 0.016, 0.025], [side * 0.13, 1.049, -0.17], 0.006)
  }

  // Exposed chrome waste trap beneath the basin and a discreet wall connection.
  p.beam('waste-pipe', metal, [0, 0.81, 0], [0, 0.35, 0], 0.022)
  p.beam('wall-drain', metal, [0, 0.35, 0], [0, 0.35, -0.3], 0.022)
}
