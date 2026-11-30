/** Авторский участок карбонатного хребта: карстовая штольня → винтовой уклон → цинковый забой.
 * Метры, мировые координаты. Данные не зависят от чанков/рендера/физики. */
export const MINE = {
  x: 3264,
  z: -390,
  floor: 263.8048958798209,
  entryLength: 150,
  radius: 32,
  turns: 6,
  pitch: 25,
  drift: 45,
} as const
export interface Section {
  x: number
  y: number
  z: number
  nx: number
  nz: number
  half: number
  height: number
  distance: number
  kind: 'cave' | 'mine'
}
export const PROFILE = [
  [-1, 0],
  [1, 0],
  [1, 0.55],
  [0.7, 0.9],
  [0, 1],
  [-0.7, 0.9],
  [-1, 0.55],
] as const
const ease = (t: number) => {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}
const sections: Section[] = []
for (let i = 0; i <= 75; i++) {
  const d = i * 2,
    chamber = Math.sin(Math.PI * Math.max(0, Math.min(1, (d - 60) / 64))),
    blend = ease((d - 124) / 26)
  sections.push({
    // Dissolution chamber follows intersecting joints, rather than a perfectly axial tube.
    // The first 60 m retain the exact prism used by surface clipping.
    x: MINE.x + (d > 60 && d < 124 ? Math.sin(((d - 60) / 64) * Math.PI) * 1.4 : 0),
    y: MINE.floor - d * 0.03,
    z: MINE.z - d,
    nx: 1,
    nz: 0,
    half: (6 + chamber * (3 + 0.5 * Math.sin(d * 0.3))) * (1 - blend) + 2.7 * blend,
    height: (9 + chamber * (3 + Math.sin(d * 0.23))) * (1 - blend) + 4.8 * blend,
    distance: d,
    kind: d < 124 ? 'cave' : 'mine',
  })
}
const steps = MINE.turns * 100,
  circumference = 2 * Math.PI * MINE.radius
for (let i = 1; i <= steps; i++) {
  const a = (i / 100) * 2 * Math.PI
  sections.push({
    x: MINE.x + MINE.radius * (1 - Math.cos(a)),
    z: MINE.z - MINE.entryLength - MINE.radius * Math.sin(a),
    y: MINE.floor - MINE.entryLength * 0.03 - (i / 100) * MINE.pitch,
    nx: Math.cos(a),
    nz: Math.sin(a),
    half: 2.7,
    height: 4.8,
    distance: MINE.entryLength + (i / 100) * circumference,
    kind: 'mine',
  })
}
for (let i = 1; i <= 23; i++) {
  const d = Math.min(MINE.drift, i * 2)
  sections.push({
    x: MINE.x,
    z: MINE.z - MINE.entryLength - d,
    y: MINE.floor - MINE.entryLength * 0.03 - MINE.turns * MINE.pitch - d * 0.03,
    nx: 1,
    nz: 0,
    half: 2.7,
    height: 4.8,
    distance: MINE.entryLength + MINE.turns * circumference + d,
    kind: 'mine',
  })
}
export const mineSections: readonly Section[] = sections
export const mineEnd = sections[sections.length - 1]
export function sectionPoint(s: Section, side: number, up: number): number[] {
  return [s.x + s.nx * side, s.y + up, s.z + s.nz * side]
}
/** Broad phase for scatter/geometry. No procedural props across the entrance. */
export function atMineEntrance(x: number, z: number, pad = 0) {
  return Math.abs(x - MINE.x) < 13 + pad && z < MINE.z + 17 + pad && z > MINE.z - 65 - pad
}
/** Reserved surface footprint: no random salvage piles rolling into the access cut. */
export function aboveMine(x: number, z: number, pad = 0) {
  return x >= MINE.x - 15 - pad && x <= MINE.x + 2 * MINE.radius + 15 + pad && z >= MINE.z - 205 - pad && z <= MINE.z + 17 + pad
}
/** Flat, drained threshold tying the walking floor to the hillside. Does not change the rest of the region. */
export function mineApronHeight(x: number, z: number, ground: number) {
  if (!atMineEntrance(x, z)) return ground
  const across = 1 - ease((Math.abs(x - MINE.x) - 6) / 7)
  const along = ease((MINE.z + 17 - z) / 17) * (1 - ease((MINE.z - 20 - z) / 30))
  return ground + (MINE.floor + (z - MINE.z) * 0.03 - ground) * across * along
}
/** True 3-D containment, not an x/z cave flag (six levels share the same footprint). */
export function mineSectionAt(x: number, y: number, z: number): Section | undefined {
  if (x < MINE.x - 15 || x > MINE.x + 2 * MINE.radius + 12 || z < MINE.z - 205 || z > MINE.z + 2) return
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i],
      b = sections[i + 1],
      dx = b.x - a.x,
      dz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
    const cx = a.x + dx * t,
      cz = a.z + dz * t,
      floor = a.y + (b.y - a.y) * t
    const half = a.half + (b.half - a.half) * t,
      height = a.height + (b.height - a.height) * t
    const side = Math.hypot(x - cx, z - cz) / half,
      up = (y - floor) / height
    if (side <= 1 && up >= -0.015 && up < 1 && (up <= 0.55 || side < (up <= 0.9 ? 1 - ((up - 0.55) * 0.3) / 0.35 : (1 - up) * 7))) return a
  }
}
