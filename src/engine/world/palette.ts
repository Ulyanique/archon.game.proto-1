import * as THREE from 'three'
export const col = (h: string) => new THREE.Color(h)
export const PAL = {
  day: { top: col('#4d7fa0'), hor: col('#cbb08a'), hemiS: col('#b9c9d4'), hemiG: col('#6b5c42') },
  dusk: { top: col('#463a63'), hor: col('#e8813c'), hemiS: col('#cf9468'), hemiG: col('#3a3028') },
  night: { top: col('#080e18'), hor: col('#18242e'), hemiS: col('#324461'), hemiG: col('#14171a') },
}
