import * as THREE from 'three'

/** Доля цвета, которая остаётся у отражённого света в помещении: снизу здесь пол, а не залитый солнцем песок. `lift` — светлый пол возвращает больше земли. */
const KEEP = { sky: 0.45, ground: 0.2, lift: 0.7, outdoors: 0.45 } as const
let inside = 0
const grey = new THREE.Color()
const mute = (color: THREE.Color, keep: number) => {
  const level = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722
  color.lerp(grey.setRGB(level * 1.03, level, level * 0.94), 1 - keep)
}

/**
 * Отражённый свет под крышей: уличная карта окружения гаснет, полусфера теряет цвет песка.
 * Цвета и силу каждый кадр заново ставит атмосфера, поэтому возвращать нечего.
 * Переход плавный: шаг за порог не перекрашивает стену рывком.
 */
export function roomLight({ hemi, scene }: { hemi: Pick<THREE.HemisphereLight, 'color' | 'groundColor'>; scene: Pick<THREE.Scene, 'environmentIntensity'> }, indoor: boolean, dt: number) {
  inside += ((indoor ? 1 : 0) - inside) * (1 - Math.exp(-3 * Math.max(0, dt)))
  if (inside < 0.002) return
  mute(hemi.color, 1 + (KEEP.sky - 1) * inside)
  mute(hemi.groundColor, 1 + (KEEP.ground - 1) * inside)
  hemi.groundColor.multiplyScalar(1 + KEEP.lift * inside)
  scene.environmentIntensity *= 1 + (KEEP.outdoors - 1) * inside
}
