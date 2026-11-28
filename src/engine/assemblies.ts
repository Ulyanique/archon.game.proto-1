// Переиспользуемые сборки из реальных конструктивных деталей. Все размеры в метрах.
// Прототипы: подвес E27 в защитной клетке, напольная CRT-консоль, трубчатая
// больничная койка, секционный радиатор, скамья на стальной раме. Не сканы брендов.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { finishMaterial } from './finishes'
import { mat } from './materials'
import { mulberry } from './noise'
import type { KitKind } from './kit-contract'

const metal = new THREE.MeshStandardMaterial({ color: '#59625e', metalness: .55, roughness: .65 })
const enamel = new THREE.MeshStandardMaterial({ color: '#bcc4af', metalness: .22, roughness: .65 })
const rubbleStone=new THREE.MeshStandardMaterial({color:'#837e6c',roughness:.98});rubbleStone.userData.groundDetail=true
const bark = new THREE.MeshStandardMaterial({ color: '#62513f', roughness: 1 })
const soil = new THREE.MeshStandardMaterial({ color: '#403b28', roughness: 1 })
const linen = new THREE.MeshStandardMaterial({ color: '#9eab99', roughness: 1 })
const light = new THREE.MeshStandardMaterial({ color: '#fff0cd', emissive: '#ffdb9c', emissiveIntensity: 1.2, roughness: .35 })
const screenMat = new THREE.MeshStandardMaterial({ color: '#092b21', emissive: '#4eac7e', emissiveIntensity: .7, roughness: .28 })
const geometry = new Map<string, THREE.BufferGeometry>()
const templates = new Map<string, THREE.Group>()
const geo = (key: string, build: () => THREE.BufferGeometry) => { let g = geometry.get(key); if (!g) { g = build(); geometry.set(key, g) }; return g }
const box = geo('box', () => new THREE.BoxGeometry(1, 1, 1))
const ball = geo('ball', () => new THREE.SphereGeometry(1, 12, 8))
const cyl = geo('cylinder', () => new THREE.CylinderGeometry(1, 1, 1, 12))
const ring = geo('ring', () => new THREE.TorusGeometry(1, .055, 5, 16))

export class Parts {
  g = new THREE.Group()
  add(name: string, geometry: THREE.BufferGeometry, material: THREE.Material, scale: number[], pos: number[], rot: number[] = []) {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name
    mesh.scale.set(scale[0], scale[1], scale[2]); mesh.position.set(pos[0], pos[1], pos[2]); mesh.rotation.set(rot[0] ?? 0, rot[1] ?? 0, rot[2] ?? 0)
    mesh.castShadow = true; mesh.receiveShadow = true; this.g.add(mesh); return mesh
  }
  box(name: string, m: THREE.Material, size: number[], pos: number[], rot: number[] = []) { return this.add(name, box, m, size, pos, rot) }
  round(name: string, m: THREE.Material, size: number[], pos: number[], radius = .025, segments = 2) {
    const key = `round:${size}:${radius}:${segments}`
    return this.add(name, geo(key, () => new RoundedBoxGeometry(size[0], size[1], size[2], segments, radius)), m, [1, 1, 1], pos)
  }
  cylinder(name: string, m: THREE.Material, r: number, h: number, pos: number[], rot: number[] = []) { return this.add(name, cyl, m, [r, h, r], pos, rot) }
  beam(name: string, m: THREE.Material, a: number[], b: number[], radius: number, taper = 1) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), dir = to.clone().sub(from)
    const gg = geo(`taper:${taper}`, () => new THREE.CylinderGeometry(taper, 1, 1, 10))
    const mesh = this.add(name, gg, m, [radius, dir.length(), radius], from.add(to).multiplyScalar(.5).toArray())
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); return mesh
  }
  ring(name: string, m: THREE.Material, radius: number, pos: number[], rot: number[] = []) { return this.add(name, ring, m, [radius, radius, radius], pos, rot) }
}

