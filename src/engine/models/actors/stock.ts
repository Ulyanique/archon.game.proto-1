import * as THREE from 'three'
import type { ActorModel } from '../actor-types'
import { coarsely } from '../sculpt'

interface Stock { origin: ActorModel; nodes: THREE.Object3D[]; /** Геометрия по порядку узлов; дальняя лепится при первой надобности. */ near: (THREE.BufferGeometry | undefined)[]; far?: (THREE.BufferGeometry | undefined)[] }
const stock = new Map<string, Stock>()
const nodesOf = (root: THREE.Object3D) => { const nodes: THREE.Object3D[] = []; root.traverse((node) => { nodes.push(node) }); return nodes }
const shapes = (nodes: readonly THREE.Object3D[]) => nodes.map((node) => (node instanceof THREE.Mesh ? (node.geometry as THREE.BufferGeometry) : undefined))

/**
 * Склад моделей: лепка идёт один раз на облик, дальше раздаются копии узлов с общей геометрией.
 * Десятый такой же рейдер появляется за доли миллисекунды и не занимает новой видеопамяти.
 */
export function stocked<Args extends readonly unknown[]>(name: string, build: (...args: Args) => ActorModel) {
  return (...args: Args): ActorModel => {
    const key = name + JSON.stringify(args)
    let kept = stock.get(key)
    if (!kept) {
      const origin = build(...args), nodes = nodesOf(origin.group)
      for (const node of nodes) if (node instanceof THREE.Mesh) (node.geometry as THREE.BufferGeometry).userData.shared = (node.material as THREE.Material).userData.shared = true
      stock.set(key, (kept = { origin, nodes, near: shapes(nodes) }))
    }
    const { origin, nodes } = kept, own = kept, group = origin.group.clone(true), to = nodesOf(group)
    const twin = <T extends THREE.Object3D>(node: T) => to[nodes.indexOf(node)] as T, some = <T extends THREE.Object3D>(node?: T) => node && twin(node)
    // Глаз разгорается, когда именно этот враг вас заметил: свечение у каждой копии своё.
    const eye = some(origin.eye)
    if (eye) {
      eye.material = (eye.material as THREE.Material).clone()
      eye.material.userData.shared = false
    }
    let away = false
    const distant = (far: boolean) => {
      if (far === away) return
      away = far
      const from = far ? (own.far ??= shapes(nodesOf(coarsely(() => build(...args)).group))) : own.near
      to.forEach((node, i) => { if (node instanceof THREE.Mesh && from[i]) node.geometry = from[i] })
    }
    return { ...origin, group, distant, legs: origin.legs.map(twin), arms: origin.arms.map(twin), knees: origin.knees?.map(twin), elbows: origin.elbows?.map(twin), head: some(origin.head), pivot: some(origin.pivot), eye, gun: some(origin.gun), muzzle: twin(origin.muzzle) }
  }
}
/** Номер облика по имени: у одного и того же врага он не меняется от загрузки к загрузке. */
export function lookOf(id: string, count: number) {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (Math.imul(hash, 31) + id.charCodeAt(i)) | 0
  return Math.abs(hash) % count
}
