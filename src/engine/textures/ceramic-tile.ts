import * as THREE from 'three'
import { tex } from '../materials/canvas'

/** Repeating 20 × 25 cm ceramic tile sheets with calm, slightly irregular glaze. */
export function createCeramicTileTextures() {
  const columns = 5, rows = 4, grout = 1
  const color = tex(256, (c, s, r) => {
    c.fillStyle = '#a8aaa4'
    c.fillRect(0, 0, s, s)
    const tw = s / columns, th = s / rows
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      const left = Math.round(x * tw) + grout
      const top = Math.round(y * th) + grout
      const right = Math.round((x + 1) * tw) - grout
      const bottom = Math.round((y + 1) * th) - grout
      const shade = Math.round(190 + r() * 21)
      c.fillStyle = `rgb(${shade + 7},${shade + 6},${shade})`
      c.fillRect(left, top, right - left, bottom - top)
      // Glaze variation and a restrained beveled edge; avoid a sterile flat checkerboard.
      c.fillStyle = 'rgba(255,255,255,0.11)'
      c.fillRect(left + 1, top + 1, right - left - 2, 1)
      c.fillRect(left + 1, top + 1, 1, bottom - top - 2)
      c.fillStyle = 'rgba(53,58,54,0.08)'
      c.fillRect(left + 1, bottom - 2, right - left - 2, 1)
      c.fillRect(right - 2, top + 1, 1, bottom - top - 2)
      for (let i = 0; i < 28; i++) {
        c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(75,78,72,0.025)'
        c.fillRect(left + r() * (right - left), top + r() * (bottom - top), 1, 1)
      }
    }
  }, 53, 1)
  const bump = tex(256, (c, s) => {
    c.fillStyle = '#aaaaaa'
    c.fillRect(0, 0, s, s)
    const tw = s / columns, th = s / rows
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      const left = Math.round(x * tw) + grout
      const top = Math.round(y * th) + grout
      const right = Math.round((x + 1) * tw) - grout
      const bottom = Math.round((y + 1) * th) - grout
      c.fillStyle = '#c6c6c6'
      c.fillRect(left, top, right - left, bottom - top)
      c.fillStyle = '#eeeeee'
      c.fillRect(left + 1, top + 1, right - left - 2, 1)
      c.fillRect(left + 1, top + 1, 1, bottom - top - 2)
      c.fillStyle = '#b8b8b8'
      c.fillRect(left + 1, bottom - 2, right - left - 2, 1)
      c.fillRect(right - 2, top + 1, 1, bottom - top - 2)
    }
  }, 54, 1)
  const roughness = tex(256, (c, s) => {
    c.fillStyle = '#c9c9c9'
    c.fillRect(0, 0, s, s)
    const tw = s / columns, th = s / rows
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      c.fillStyle = '#999999'
      c.fillRect(Math.round(x * tw) + grout, Math.round(y * th) + grout, tw - grout * 2, th - grout * 2)
    }
  }, 55, 1)
  bump.colorSpace = THREE.NoColorSpace
  roughness.colorSpace = THREE.NoColorSpace
  return { color, bump, roughness }
}