/** Подвес: розетка, кабель, керамика, резьба E27, колба, отражатель, клетка. */
export function bulbFixture(): THREE.Group {
  if (templates.has('bulb')) return templates.get('bulb')!.clone(true)
  const p = new Parts()
  p.cylinder('ceiling-rose', metal, .11, .035, [0, .21, 0])
  p.cylinder('flex-cable', mat('rubber'), .008, .2, [0, .1, 0])
  p.cylinder('ceramic-holder', enamel, .036, .07, [0, -.03, 0])
  p.cylinder('E27-base', metal, .014, .025, [0, -.075, 0])
  for (let i = 0; i < 4; i++) p.ring('screw-thread', metal, .0145, [0, -.065 - i * .006, 0], [Math.PI / 2, 0, 0])
  p.add('frosted-bulb', ball, light, [.045, .062, .045], [0, -.13, 0])
  const shade = geo('shade', () => new THREE.CylinderGeometry(.075, .2, .1, 24, 1, true))
  p.add('spun-reflector', shade, enamel, [1, 1, 1], [0, -.075, 0])
  for (const y of [-.105, -.24]) p.ring('guard-ring', metal, .11, [0, y, 0], [Math.PI / 2, 0, 0])
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a) * .11, z = Math.sin(a) * .11; p.beam('guard-wire', metal, [x, -.1, z], [x * .7, -.24, z * .7], .004) }
  p.g.name = 'E27-caged-pendant'; templates.set('bulb', p.g); return p.g.clone(true)
}

/** Полноразмерная консоль: эргономика стоящего оператора, фасад +Z. */
export function consoleAssembly() {
  const p = new Parts()
  p.round('plinth', metal, [.78, .09, .62], [0, .055, 0])
  p.round('pedestal', metal, [.57, .87, .44], [0, .5, -.05])
  p.round('CRT-shell', enamel, [.79, .6, .58], [0, 1.18, -.04], .055)
  p.round('bezel', mat('dark'), [.68, .46, .045], [0, 1.2, .272])
  const screen = p.round('CRT-glass', screenMat, [.58, .355, .035], [0, 1.22, .302], .025)
  for (let i = 0; i < 7; i++) p.box('phosphor-line', light, [.18 + (i % 3) * .12, .004, .002], [-.12 + (i % 3) * .06, 1.34 - i * .034, .321])
  p.box('keyboard-tray', metal, [.78, .055, .38], [0, .91, .29], [.12, 0, 0])
  for (let row = 0; row < 4; row++) for (let k = 0; k < 10; k++) p.box('keycap', enamel, [.047, .014, .038], [-.28 + k * .06, .954 - row * .006, .18 + row * .055])
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) p.box('vent-slot', mat('dark'), [.002, .015, .22], [side * .397, 1.04 + i * .033, -.08])
  p.cylinder('power-button', mat('orange'), .025, .018, [.32, 1.02, .29], [Math.PI / 2, 0, 0])
  for (const x of [-.33, .33]) for (const z of [-.24, .24]) p.cylinder('rubber-foot', mat('rubber'), .035, .035, [x, .018, z])
  p.beam('cable', mat('rubber'), [.2, .3, -.28], [.25, .03, -.5], .012)
  p.g.name = 'standing-CRT-console'
  return { g: p.g, screen }
}

let leaves: THREE.Material | undefined
function foliage() {
  if (leaves) return leaves
  const c = document.createElement('canvas'); c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const r = mulberry(671)
  for (let i = 0; i < 58; i++) {
    ctx.fillStyle = ['#677b36', '#788c42', '#4b682e', '#92a45b'][i % 4]
    const x = 12 + r() * 104, y = 10 + r() * 108
    ctx.save(); ctx.translate(x, y); ctx.rotate(r() * Math.PI); ctx.beginPath(); ctx.ellipse(0, 0, 4 + r() * 3, 8 + r() * 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace
  leaves = new THREE.MeshStandardMaterial({ map, alphaTest: .45, side: THREE.DoubleSide, roughness: .95, color: '#b5bf85' })
  return leaves
}
function tree(p: Parts, variant: number, narrow: boolean) {
  const r = mulberry(710 + variant * 53), h = (narrow ? 8 : 6) + r() * 1.7
  p.beam('root-flare', bark, [0, 0, 0], [.07, .6, .06], .32, .65)
  p.beam('trunk', bark, [.07, .5, .06], [.23, h * .8, .04], .21, .26)
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + r(), y = h * (.31 + i * .045), spread = narrow ? .8 + r() * .5 : 1.5 + r() * 1.2
    const tip = [Math.sin(a) * spread, y + 1.1 + r() * .8, Math.cos(a) * spread]
    p.beam('scaffold-branch', bark, [.12, y, .04], tip, .085 - i * .004, .16)
    for (let j = 0; j < 4; j++) {
      const x = tip[0] + (r() - .5) * 1.5, z = tip[2] + (r() - .5) * 1.5, cy = tip[1] + (r() - .4) * .9
      p.beam('twig', bark, tip, [x, cy, z], .018, .2)
      for (let k = 0; k < 3; k++) p.add('leaf-spray', geo('leaf-plane', () => new THREE.PlaneGeometry(1, 1)), foliage(), [1.6, 1.3, 1], [x, cy, z], [(r() - .5) * 2, k * Math.PI / 3 + a, (r() - .5)])
    }
  }
}
const labelMaterials = new Map<string, THREE.Material>()
export function label(text: string) {
  let m = labelMaterials.get(text); if (m) return m
  const c = document.createElement('canvas'); c.width = 512; c.height = 128
  const ctx = c.getContext('2d')!; ctx.fillStyle = '#23362e'; ctx.fillRect(0, 0, 512, 128)
  ctx.strokeStyle = '#c4bd93'; ctx.lineWidth = 4; ctx.strokeRect(8, 8, 496, 112)
  ctx.fillStyle = '#e6dfc0'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 67, 470)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace
  m = new THREE.MeshStandardMaterial({ map, roughness: .75 }); labelMaterials.set(text, m); return m
}

