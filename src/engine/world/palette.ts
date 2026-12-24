import * as THREE from 'three'
export const col = (h: string) => new THREE.Color(h)
export const PAL = {
  day: { top: col('#2f6ca6'), hor: col('#d2bd98'), hemiS: col('#a9c3dc'), hemiG: col('#77603f') },
  dusk: { top: col('#463a63'), hor: col('#e8813c'), hemiS: col('#cf9468'), hemiG: col('#3a3028') },
  night: { top: col('#080e18'), hor: col('#18242e'), hemiS: col('#324461'), hemiG: col('#14171a') },
}
