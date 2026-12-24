import * as THREE from 'three'
import { WEAPONS } from '../../../game/data'
import { type ActorModel } from '../actor-types'
import { bx, std } from '../primitives'
import { mixHex, Sculpt, tinge, tube } from '../sculpt'
import { weaponBody } from '../weapons/model'
import type { ActorLook } from './looks'
import { actorMaterial } from './materials'
import { sculptArmLink, sculptChassis, sculptForearmLink, sculptSensorHead, sculptShinLink, sculptThighLink } from './parts/chassis'
import { sculptForearm, sculptShin, sculptThigh, sculptTorso, sculptUpperArm, type Outfit } from './parts/clothing'
import { sculptHair, sculptHead, sculptHeadgear, sculptMask, type Headgear } from './parts/face'
import { FIGURE, shoulderWidth, wardrobe } from './parts/figure'
import { stocked } from './stock'

export interface HumanoidOptions {
  color: string
  accent: string
  skin: string
  scale?: number
  robot?: boolean
  heavy?: boolean
  /** Боец: разгрузка, маска или шлем вместо домашней шапки. */
  fighter?: boolean
  /** Что держит в руках: ключ из `WEAPONS`. */
  weapon?: string
  /** Кто это: одинаковые цвета у разных людей не делают их близнецами. */
  who?: string
  look?: ActorLook
}
const HAIR = ['#2b211a', '#4a3524', '#6b4c2e', '#1c1917', '#77706a', '#8a6a42'], TROUSERS = ['#4a4438', '#3b3a36', '#524a3c', '#3a3f3f', '#4d3f33'], BOOTS = ['#2b231d', '#231f1c', '#3a2c20']

const rack = new Map<string, ReturnType<typeof weaponBody>>()
/** Одно и то же оружие в руках разных людей — одна геометрия. */
function fromRack(id: string) {
  let origin = rack.get(id)
  if (!origin) rack.set(id, (origin = weaponBody(WEAPONS[id] ?? WEAPONS.w_rifle!)))
  return { group: origin.group.clone(true), muzzle: origin.muzzle }
}