/** Разделяем неизменяемые геометрии/материалы; каждый вызов возвращает свою иерархию. */
export function kitMesh(kind: KitKind, variant = 0): THREE.Group {
  variant = Math.abs(Math.floor(variant)) % 4
  const key = `${kind}:${variant}`
  if (templates.has(key)) return templates.get(key)!.clone(true)
  const p = new Parts(), wood = mat('wood'), dark = mat('dark')
  if (kind === 'tree' || kind === 'poplar') tree(p, variant, kind === 'poplar')
  else if (kind.startsWith('sign-')) {
    const text = ({ 'sign-workshop': 'МАСТЕРСКАЯ / ТГ-9', 'sign-clinic': '+  МЕДПУНКТ', 'sign-admin': 'РЕГИСТРАЦИЯ / 09', 'sign-market': 'ОБМЕН И ПРИПАСЫ', 'sign-bar': 'ДНО БОЧКИ', 'sign-gate': 'ПРИЁМНАЯ — 9' } as Record<string, string>)[kind] ?? kind
    p.box('enamel-sign', metal, [2.8, .7, .07], [0, 0, 0])
    p.box('lettering', label(text), [2.72, .62, .005], [0, 0, .04])
    for (const x of [-1.3, 1.3]) p.cylinder('sign-bolt', enamel, .02, .016, [x, .26, .048], [Math.PI / 2, 0, 0])
  } else switch (kind) {
    case 'civicBench': {
      const concrete = finishMaterial('castConcrete'), steel = finishMaterial('paintedSteel', '#4d6157')
      for (const x of [-.83, .83]) {
        p.round('precast-foot', concrete, [.3, .43, .64], [x, .215, 0], .025, 1)
        p.box('seat-bracket', steel, [.4, .035, .58], [x, .438, 0])
        p.box('back-stay', steel, [.045, .73, .05], [x, .67, -.3], [-.12, 0, 0])
        for (const z of [-.22, .22]) p.cylinder('anchor-bolt', metal, .018, .016, [x, .465, z])
        p.beam('arm-post', steel, [x, .47, .17], [x, .71, .17], .02)
        p.round('arm-rest', wood, [.09, .045, .53], [x, .73, -.03], .018, 1)
      }
      for (let i = 0; i < 5; i++) p.round('seat-board', wood, [2.18, .055, .105], [0, .482, -.24 + i * .12], .009, 1)
      for (let i = 0; i < 3; i++) p.round('back-board', wood, [2.18, .13, .055], [0, .69 + i * .15, -.32 - i * .018], .009, 1)
      break
    }
    case 'drainChannel':
      p.box('drain-recess', dark, [2.1, .012, .2], [0, .017, 0])
      for (const z of [-.1, .1]) p.box('drain-frame', metal, [2.16, .025, .025], [0, .024, z])
      for (let i = 0; i < 36; i++) p.box('grate-bar', metal, [.022, .018, .18], [-1.025 + i * .0585, .029, 0])
      break
    case 'pallet':
      for(const x of [-.54,0,.54])p.box('pallet-runner',wood,[.11,.09,.88],[x,.055,0])
      for(let i=0;i<6;i++)p.box('pallet-deck-board',wood,[1.3,.035,.13],[0,.122,-.375+i*.15])
      for(const x of [-.54,.54])for(const z of [-.37,.37])p.cylinder('pallet-nail',metal,.008,.004,[x,.142,z])
      break
    case 'roadsideRubble': {
      const r=mulberry(517+variant)
      const stone=geo('aggregate-stone',()=>new THREE.IcosahedronGeometry(1,0))
      for(let i=0;i<19;i++){
        const radius=.02+r()*.045
        p.add('aggregate-stone',stone,rubbleStone,[radius,radius*.5,radius*.75],[(r()-.5)*.7,radius*.3,(r()-.5)*2],[r(),r()*6,r()])
      }
      break
    }
    case 'workbench': {
      const coating=finishMaterial('paintedSteel','#687b70')
      p.box('hardwood-worktop',wood,[2.25,.09,.85],[0,.94,0])
      for(const x of [-.97,.97])for(const z of [-.32,.32]){
        p.box('bench-angle-leg',coating,[.055,.9,.055],[x,.45,z]);p.box('bench-foot',metal,[.14,.02,.14],[x,.02,z])
      }
      for(const z of [-.32,.32])p.box('bench-stretcher',coating,[2,.055,.04],[0,.22,z])
      p.box('undershelf',coating,[1.9,.035,.6],[0,.25,0])
      p.box('tool-board',coating,[2.2,.95,.035],[0,1.52,-.4])
      for(let row=0;row<7;row++)for(let col=0;col<16;col++)p.box('peg-hole',dark,[.012,.012,.003],[-1+col*.13,1.14+row*.12,-.379])
      for(let i=0;i<5;i++){
        const x=-.85+i*.19
        p.beam('spanner-shaft',metal,[x,1.34,-.35],[x,1.65+(i%2)*.08,-.35],.012)
        p.ring('spanner-ring',metal,.032,[x,1.67+(i%2)*.08,-.35])
        p.box('tool-hook',metal,[.035,.012,.06],[x,1.69,-.37])
      }
      p.beam('hammer-handle',wood,[.3,1.33,-.34],[.3,1.68,-.34],.019)
      p.box('hammer-head',metal,[.19,.07,.06],[.3,1.7,-.34])
      for(const x of [.57,.74,.91]){p.cylinder('driver-handle',mat('rubber'),.024,.13,[x,1.54,-.34]);p.beam('driver-shaft',metal,[x,1.6,-.34],[x,1.78,-.34],.007)}
      p.cylinder('vise-base',metal,.13,.045,[.67,1.01,.25])
      p.box('vise-body',metal,[.22,.13,.2],[.67,1.09,.28])
      for(const z of [.22,.43])p.box('vise-jaw',metal,[.26,.095,.045],[.67,1.17,z])
      p.beam('vise-screw',metal,[.67,1.08,.25],[.67,1.08,.5],.018)
      p.beam('vise-tommy-bar',metal,[.55,1.08,.5],[.8,1.08,.5],.008)
      p.box('repair-mat',mat('rubber'),[.64,.008,.42],[-.4,.99,.03])
      for(let i=0;i<5;i++)p.cylinder('loose-bolt',metal,.012,.045,[-.57+i*.06,1.01,.13],[0,0,Math.PI/2])
      p.box('bench-label',label('ИНСТРУМЕНТ / 09'),[.6,.13,.005],[-.6,.88,.43]);break
    }
    case 'partsBin':
      p.box('bin-bottom',metal,[.65,.035,.6],[0,.025,0])
      for(const x of [-.31,.31])p.box('bin-side',metal,[.035,.3,.6],[x,.18,0])
      for(const z of [-.28,.28])p.box('bin-end',metal,[.65,.3,.035],[0,.18,z])
      for(let i=0;i<12;i++)p.cylinder('stored-bearing',dark,.045,.035,[-.22+(i%4)*.14,.08+Math.floor(i/4)*.025,-.16+Math.floor(i/4)*.15],[Math.PI/2,0,i*.2]);break
    case 'flue': {
      const pipe=finishMaterial('paintedSteel','#68716b')
      p.cylinder('flue-riser',pipe,.056,3.3,[0,1.65,0])
      for(const y of [.3,1.6,2.8]){
        p.ring('flue-clamp',metal,.063,[0,y,0],[Math.PI/2,0,0])
      }
      p.box('roof-flashing',pipe,[.36,.025,.36],[0,2.86,0],[0,0,-.144])
      p.cylinder('flashing-collar',pipe,.115,.14,[0,2.9,0])
      p.cylinder('flue-weather-cap',metal,.12,.035,[0,3.4,0])
      for(const x of [-.07,.07])p.beam('cap-strut',metal,[x,3.28,0],[x,3.4,0],.007)
      break
    }
    case 'cableTray':
      for(const z of [-.14,.14])p.box('tray-side',metal,[3,.09,.025],[0,0,z])
      for(let i=0;i<13;i++)p.box('tray-rung',metal,[.025,.025,.28],[-1.43+i*.24,-.025,0])
      for(const z of [-.07,0,.07])p.beam('power-cable',dark,[-1.5,.025,z],[1.5,.025,z],.013)
      for(const x of [-1.1,1.1]){
        p.beam('tray-wall-bracket',metal,[x,-.07,.14],[x,-.07,-.5],.018)
        p.beam('tray-brace',metal,[x,-.07,0],[x,-.32,-.5],.012)
        p.box('tray-backplate',metal,[.1,.38,.025],[x,-.15,-.5])
      }
      break
    case 'supplyStack':
      for(const y of [.08,.48,.89])p.box('crate-batten',wood,[1.2,.06,.8],[0,y,0])
      for(const x of [-.56,.56])for(const z of [-.36,.36])p.box('crate-stile',wood,[.07,.9,.07],[x,.47,z])
      for(let i=0;i<6;i++)for(const z of [-.38,.38])p.box('crate-plank',wood,[.18,.8,.035],[-.5+i*.2,.48,z])
      p.box('supply-label',label('ПРИПАСЫ / 09'),[.7,.18,.008],[0,.61,-.405],[0,Math.PI,0]);break
    case 'medicalCabinet':
      p.box('cabinet-back', enamel, [1.1, 1.7, .04], [0, .95, -.21])
      for (const x of [-.53, .53]) p.box('cabinet-side', enamel, [.04, 1.7, .46], [x, .95, 0])
      for (const y of [.12, .75, 1.25, 1.79]) p.box('cabinet-shelf', enamel, [1.1, .035, .46], [0, y, 0])
      for (const x of [-.45, .45]) for (const z of [-.15, .15]) p.cylinder('cabinet-foot', metal, .025, .14, [x, .07, z])
      for (const x of [-.27, .27]) {
        p.box('lower-door', enamel, [.515, .56, .025], [x, .44, .238])
        p.box('glass-door', mat('glass'), [.485, .93, .014], [x, 1.27, .238])
        for (const edge of [-.255, .255]) p.box('door-stile', metal, [.025, 1, .028], [x + edge, 1.27, .24])
        for (const y of [.78, 1.76]) p.box('door-rail', metal, [.53, .025, .028], [x, y, .24])
        p.beam('cabinet-handle', metal, [x * .2, 1.1, .28], [x * .2, 1.27, .28], .01)
      }
      for (const y of [.84, 1.34]) for (let i = 0; i < 6; i++) {
        p.cylinder('medicine-bottle', i % 2 ? enamel : metal, .04, .13, [-.4 + i * .16, y, .03])
        p.cylinder('medicine-cap', dark, .042, .02, [-.4 + i * .16, y + .073, .03])
      }
      break
    case 'waitingCanopy': {
      const coating = finishMaterial('paintedSteel', '#82958a'), roof = finishMaterial('paintedSteel', '#bec5b5')
      for (const x of [-2.05, 2.05]) for (const z of [-.8, .8]) {
        p.box('canopy-post', coating, [.08, 2.7, .08], [x, 1.35, z])
        p.box('base-plate', metal, [.2, .02, .2], [x, .02, z])
        for (const dx of [-.065, .065]) p.cylinder('anchor-bolt', enamel, .012, .04, [x + dx, .04, z])
        p.beam('knee-brace', metal, [x, 2.2, z], [x - Math.sign(x) * .4, 2.65, z], .018)
      }
      for (const z of [-.8, .8]) p.box('canopy-purlin', coating, [4.4, .12, .06], [0, 2.67, z])
      // Поликарбонатный лист с уклоном и частыми рёбрами, не массивная плита.
      p.box('canopy-sheet', roof, [4.55, .025, 2.1], [0, 2.77, 0], [-.06, 0, 0])
      for (let i = 0; i < 18; i++) p.box('sheet-rib', metal, [.014, .015, 2.1], [-2.13 + i * .25, 2.79, 0], [-.06, 0, 0])
      p.beam('drip-edge', metal, [-2.3, 2.69, -1.05], [2.3, 2.69, -1.05], .025)
      p.box('waiting-sign', label('ОЖИДАНИЕ / 09'), [1.65, .3, .025], [0, 2.48, 1.065]); break
    }
    case 'wallVent': {
      p.round('condenser-case', enamel, [1.25, .62, .38], [0, 0, .1])
      for (const x of [-.34, .34]) {
        p.cylinder('fan-recess', dark, .235, .012, [x, 0, .3], [Math.PI / 2, 0, 0])
        for (let j = 0; j < 4; j++) {
          const a = j * Math.PI / 2
          p.box('fan-blade', metal, [.08, .29, .012], [x + Math.sin(a) * .07, Math.cos(a) * .07, .315], [0, 0, -a + .4])
        }
        for (const r of [.09, .16, .23]) p.ring('fan-grille', metal, r, [x, 0, .34])
        for (const d of [-.12, .12]) p.beam('grille-strut', metal, [x + d, -.2, .34], [x + d, .2, .34], .004)
        p.cylinder('fan-hub', enamel, .038, .035, [x, 0, .345], [Math.PI / 2, 0, 0])
        p.beam('wall-bracket', metal, [x, -.35, -.1], [x, -.35, .32], .025)
      }
      p.beam('insulated-line', dark, [.6, -.1, -.07], [.73, -.1, -.07], .025)
      p.beam('pipe-riser', dark, [.73, -.1, -.07], [.73, -.9, -.07], .025)
      p.box('rating-plate', label('ТЕХ / 09'), [.2, .07, .005], [0, -.23, .3]); break
    }
    case 'utilityBox':
      p.round('junction-cabinet', metal, [.34, .46, .13], [0, 0, .02])
      p.box('cabinet-door', enamel, [.3, .41, .018], [0, 0, .098])
      p.box('electrical-warning', label('!  220'), [.18, .09, .006], [0, .07, .111])
      p.cylinder('cabinet-latch', metal, .014, .018, [.1, -.09, .12], [Math.PI / 2, 0, 0])
      for (const x of [-.09, .09]) { p.cylinder('cable-gland', metal, .025, .05, [x, -.25, .015]); p.beam('conduit', dark, [x, -.27, .015], [x, -1.45, .015], .015) }
      break
    case 'streetLamp': {
      p.cylinder('pole-flange', metal, .18, .06, [0, .05, 0]); p.cylinder('tapered-pole', metal, .065, 4.3, [0, 2.18, 0])
      p.beam('outreach-arm', metal, [0, 4.32, 0], [.42, 4.32, 0], .035)
      for (const x of [-.11, .11]) for (const z of [-.11, .11]) p.cylinder('anchor-bolt', metal, .016, .07, [x, .08, z])
      const fixture = bulbFixture(); fixture.position.set(.42, 4.14, 0); p.g.add(fixture); break
    }
    case 'marketStall': {
      for (const x of [-3, 3]) for (const z of [-1.4, 1.4]) p.beam('timber-post', wood, [x, 0, z], [x, 3.25, z], .07)
      for (const z of [-1.4, 1.4]) p.beam('cross-beam', wood, [-3.1, 3.1, z], [3.1, 3.1, z], .07)
      for (let i = 0; i < 8; i++) {
        const gg = geo(`tarp:${i}`, () => {
          const g = new THREE.PlaneGeometry(.83, 3.8, 2, 12), pos = g.attributes.position
          for (let v = 0; v < pos.count; v++) { const z = pos.getY(v); pos.setXYZ(v, pos.getX(v), 3.3 - Math.abs(z) * .2 - .07 * Math.sin(z * 2), z) }
          g.computeVertexNormals(); return g
        })
        p.add('canvas-awning', gg, i % 2 ? mat('cloth') : mat('green'), [1, 1, 1], [-2.9 + i * .83, 0, 0])
      }
      p.box('counter-top', wood, [5.8, .09, 1], [0, 1.1, 1.25])
      for (let i = 0; i < 15; i++) p.box('counter-board', wood, [.36, 1, .06], [-2.65 + i * .38, .55, 1.72])
      for (let i = 0; i < 12; i++) p.add('stored-produce', ball, i % 3 ? soil : linen, [.1, .07, .12], [-1.9 + (i % 4) * .17, 1.23 + Math.floor(i / 4) * .08, 1.3])
      for (let i = 0; i < 5; i++) { p.cylinder('bottle-body', enamel, .05, .18, [.7 + i * .16, 1.23, 1.35]); p.cylinder('bottle-neck', metal, .022, .07, [.7 + i * .16, 1.35, 1.35]) }
      break
    }
    case 'downpipe':
      p.cylinder('rainwater-pipe', metal, .045, 3.4, [0, 1.7, 0]);
      for (const y of [.5, 2.5]) p.ring('pipe-clamp', enamel, .05, [0, y, 0], [Math.PI / 2, 0, 0]);
      p.beam('outlet', metal, [0, .12, 0], [0, .07, .3], .045); break
    case 'bulkhead': p.g.add(bulbFixture()); break
    case 'window':
      for (const x of [-.7, .7]) p.box('jamb', enamel, [.06, 1.25, .14], [x, 0, 0])
      for (const y of [-.62, .62]) p.box('rail', enamel, [1.46, .06, .14], [0, y, 0])
      p.box('mullion', enamel, [.04, 1.2, .12], [0, 0, .01]); p.box('sill', mat('concrete'), [1.65, .09, .38], [0, -.68, .08])
      // Прозрачное стекло в настоящем проёме; его тонкая коллизия задана в kit-contract.
      p.box('glazing', mat('glass'), [1.34, 1.13, .012], [0, 0, -.01]); break
    case 'bench':
      for (let i = 0; i < 5; i++) p.box('seat-slat', wood, [1.8, .045, .085], [0, .48, -.2 + i * .1])
      for (let i = 0; i < 4; i++) p.box('back-slat', wood, [1.8, .1, .04], [0, .66 + i * .12, -.25], [-.12, 0, 0])
      for (const x of [-.65, .65]) { for (const z of [-.2, .2]) p.beam('frame-leg', metal, [x, .02, z], [x, .47, z], .026); p.beam('back-upright', metal, [x, .1, -.23], [x, 1.08, -.31], .026) }; break
    case 'planter':
      p.box('soil', soil, [1.35, .25, 1.35], [0, .17, 0])
      for (const x of [-.72, .72]) p.box('bed-wall', wood, [.09, .42, 1.5], [x, .21, 0])
      for (const z of [-.72, .72]) p.box('bed-wall', wood, [1.5, .42, .09], [0, .21, z])
      for (let i = 0; i < 7; i++) p.add('herbs', ball, foliage(), [.2, .25, .2], [Math.sin(i * 2.4) * .45, .43, Math.cos(i * 2.4) * .45]); break
    case 'medicalBed':
      p.round('mattress', linen, [.85, .16, 1.92], [0, .63, 0], .06)
      p.round('pillow', enamel, [.65, .12, .36], [0, .77, -.65], .055)
      for (const x of [-.45, .45]) for (const z of [-.98, .98]) { p.cylinder('bed-post', metal, .025, .8, [x, .47, z]); p.cylinder('castor', dark, .065, .045, [x, .07, z], [0, 0, Math.PI / 2]) }
      for (const z of [-.98, .98]) { p.beam('end-rail', metal, [-.45, .88, z], [.45, .88, z], .025); for (const x of [-.3, 0, .3]) p.beam('end-spindle', metal, [x, .56, z], [x, .88, z], .012) }
      p.box('blanket', mat('cloth'), [.88, .07, .9], [0, .75, .4]); break
    case 'sink':
      p.round('basin', enamel, [.7, .16, .5], [0, .9, 0], .06); p.round('bowl-shadow', dark, [.48, .015, .29], [0, .985, .01], .055)
      p.beam('supply-pipe', metal, [.18, 0, -.17], [.18, 1.12, -.17], .018); p.beam('spout', metal, [.18, 1.12, -.17], [.18, 1.12, .05], .018)
      p.beam('waste-pipe', metal, [0, .82, 0], [0, .35, 0], .035); p.beam('wall-drain', metal, [0, .35, 0], [0, .35, -.3], .035); break
    case 'radiator':
      for (let i = 0; i < 10; i++) p.round('cast-section', enamel, [.075, .6, .14], [-.5 + i * .11, .4, 0])
      for (const y of [.16, .62]) p.beam('manifold', metal, [-.63, y, 0], [.63, y, 0], .025)
      p.cylinder('valve-wheel', mat('orange'), .05, .025, [.64, .71, 0]); break
    case 'bin':
      p.cylinder('bin-body', metal, .3, .82, [0, .42, 0]); p.ring('rim', enamel, .3, [0, .85, 0], [Math.PI / 2, 0, 0]); p.cylinder('dark-opening', dark, .27, .005, [0, .855, 0]);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.beam('rib', enamel, [.3 * Math.sin(a), .08, .3 * Math.cos(a)], [.3 * Math.sin(a), .81, .3 * Math.cos(a)], .008) }; break
    case 'litter': {
      const r = mulberry(99 + variant)
      for (let i = 0; i < 12; i++) {
        const x = (r() - .5) * 1.6, z = (r() - .5) * 1.2
        if (i % 3) p.box('paper-scrap', linen, [.08 + r() * .14, .005, .12], [x, .012 + r() * .016, z], [r() * .1, r() * 6, 0])
        else p.cylinder('discarded-can', metal, .04, .1, [x, .045, z], [Math.PI / 2, r() * 6, .2])
      }; break
    }
  }
  p.g.name = `kit:${kind}`; templates.set(key, p.g); return p.g.clone(true)
}

