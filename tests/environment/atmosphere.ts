import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Atmosphere } from '../../src/engine/world/atmosphere'
import { X } from '../../src/engine/ctx'
import { node, originalRandom, randomCalls, record, seed } from './harness'
export function testAtmosphere() {
  const old = X.renderer
  try {
    X.renderer = undefined as any
    for (const size of [0, 1024, 4096]) {
      seed()
      const scene = new THREE.Scene(),
        a = new Atmosphere(scene, size)
      const snapshot = () => ({
        tree: node(scene),
        fog: [a.fog.color.toArray(), a.fog.density],
        night: a.night,
        elev: a.elev,
        storm: a.storm,
        environmentIntensity: scene.environmentIntensity,
        rng: randomCalls,
        skip: (globalThis as any).__envSkip,
      })
      assert.strictEqual(scene.fog, a.fog)
      assert.strictEqual((a.dome.material as THREE.ShaderMaterial).uniforms, a.uniforms)
      record('atmo:init:' + size, snapshot())
      for (const hour of [0, 6, 9.5, 12, 18, 23])
        for (const rad of [0, 0.7])
          for (const storm of [0, 0.8]) {
            a.storm = storm
            a.update(new THREE.Vector3(12, 3, -45), hour, rad, 0.25)
            record(`atmo:${size}:${hour}:${rad}:${storm}`, snapshot())
          }
      let disposed = 0
      for (const next of [0, 512, 2048, 0]) {
        a.sun.shadow.map = { dispose: () => disposed++ } as any
        a.setShadow(next)
        record('atmo:shadow:' + size + ':' + next + ':' + disposed, {
          size: a.sun.shadow.mapSize.toArray(),
          cast: a.sun.castShadow,
          hasMap: !!a.sun.shadow.map,
          disposed,
        })
      }
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        mesh.geometry?.dispose()
        if (mesh.material) for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose()
      })
    }
  } finally {
    X.renderer = old
    Math.random = originalRandom
  }
}