/** Все подвижные части — отдельные узлы с одним мешем: фигура стоит полутора десятков вызовов вместо сорока. */
export const humanoid = stocked('humanoid', (o: HumanoidOptions): ActorModel => {
  const g = new THREE.Group(), robot = !!o.robot, look = o.look ?? {}, woman = !!look.woman, bulk = o.heavy ? 1.2 : (woman ? 0.9 : 1) * (1 + (look.build ?? 0) * 0.07), roll = wardrobe(o.color, o.accent, o.skin, o.who ?? '', String(!!o.heavy))
  const pick = <T,>(from: readonly T[]): T => from[Math.floor(roll() * from.length) % from.length]!
  const cloth = actorMaterial(robot ? 'armour' : 'cloth'), flesh = actorMaterial('flesh'), seed = roll() * 9, fighter = !!o.fighter || !!o.heavy
  const trousers = pick(TROUSERS), boot = pick(BOOTS), gloves = fighter || roll() < 0.35, worn = mixHex(o.accent, fighter ? '#4b4637' : '#6b6353', fighter ? 0.62 : 0.4), hand = gloves ? pick(['#2f2a23', '#3a3226', '#29292a']) : o.skin

  const torso = new Sculpt()
  if (robot) sculptChassis(torso, o.color, o.accent, bulk)
  else {
    const pack: Outfit['pack'] = look.pack ?? (fighter ? (roll() < 0.6 ? 'rucksack' : 'none') : roll() < 0.4 ? 'satchel' : roll() < 0.4 ? 'rucksack' : 'none')
    sculptTorso(torso, { coat: o.color, trim: worn, trousers, bulk, seed, hem: look.hem ?? (fighter ? 0.08 : 0.08 + roll() * 0.13), scarf: look.scarf ?? roll() < (fighter ? 0.3 : 0.45), pack, armour: look.armour ?? (o.heavy ? 'plates' : fighter ? 'vest' : 'none') })
  }
  g.add(torso.mesh(cloth, 'torso'))

  // Голова: начало координат между ушами, поэтому взгляд поворачивает её вокруг шеи.
  const head = new THREE.Group()
  head.position.set(0, FIGURE.head, 0)
  let eye: THREE.Mesh | undefined
  if (robot) {
    const shell = new Sculpt()
    sculptSensorHead(shell, o.color, o.accent)
    head.add(shell.mesh(cloth, 'head'))
    eye = bx(std(o.accent, { e: o.accent, ei: 2.2 }), 0.165, 0.016, 0.02, 0, 0.018, 0.127)
    head.add(eye)
  } else {
    const face = new Sculpt(), wear = new Sculpt(), hair = look.hair ?? pick(HAIR), beard = woman ? 0 : look.beard ?? roll()
    const gear: Headgear = look.gear ?? (o.heavy ? 'helmet' : fighter ? pick(['hood', 'helmet', 'beanie', 'hood'] as const) : pick(['cap', 'none', 'beanie', 'fur', 'none', 'cap'] as const))
    sculptHead(face, { skin: o.skin, hair, beard, build: look.build ?? roll() * 2 - 1, woman })
    face.add(tube([[0, -0.155, -0.016, 0.062, 0.062], [0, -0.1, -0.012, 0.054, 0.056], [0, -0.05, -0.008, 0.054, 0.058]], { sides: 14 }), tinge(o.skin, 0.72))
    head.add(face.mesh(flesh, 'face'))
    if (gear !== 'hood' && gear !== 'helmet') sculptHair(wear, hair, gear === 'none' ? look.volume ?? 0.3 + roll() * 0.65 : woman ? 0.05 : 0)
    if (gear !== 'none') sculptHeadgear(wear, gear, gear === 'hood' ? o.color : gear === 'helmet' ? '#5a5c50' : worn, gear === 'fur' ? '#5b4a3a' : gear === 'helmet' ? '#35332c' : o.color)
    if (fighter && (o.heavy || roll() < 0.6)) sculptMask(wear, !!o.heavy || roll() < 0.5, '#4a4740', o.accent)
    if (gear !== 'none' || !fighter) head.add(wear.mesh(cloth, 'headwear'))
  }
  g.add(head)

  // Нога: бедро качается в тазобедренном суставе, голень сгибается в колене.
  const knees: THREE.Group[] = [], elbows: THREE.Group[] = [], pads = fighter && !robot && roll() < 0.8 ? mixHex(worn, '#2b2823', 0.45) : null
  const leg = (x: number, i: number) => {
    const hip = new THREE.Group(), knee = new THREE.Group(), upper = new Sculpt(), lower = new Sculpt()
    hip.position.set(x, FIGURE.hip, 0)
    knee.position.set(0, -FIGURE.knee, 0)
    if (robot) { sculptThighLink(upper, o.color, bulk); sculptShinLink(lower, o.color, o.accent, bulk) }
    else { sculptThigh(upper, trousers, bulk, seed + i * 3); sculptShin(lower, trousers, pads, boot, bulk, seed + i * 3) }
    hip.add(upper.mesh(cloth, 'thigh'), knee)
    knee.add(lower.mesh(cloth, 'shin'))
    knees.push(knee)
    g.add(hip)
    return hip
  }
  const arm = (side: -1 | 1) => {
    const shoulder = new THREE.Group(), elbow = new THREE.Group(), upper = new Sculpt(), lower = new Sculpt()
    shoulder.position.set(side * shoulderWidth(bulk), FIGURE.shoulder, -0.004)
    elbow.position.set(0, -FIGURE.upperArm, 0)
    if (robot) { sculptArmLink(upper, o.color, o.accent, bulk, side); sculptForearmLink(lower, o.color, bulk, -side) }
    else { sculptUpperArm(upper, o.color, bulk, seed + side, side); sculptForearm(lower, { coat: o.color, hand, glove: gloves, bulk, seed: seed + side, side: -side }) }
    shoulder.add(upper.mesh(cloth, 'upper-arm'), elbow)
    elbow.add(lower.mesh(cloth, 'forearm'))
    elbows.push(elbow)
    g.add(shoulder)
    return shoulder
  }
  const legs = [leg(-0.091 * bulk, 0), leg(0.091 * bulk, 1)], arms = [arm(-1), arm(1)]

  // Оружие стоит в осях тела, а не кисти: руки сами тянутся к рукояти и цевью (anim/hold.ts).
  const gun = new THREE.Group(), held = fromRack(o.weapon ?? 'w_rifle'), muzzle = new THREE.Object3D()
  held.group.rotation.y = Math.PI
  held.group.position.set(0, 0.1, 0.03)
  held.group.traverse((part) => { if (part instanceof THREE.Mesh) part.castShadow = true })
  muzzle.position.set(held.muzzle.position.x, held.muzzle.position.y + 0.1, 0.03 - held.muzzle.position.z)
  gun.add(held.group, muzzle)
  gun.position.set(-0.13, 1.17, 0.27)
  g.add(gun)
  arms[0]!.rotation.z = -0.1
  arms[1]!.rotation.z = 0.1
  for (const elbow of elbows) elbow.rotation.x = -0.22
  g.scale.setScalar(o.scale ?? 1)
  return { group: g, legs, arms, knees, elbows, head, eye, muzzle, height: 1.85 * (o.scale ?? 1), kind: 'humanoid', gun }
})