export function humanDoorLeaf(w: number, h: number) {
  const p = new Parts()
  // Четыре части полотна вокруг сквозного выреза, а не стекло поверх стали.
  const ow = w * .5, bottom = h * .61, top = h * .85
  for (const side of [-1, 1]) p.box('steel-leaf', enamel, [(w - ow) / 2, h, .065], [side * (w + ow) / 4, h / 2, 0])
  p.box('steel-leaf-bottom', enamel, [ow, bottom, .065], [0, bottom / 2, 0])
  p.box('steel-leaf-top', enamel, [ow, h - top, .065], [0, (h + top) / 2, 0])
  p.box('inset-lower-panel', metal, [w - .18, h * .4, .018], [0, h * .28, .045])
  for (const x of [-ow / 2, ow / 2]) p.box('vision-frame', metal, [.025, top - bottom + .025, .085], [x, (top + bottom) / 2, 0])
  for (const y of [bottom, top]) p.box('vision-frame', metal, [ow + .025, .025, .085], [0, y, 0])
  p.box('wired-glass', mat('glass'), [ow - .02, top - bottom - .02, .012], [0, (top + bottom) / 2, 0])
  for (let i = 1; i < 4; i++) p.box('glass-wire', metal, [.002, top - bottom - .025, .002], [-ow / 2 + i * ow / 4, (top + bottom) / 2, .008])
  for (const z of [-.09, .09]) p.beam('pull-handle', metal, [w * .3, .9, z], [w * .3, 1.13, z], .014)
  for (const y of [.25, h / 2, h - .25]) p.cylinder('barrel-hinge', metal, .025, .11, [-w / 2, y, 0])
  p.box('kick-plate', metal, [w - .08, .18, .012], [0, .13, .046]); return p.g
}

