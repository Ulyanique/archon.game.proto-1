// Обслуживаемые напольные аппараты: фасад +Z, основание Y=0, размеры в метрах.
// Типовые прототипы: автомат баночных напитков и перевязочная станция с отсосом.
import * as THREE from 'three'
import { Parts, label, batchStaticAssembly } from './assemblies'
import { finishMaterial } from './finishes'
import { wearPatch } from './weathering'
import { mat } from './materials'

const stainless = new THREE.MeshStandardMaterial({ color: '#8f9c98', metalness: .72, roughness: .35 })
const indicator = new THREE.MeshStandardMaterial({ color: '#9ad9ba', emissive: '#5aaf83', emissiveIntensity: .8 })

function feet(p: Parts, x: number, z: number) {
  for (const xx of [-x, x]) for (const zz of [-z, z]) {
    p.cylinder('levelling-foot', mat('rubber'), .04, .05, [xx, .035, zz])
    p.cylinder('foot-stem', stainless, .018, .06, [xx, .075, zz])
  }
}
function screws(p: Parts, x: number, ys: number[], z: number) {
  for (const xx of [-x, x]) for (const y of ys) {
    p.cylinder('fastener', stainless, .009, .005, [xx, y, z], [Math.PI / 2, 0, 0])
    p.box('screw-slot', mat('dark'), [.011, .002, .001], [xx, y, z + .003])
  }
}
export type DetailedDevice = 'vending' | 'medstation'
export function detailedDevice(dev: DetailedDevice) {
  const p = new Parts()
  const paint = finishMaterial('paintedSteel', '#873c32'), cream = finishMaterial('paintedSteel', '#c7c8b2'), green = finishMaterial('paintedSteel', '#456e61')
  let lamp: THREE.Mesh
  if (dev === 'vending') {
    feet(p, .36, .3)
    p.round('insulated-cabinet', paint, [.94, 1.77, .8], [0, .985, -.025], .035)
    p.round('front-door', cream, [.89, 1.66, .045], [0, 1, .39])
    for (const x of [-.445, .445]) p.box('door-gasket', mat('rubber'), [.012, 1.62, .018], [x, 1, .416])
    p.box('brand-panel', label('ВОЛЬТ / VOLT'), [.76, .19, .008], [0, 1.69, .418])
    p.round('display-recess', mat('dark'), [.55, .83, .02], [-.105, 1.12, .424])
    for (let row = 0; row < 3; row++) {
      p.box('display-shelf', stainless, [.5, .018, .15], [-.105, .78 + row * .25, .43])
      for (let col = 0; col < 3; col++) {
        const x = -.27 + col * .16, y = .87 + row * .25
        p.cylinder('drink-can', row % 2 ? green : paint, .046, .16, [x, y, .425])
        p.cylinder('can-lid', stainless, .047, .008, [x, y + .081, .425])
        p.box('can-label', cream, [.055, .045, .004], [x, y, .47])
      }
    }
    p.box('display-glass', mat('glass'), [.52, .8, .009], [-.105, 1.12, .487])
    for (let i = 0; i < 3; i++) {
      p.round('selection-button', green, [.12, .11, .024], [.285, 1.4 - i * .21, .43], .012)
      p.box('selection-label', cream, [.07, .016, .004], [.285, 1.4 - i * .21, .445])
    }
    p.box('coin-slot-surround', stainless, [.14, .12, .013], [.285, .78, .431])
    p.box('coin-slot', mat('dark'), [.055, .006, .008], [.285, .8, .442])
    p.cylinder('coin-return', stainless, .025, .02, [.285, .75, .45], [Math.PI / 2, 0, 0])
    p.round('delivery-surround', stainless, [.69, .2, .035], [0, .52, .433], .015)
    p.box('delivery-opening', mat('dark'), [.61, .13, .012], [0, .53, .454])
    p.box('delivery-flap', green, [.59, .085, .012], [0, .55, .468], [.18, 0, 0])
    for (let i = 0; i < 7; i++) p.box('compressor-louvre', mat('dark'), [.64, .009, .01], [0, .19 + i * .023, .422])
    for (const y of [.4, 1.5]) p.cylinder('service-hinge', stainless, .015, .09, [-.45, y, .42])
    p.cylinder('service-lock', stainless, .018, .012, [.4, .62, .43], [Math.PI / 2, 0, 0])
    lamp = p.box('ready-indicator', indicator, [.05, .018, .008], [.285, 1.52, .444])
    screws(p, .4, [.13, 1.8], .421)
    // Контактный износ: низ сервисной дверцы и кромки, не случайная ржавчина на витрине.
    for (const x of [-.43,.43]) p.g.add(wearPatch('paintChip',.025,1.25,[x,.9,.419],[],0))
    p.g.add(wearPatch('shoe',.48,.11,[0,.4,.421]))
    p.g.add(wearPatch('rust',.065,.2,[-.443,.34,.43],[],2))

  } else {
    feet(p, .32, .21)
    p.round('medical-pedestal', green, [.82, .87, .5], [0, .52, -.025])
    p.round('medical-upper-cabinet', cream, [.86, .65, .48], [0, 1.27, -.04], .035)
    p.box('service-door', cream, [.7, .59, .024], [0, .54, .24])
    for (const y of [.4, .62]) p.beam('drawer-pull', stainless, [-.13, y, .277], [.13, y, .277], .012)
    p.box('medical-header', label('+  МЕД / 09'), [.69, .14, .008], [0, 1.48, .207])
    p.round('monitor-bezel', mat('dark'), [.37, .26, .027], [-.14, 1.24, .217], .018)
    lamp = p.box('status-monitor', indicator, [.3, .19, .008], [-.14, 1.24, .236])
    for (let i = 0; i < 6; i++) p.box('monitor-trace', cream, [.014, .02 + (i % 3) * .022, .003], [-.24 + i * .04, 1.24, .242])
    p.cylinder('pressure-gauge', stainless, .07, .025, [.265, 1.27, .218], [Math.PI / 2, 0, 0])
    p.cylinder('gauge-face', cream, .057, .003, [.265, 1.27, .233], [Math.PI / 2, 0, 0])
    p.box('gauge-needle', mat('dark'), [.04, .004, .003], [.277, 1.28, .236], [0, 0, .6])
    p.round('instrument-tray', stainless, [.78, .035, .22], [0, .945, .25], .015)
    for (const x of [-.32, .32]) p.box('tray-lip', stainless, [.014, .04, .2], [x, .97, .25])
    for (const x of [-.2, -.08, .04]) {
      p.cylinder('sterile-bottle', cream, .027, .1, [x, 1.005, .27])
      p.cylinder('bottle-cap', green, .029, .025, [x, 1.067, .27])
    }
    p.beam('hose-bracket', stainless, [.36, 1.1, .02], [.44, 1.1, .02], .015)
    // Шланг сегментами: без отдельного материала/рисования на каждый отрезок.
    for (let i = 0; i < 12; i++) {
      const point = (t: number) => [.46 + Math.sin(t * Math.PI) * .025, 1.1 - Math.sin(t * Math.PI) * .55, .02 + t * .18]
      p.beam('suction-hose', mat('rubber'), point(i / 12), point((i + 1) / 12), .012)
    }
    p.beam('handpiece', stainless, [.46, 1.1, .2], [.46, 1.22, .2], .02)
    screws(p, .36, [.28, .78, 1.54], .253)
    p.g.add(wearPatch('paintChip',.025,.45,[-.33,.52,.254],[],2))
  }
  p.g.name = `device:${dev}`
  batchStaticAssembly(p.g, new Set([lamp]))
  // Габариты охватывают выдачу/полку и рукоятку; центр коллайдера остаётся у основания.
  return { g: p.g, size: (dev === 'vending' ? [ .96, 1.88, 1 ] : [1, 1.62, .76]) as [number, number, number], light: lamp }
}
