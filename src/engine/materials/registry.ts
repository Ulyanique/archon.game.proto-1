import { createClothTexture } from '../textures/cloth'
import { createCeramicTileTextures } from '../textures/ceramic-tile'
import { createConcreteTexture } from '../textures/concrete'
import { createGroundTexture } from '../textures/ground'
import { createHazardTexture } from '../textures/hazard'
import { createMetalTexture } from '../textures/metal'
import { createPlazaTexture } from '../textures/plaza'
import { createRockTexture } from '../textures/rock'
import { createRustTexture } from '../textures/rust'
import { createWoodTexture } from '../textures/wood'
import * as THREE from 'three'
import { finishMaterial } from '../finishes'
import { grassTex } from './grass'

export type MatId =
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
  | 'bathTile'

export let M: Record<string, THREE.Material> | null = null

export function materials(): Record<string, THREE.Material> {
  if (M) return M
  // Земля: тёплая пыль с прожилками и трещинами. Раньше была почти белой — отсюда «выжженная» картинка.
  const ground = createGroundTexture()
  const concrete = createConcreteTexture()
  const metal = createMetalTexture()
  const rust = createRustTexture()
  const rock = createRockTexture()
  const cloth = createClothTexture()
  const hazard = createHazardTexture()
  const bathTiles = createCeramicTileTextures()

  // Дерево: доски с волокнами и стыками — для мебели и настилов.
  const woodTex = createWoodTexture()
  const plazaTex = createPlazaTexture(concrete)
  M = {
    ground: new THREE.MeshStandardMaterial({ map: ground, vertexColors: true, roughness: 0.96, metalness: 0.0, flatShading: true }),
    concrete: new THREE.MeshStandardMaterial({ map: concrete, color: '#b3ada0', roughness: 0.94, metalness: 0.02 }),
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
    wood: new THREE.MeshStandardMaterial({ map: woodTex, color: '#8a6d4e', roughness: 0.92, metalness: 0.02 }),
    bush: new THREE.MeshBasicMaterial({ map: grassTex(), color: '#a89e78', transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }),
    // Пол плаца: та же бетонная текстура, но с крупным повтором — иначе пятна плитки
    // складывались в заметную шахматку на 56 метрах.
    plaza: new THREE.MeshStandardMaterial({ map: plazaTex, color: '#8a857a', roughness: 0.97, metalness: 0.01 }),
    concrete2: new THREE.MeshStandardMaterial({ map: concrete, color: '#837c70', roughness: 0.96, metalness: 0.02 }),
    plasterB: new THREE.MeshStandardMaterial({ map: concrete, color: '#a4837a', roughness: 0.95 }),
    bathTile: new THREE.MeshStandardMaterial({ map: bathTiles.color, bumpMap: bathTiles.bump, bumpScale: 0.0018, roughnessMap: bathTiles.roughness, roughness: 0.46, metalness: 0.015 }),
    metal: new THREE.MeshStandardMaterial({ map: metal, color: '#a8aeb2', roughness: 0.68, metalness: 0.32 }),
    rust: new THREE.MeshStandardMaterial({ map: rust, color: '#a8836c', roughness: 0.88, metalness: 0.12 }),
    orange: new THREE.MeshStandardMaterial({ map: metal, color: '#d0782a', roughness: 0.7, metalness: 0.2 }),
    green: new THREE.MeshStandardMaterial({ map: metal, color: '#5f7a58', roughness: 0.72, metalness: 0.18 }),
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
    rock: new THREE.MeshStandardMaterial({ map: rock, color: '#7e786e', roughness: 1, flatShading: true }),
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
      : (materials()[id] ?? materials().concrete)