/** Вызывать до размещения в мире. Неизменяемые части объединяем, экран оставляем живым. */
export function batchStaticAssembly(group: THREE.Group, keep: Set<THREE.Object3D> = new Set()) {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>()
  const parts: THREE.Mesh[] = []
  group.updateMatrixWorld(true)
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || keep.has(o)) return
    parts.push(o)
    const material = o.material as THREE.Material
    const list = buckets.get(material) ?? []; buckets.set(material, list)
    const copy = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    list.push(copy.applyMatrix4(o.matrixWorld))
  })
  group.userData.parts = parts.map((p) => p.name)
  for (const part of parts) { part.removeFromParent(); if (part.userData.ownedAssemblyGeometry) part.geometry.dispose() }
  for (const [material, list] of buckets) {
    const merged = mergeGeometries(list, false); list.forEach((g) => g.dispose())
    if (!merged) throw new Error('Несовместимая геометрия сборки')
    const mesh = new THREE.Mesh(merged, material); mesh.name = 'batched-parts'; mesh.userData.ownedAssemblyGeometry = true
    mesh.castShadow = !material.userData.surfaceOverlay; mesh.receiveShadow = true; if (material.userData.surfaceOverlay) mesh.renderOrder = 1; group.add(mesh)
  }
}
export function disposeAssembly(group: THREE.Object3D) {
  group.traverse((o) => { if (o instanceof THREE.Mesh && o.userData.ownedAssemblyGeometry) o.geometry.dispose() })
}
