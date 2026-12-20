import * as THREE from 'three'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { geo } from '../../assemblies/resources'
import { enamel, linen, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

const toiletPedestalGeo = geo('home:toilet-pedestal-ceramic', () => new THREE.LatheGeometry([
  new THREE.Vector2(0.13, 0.012), new THREE.Vector2(0.135, 0.055), new THREE.Vector2(0.105, 0.22),
  new THREE.Vector2(0.09, 0.34), new THREE.Vector2(0.085, 0.39),
], 32))
const toiletBowlGeo = geo('home:toilet-bowl-ceramic', () => new THREE.LatheGeometry([
  new THREE.Vector2(0.09, 0.25), new THREE.Vector2(0.125, 0.29), new THREE.Vector2(0.17, 0.37),
  new THREE.Vector2(0.205, 0.45), new THREE.Vector2(0.22, 0.485), new THREE.Vector2(0.215, 0.5),
  new THREE.Vector2(0.19, 0.49), new THREE.Vector2(0.17, 0.45), new THREE.Vector2(0.145, 0.39),
  new THREE.Vector2(0.115, 0.34), new THREE.Vector2(0.08, 0.315),
], 40))
const toiletSeatGeo = geo('home:toilet-seat-ring', () => new THREE.TorusGeometry(1, 0.055, 8, 40))
const toiletWaterGeo = geo('home:toilet-water-surface', () => new THREE.CircleGeometry(0.078, 32))
const toiletWaterMat = new THREE.MeshStandardMaterial({ color: '#78928c', roughness: 0.24, metalness: 0.02 })

function pleatedShowerCurtain() {
  return geo('home:pleated-shower-curtain', () => {
    const columns = 20, rows = 18, width = 0.38, height = 1.92
    const positions: number[] = [], uvs: number[] = [], indices: number[] = []
    for (let row = 0; row <= rows; row++) {
      const v = row / rows
      for (let col = 0; col <= columns; col++) {
        const u = col / columns
        const x = (u - 0.5) * width
        const folds = Math.cos(u * Math.PI * 10) * 0.018
        const billow = Math.sin(v * Math.PI) * 0.012
        const hem = row === 0 ? Math.cos(u * Math.PI * 10) * 0.008 : 0
        positions.push(x, v * height + hem, folds + billow)
        uvs.push(u, v)
      }
    }
    for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col, b = a + 1, c = a + columns + 1, d = c + 1
      indices.push(a, b, d, a, d, c)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return geometry
  })
}

/** Внутреннее оснащение Санузла Квартиры №3: стояк и разводка труб, унитаз, душ со шлангом/полочкой/трапиком, зеркало и быт. */
export function buildBathroomFixtures() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // 1) Общедомовой стояк ХВС/ГВС и канализации от пола до потолка в северо-западном углу (-0.95, -1.12) + хомуты и разводка
  p.cylinder('sewer-riser', dark, 0.055, 3.16, [-0.95, 1.58, -1.12])
  p.cylinder('sewer-socket-mid', dark, 0.068, 0.09, [-0.95, 0.26, -1.12])
  p.cylinder('cold-water-riser', metal, 0.022, 3.16, [-0.78, 1.58, -1.16])
  p.cylinder('hot-water-riser', mat('rust'), 0.022, 3.16, [-0.66, 1.58, -1.16])
  for (const cy of [0.65, 1.85, 2.85]) {
    p.box('riser-wall-clamp', dark, [0.42, 0.026, 0.08], [-0.8, cy, -1.19])
  }
  p.cylinder('shutoff-valve-cold', mat('green'), 0.036, 0.02, [-0.78, 1.18, -1.1], [Math.PI / 2, 0, 0])
  p.cylinder('shutoff-valve-hot', mat('orange'), 0.036, 0.02, [-0.66, 1.32, -1.1], [Math.PI / 2, 0, 0])
  // Горизонтальная разводка воды по северной и восточной стенам к бачку унитаза, душу и раковине
  p.beam('pipe-cold-north', metal, [-0.78, 0.54, -1.16], [1.08, 0.54, -1.16], 0.013)
  p.beam('pipe-hot-north', mat('rust'), [-0.66, 0.62, -1.16], [1.08, 0.62, -1.16], 0.013)
  p.beam('pipe-wc-feed', metal, [-0.18, 0.54, -1.16], [-0.18, 0.64, -1.08], 0.01)
  p.beam('pipe-cold-east', metal, [1.08, 0.54, -1.16], [1.08, 0.54, 0.58], 0.013)
  p.beam('pipe-hot-east', mat('rust'), [1.08, 0.62, -1.16], [1.08, 0.62, 0.58], 0.013)
  p.beam('sewer-branch-wc', dark, [-0.95, 0.22, -1.12], [-0.02, 0.22, -1.02], 0.042)
  // Эмалированное хозяйственное ведро в углу под вентилями
  p.beam('utility-bucket', enamel, [-0.84, 0.01, -0.78], [-0.84, 0.26, -0.78], 0.12, 1.18)
  p.ring('bucket-bail', metal, 0.12, [-0.84, 0.26, -0.78], [0.4, 0, 0])

  // 2) Компакт-унитаз: плавно сужающийся пьедестал, полая чаша, вода и отдельное кольцо сиденья.
  p.add('wc-pedestal', toiletPedestalGeo, enamel, [1, 1, 1], [-0.02, 0, -0.88])
  p.add('wc-bowl-shell', toiletBowlGeo, enamel, [1, 1, 1], [-0.02, 0, -0.82])
  p.add('wc-water-surface', toiletWaterGeo, toiletWaterMat, [1, 1, 1], [-0.02, 0.322, -0.82], [-Math.PI / 2, 0, 0])
  p.add('wc-seat-ring', toiletSeatGeo, enamel, [0.176, 0.194, 0.012], [-0.02, 0.503, -0.82], [Math.PI / 2, 0, 0])
  p.box('wc-seat-hinge', metal, [0.12, 0.025, 0.032], [-0.02, 0.5, -1.025])
  p.round('wc-cistern', enamel, [0.38, 0.36, 0.18], [-0.02, 0.62, -1.08], 0.02)
  p.cylinder('wc-flush-btn', metal, 0.024, 0.02, [-0.02, 0.81, -1.08])
  p.box('paper-holder', metal, [0.12, 0.08, 0.09], [-0.34, 0.64, -0.95])
  p.cylinder('paper-roll', linen, 0.05, 0.1, [-0.34, 0.62, -0.94], [0, 0, Math.PI / 2])
  p.cylinder('wc-brush-cup', enamel, 0.055, 0.15, [0.22, 0.08, -1.04])
  p.beam('wc-brush-handle', metal, [0.22, 0.14, -1.04], [0.22, 0.38, -1.04], 0.008)

  // 3) Угловой душевой поддон с деревянным трапиком, смесителем, гибким шлангом, полочкой и шторкой на кольцах
  p.round('shower-tray', enamel, [0.88, 0.1, 0.88], [0.69, 0.05, -0.8], 0.02)
  p.round('shower-basin', enamel, [0.76, 0.025, 0.76], [0.69, 0.102, -0.8], 0.035, 3)
  for (let i = -2; i <= 2; i++) {
    p.box('duckboard-slat', wood, [0.62, 0.014, 0.06], [0.69, 0.114, -0.8 + i * 0.12])
  }
  p.cylinder('shower-drain', metal, 0.045, 0.01, [0.69, 0.112, -0.8])
  p.cylinder('shower-riser-bar', metal, 0.012, 1.15, [1.08, 1.48, -0.8])
  p.round('shower-mixer', metal, [0.085, 0.065, 0.2], [1.06, 1.05, -0.8], 0.012)
  p.beam('shower-hose-a', metal, [1.05, 1.02, -0.74], [1.04, 0.78, -0.68], 0.008)
  p.beam('shower-hose-b', metal, [1.04, 0.78, -0.68], [1.06, 1.42, -0.76], 0.008)
  p.box('shower-head-arm', metal, [0.24, 0.02, 0.02], [0.96, 2.02, -0.8])
  p.cylinder('shower-head', metal, 0.07, 0.024, [0.84, 2.0, -0.8])
  // Форсунки лейки и отдельные органы управления делают смеситель читаемым вблизи, а не простым набором труб.
  for (const sx of [-0.035, 0, 0.035]) for (const sz of [-0.035, 0, 0.035]) {
    if (sx * sx + sz * sz < 0.0017) p.cylinder('shower-nozzle', dark, 0.004, 0.003, [0.84 + sx, 1.984, -0.8 + sz])
  }
  for (const side of [-1, 1]) {
    p.cylinder('mixer-escutcheon', metal, 0.032, 0.012, [1.06, 1.05, -0.8 + side * 0.075], [Math.PI / 2, 0, 0])
    p.box('mixer-lever', mat(side < 0 ? 'green' : 'rust'), [0.014, 0.065, 0.018], [1.06, 1.105, -0.8 + side * 0.075], [side * 0.12, 0, side * -0.18])
  }
  p.ring('shower-drain-rim', metal, 0.052, [0.69, 0.119, -0.8], [Math.PI / 2, 0, 0])
  for (const offset of [-0.024, 0, 0.024]) {
    p.box('drain-slot', dark, [0.004, 0.002, 0.052], [0.69 + offset, 0.12, -0.8])
  }
  // Угловая полочка с шампунем и гелем
  p.box('shower-caddy', metal, [0.22, 0.024, 0.22], [0.99, 1.32, -1.06])
  p.cylinder('shampoo-bottle', mat('orange'), 0.028, 0.14, [1.01, 1.4, -1.08])
  p.cylinder('soap-bottle', mat('green'), 0.026, 0.11, [0.94, 1.385, -1.02])
  // Карниз, кольца и отодвинутая шторка + коврик у выхода из душа
  p.box('curtain-rod-x', metal, [0.88, 0.018, 0.018], [0.7, 2.08, -0.38])
  p.box('curtain-rod-z', metal, [0.018, 0.018, 0.88], [0.27, 2.08, -0.8])
  for (let i = 0; i < 5; i++) {
    p.ring('curtain-ring', metal, 0.02, [0.3 + i * 0.06, 2.08, -0.38], [0, Math.PI / 2, 0])
  }
  p.add('shower-curtain-pleated', pleatedShowerCurtain(), linen, [1, 1, 1], [0.4, 0.16, -0.38])
  p.round('bath-mat', mat('cloth'), [0.58, 0.014, 0.38], [0.58, 0.008, -0.1], 0.006)

  // 4) Настенное зеркало со светильником, мыльницей, зубными щётками и полотенцем для рук у умывальника
  p.box('bath-mirror-frame', metal, [0.022, 0.6, 0.48], [1.1, 1.38, 0.58])
  p.box('bath-mirror-glass', mat('glass'), [0.01, 0.52, 0.4], [1.086, 1.38, 0.58])
  p.round('mirror-sconce', enamel, [0.06, 0.055, 0.28], [1.06, 1.74, 0.58], 0.018)
  p.box('bath-shelf', mat('glass'), [0.12, 0.014, 0.46], [1.04, 1.05, 0.58])
  p.cylinder('tooth-cup', enamel, 0.032, 0.09, [1.04, 1.1, 0.44])
  p.beam('toothbrush-a', mat('orange'), [1.04, 1.11, 0.44], [1.02, 1.2, 0.42], 0.005)
  p.beam('toothbrush-b', mat('green'), [1.04, 1.11, 0.44], [1.05, 1.19, 0.46], 0.005)
  p.round('soap-dish', enamel, [0.075, 0.018, 0.105], [1.04, 1.065, 0.68], 0.008)
  p.round('soap-bar', mat('orange'), [0.05, 0.022, 0.075], [1.04, 1.08, 0.68], 0.01)
  p.box('hand-towel', linen, [0.035, 0.34, 0.18], [1.07, 0.92, 0.94])

  // 5) Водяной полотенцесушитель с банным полотенцем и вытяжная решётка под потолком
  for (const ry of [1.12, 1.32, 1.52]) {
    p.box('towel-rail', metal, [0.022, 0.022, 0.48], [-1.08, ry, 0.25])
  }
  p.beam('towel-riser-n', metal, [-1.08, 1.08, 0.02], [-1.08, 1.56, 0.02], 0.014)
  p.beam('towel-riser-s', metal, [-1.08, 1.08, 0.48], [-1.08, 1.56, 0.48], 0.014)
  p.round('bath-towel', mat('orange'), [0.045, 0.46, 0.34], [-1.05, 1.06, 0.25], 0.012)
  p.box('bath-exhaust-grille', enamel, [0.24, 0.18, 0.024], [-0.46, 2.55, -1.16])

  batchStaticAssembly(p.g)
  return p.g
}
