import { setupCsmMaterial } from '../shadow-csm'
import { createClothTexture } from '../textures/cloth'
import { createCeramicTileTextures } from '../textures/ceramic-tile'
import { createConcreteTexture } from '../textures/concrete'
import { createHazardTexture } from '../textures/hazard'
import { createMetalTexture } from '../textures/metal'
import { createPlazaTexture } from '../textures/plaza'
import { createRockTexture } from '../textures/rock'
import { createRustTexture } from '../textures/rust'
import { createWoodTexture } from '../textures/wood'
import * as THREE from 'three'
import { finishMaterial } from '../finishes'
import { GROUND_KEY, groundDetail } from '../shaders/ground-detail'
import { surfaceDetail } from '../shaders/surface-detail'
import { foliageMaterial } from './foliage'
import { homeMaterial, type HomeMatId } from './home'

export type MatId =
  | HomeMatId
  | 'clinicTrim'
  | 'limePlaster'
  | 'castConcrete'
  | 'paintedSteel'
  | 'ground'
  | 'fire'
  | 'fireOuter'
  | 'wood'
  | 'bush'
  | 'plaza'
  | 'concrete'
  | 'concrete2'
  | 'metal'
  | 'rust'
  | 'orange'
  | 'green'
  | 'glass'
  | 'bio'
  | 'rubber'
  | 'rock'
  | 'hazard'
  | 'cloth'
  | 'screen'
  | 'dark'
  | 'emissive_red'
  | 'plasterB'
  | 'strata'
  | 'rockRed'
  | 'rockAsh'
  | 'rockPale'
  | 'bark'
  | 'saxaul'
  | 'charred'
  | 'hullRust'
  | 'paintWhite'
  | 'paintSand'
  | 'paintOlive'
  | 'paintBlue'
  | 'bathTile'

/** Песчаник: карта серая и тёмная, поэтому множитель больше единицы — иначе валуны читались углём. */
const ROCK = new THREE.Color().setRGB(1.6, 1.24, 0.92)
/** Бетон и штукатурка отражают 20–30 % света; с прежними множителями выходило 7 %, как у асфальта. */
const CONCRETE = new THREE.Color().setRGB(0.86, 0.79, 0.68), CONCRETE_OLD = new THREE.Color().setRGB(0.66, 0.59, 0.49), PLASTER = new THREE.Color().setRGB(0.82, 0.57, 0.47)

/** Карта дерева уже коричневая: коричневый множитель поверх неё давал красное дерево на каждой полке. */
const WOOD = '#d6cbbd'

function groundMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 })
  material.name = 'ground'
  material.onBeforeCompile = groundDetail
  material.customProgramCacheKey = () => GROUND_KEY
  setupCsmMaterial(material)
  return material
}

/** Краска по металлу: сколы открывают ржавую основу, под ними потёки. */
const painted = (color: string, bare: string, roughness: number, metalness: number, dust = 0.4) =>
  surfaceDetail(new THREE.MeshStandardMaterial({ color, roughness, metalness }), { relief: 'worn', tile: 1.7, bump: 0.9, blotch: 0.55, streak: 0.7, dust, cavity: 0.2, bare })

export let M: Record<string, THREE.Material> | null = null

export function materials(): Record<string, THREE.Material> {
  if (M) return M
  const concrete = createConcreteTexture()
  const metal = createMetalTexture()
  const rust = createRustTexture()
  const rock = createRockTexture()
  const cloth = createClothTexture()
  const stone = (color: THREE.Color, dust: number) =>
    surfaceDetail(new THREE.MeshStandardMaterial({ map: rock, color, roughness: 1 }), { relief: 'rock', tile: 2.4, bump: 1.3, blotch: 0.4, streak: 0, dust, cavity: 0.5 })
  const hazard = createHazardTexture()
  const bathTiles = createCeramicTileTextures()

  // Дерево: доски с волокнами и стыками — для мебели и настилов.
  const woodTex = createWoodTexture()
  const plazaTex = createPlazaTexture(concrete)
  M = {
    // Рисунок земли считает шейдер по мировым координатам: песок, глина, скала на склонах.
    ground: groundMaterial(),
    concrete: surfaceDetail(new THREE.MeshStandardMaterial({ map: concrete, color: CONCRETE, roughness: 0.94, metalness: 0.02 }), { relief: 'plaster', tile: 2.6, bump: 0.8, blotch: 0.42, streak: 0.4, dust: 0.4 }),
    fire: new THREE.MeshBasicMaterial({
      color: '#ffd27a',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    fireOuter: new THREE.MeshBasicMaterial({
      color: '#ff7a24',
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    wood: surfaceDetail(new THREE.MeshStandardMaterial({ map: woodTex, color: WOOD, roughness: 0.84, metalness: 0.02 }), { relief: 'grain', tile: 1.2, bump: 0.5, blotch: 0.2, streak: 0.15, dust: 0.2 }),
    bush: foliageMaterial('#a89e78'),
    // Пол плаца: та же бетонная текстура, но с крупным повтором — иначе пятна плитки
    // складывались в заметную шахматку на 56 метрах.
    plaza: surfaceDetail(new THREE.MeshStandardMaterial({ map: plazaTex, color: '#8a857a', roughness: 0.97, metalness: 0.01 }), { relief: 'plaster', tile: 2.8, bump: 0.9, blotch: 0.45, streak: 0, dust: 0.4 }),
    concrete2: surfaceDetail(new THREE.MeshStandardMaterial({ map: concrete, color: CONCRETE_OLD, roughness: 0.96, metalness: 0.02 }), { relief: 'plaster', tile: 2.2, bump: 0.9, blotch: 0.5, streak: 0.5, dust: 0.45 }),
    plasterB: surfaceDetail(new THREE.MeshStandardMaterial({ map: concrete, color: PLASTER, roughness: 0.95 }), { relief: 'plaster', tile: 3, bump: 0.7, blotch: 0.4, streak: 0.45, dust: 0.3 }),
    bathTile: new THREE.MeshStandardMaterial({ map: bathTiles.color, bumpMap: bathTiles.bump, bumpScale: 0.0018, roughnessMap: bathTiles.roughness, roughness: 0.46, metalness: 0.015 }),
    metal: surfaceDetail(new THREE.MeshStandardMaterial({ map: metal, color: '#a8aeb2', roughness: 0.68, metalness: 0.32 }), { relief: 'sheet', tile: 1.4, bump: 0.5, blotch: 0.25, streak: 0.3, dust: 0.25 }),
    rust: surfaceDetail(new THREE.MeshStandardMaterial({ map: rust, color: '#c9b8aa', roughness: 0.88, metalness: 0.12 }), { relief: 'soil', tile: 1.1, bump: 0.7, blotch: 0.5, streak: 0.35, dust: 0.4 }),
    orange: surfaceDetail(new THREE.MeshStandardMaterial({ map: metal, color: '#d0782a', roughness: 0.7, metalness: 0.2 }), { relief: 'sheet', tile: 1.4, bump: 0.5, blotch: 0.25, streak: 0.35, dust: 0.3 }),
    green: surfaceDetail(new THREE.MeshStandardMaterial({ map: metal, color: '#5f7a58', roughness: 0.72, metalness: 0.18 }), { relief: 'sheet', tile: 1.4, bump: 0.5, blotch: 0.25, streak: 0.35, dust: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: '#7fa6a0', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 }),
    bio: new THREE.MeshStandardMaterial({
      color: '#2c5a38',
      emissive: '#58ff8a',
      emissiveIntensity: 0.45,
      roughness: 0.3,
      transparent: true,
      opacity: 0.8,
    }),
    rubber: new THREE.MeshStandardMaterial({ color: '#26262a', roughness: 0.96 }),
    rock: stone(ROCK, 0.75),
    rockRed: stone(new THREE.Color().setRGB(1.5, 0.76, 0.45), 0.3),
    rockAsh: stone(new THREE.Color().setRGB(0.5, 0.45, 0.42), 0.12),
    rockPale: stone(new THREE.Color().setRGB(1.75, 1.6, 1.4), 0.3),
    strata: surfaceDetail(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), { relief: 'rock', tile: 5.3, bump: 1.5, blotch: 0.4, streak: 0, dust: 0.45, cavity: 0.4, strata: true }),
    bark: surfaceDetail(new THREE.MeshStandardMaterial({ color: '#7d6b58', roughness: 1 }), { relief: 'bark', tile: 1.1, bump: 1.5, blotch: 0.4, streak: 0.1, dust: 0.15, cavity: 0.65 }),
    saxaul: foliageMaterial('#7c8a63'),
    charred: surfaceDetail(new THREE.MeshStandardMaterial({ color: '#221d19', roughness: 0.9 }), { relief: 'bark', tile: 1.1, bump: 1.7, blotch: 0.5, streak: 0, dust: 0.1, cavity: 0.6 }),
    hullRust: painted('#745845', '#3c2518', 0.94, 0.15, 0.55),
    paintWhite: painted('#b9b2a2', '#5e331f', 0.72, 0.1),
    paintSand: painted('#a08154', '#5a301d', 0.74, 0.1),
    paintOlive: painted('#5c6140', '#4f2b1b', 0.74, 0.12),
    paintBlue: painted('#4c6f7c', '#5a301d', 0.7, 0.12),
    hazard: new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.7 }),
    cloth: new THREE.MeshStandardMaterial({ map: cloth, color: '#9a8c6a', roughness: 1, side: THREE.DoubleSide }),
    screen: new THREE.MeshStandardMaterial({ color: '#102018', emissive: '#42ff9a', emissiveIntensity: 1.1, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2a2d31', roughness: 0.78, metalness: 0.25 }),
    emissive_red: new THREE.MeshStandardMaterial({ color: '#400', emissive: '#ff2a1a', emissiveIntensity: 1.5 }),
  }
  return M
}

export const mat = (id: string) =>
  id === 'clinicTrim'
    ? finishMaterial('paintedSteel', '#657c70')
    : id === 'limePlaster' || id === 'castConcrete' || id === 'paintedSteel'
      ? finishMaterial(id)
      : (homeMaterial(id) ?? materials()[id] ?? materials().concrete)
