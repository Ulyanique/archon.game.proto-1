import * as THREE from 'three'
import type { SceneDocument, SceneObject } from '../../engine/scene/types'
import type { SceneView } from '../../engine/scene/view'

const SIZE = 64
/** Знаки невидимых объектов: рисуются линиями на холсте, без внешних картинок. */
const GLYPHS: Record<string, (c: CanvasRenderingContext2D) => void> = {
  light: (c) => { c.arc(32, 28, 9, 0, 7); c.moveTo(27, 43); c.lineTo(37, 43); c.moveTo(29, 48); c.lineTo(35, 48); for (let i = 0; i < 5; i++) { const a = Math.PI + (i * Math.PI) / 4; c.moveTo(32 + Math.cos(a) * 14, 28 + Math.sin(a) * 14); c.lineTo(32 + Math.cos(a) * 19, 28 + Math.sin(a) * 19) } },
  sound: (c) => { c.moveTo(18, 27); c.lineTo(24, 27); c.lineTo(32, 19); c.lineTo(32, 45); c.lineTo(24, 37); c.lineTo(18, 37); c.closePath(); c.moveTo(38, 25); c.arc(32, 32, 9, -0.9, 0.9); c.moveTo(43, 20); c.arc(32, 32, 16, -0.82, 0.82) },
  spawn: (c) => { c.moveTo(24, 48); c.lineTo(24, 16); c.lineTo(44, 23); c.lineTo(24, 31) },
  actor: (c) => { c.arc(32, 23, 6, 0, 7); c.moveTo(20, 47); c.quadraticCurveTo(20, 34, 32, 34); c.quadraticCurveTo(44, 34, 44, 47) },
  group: (c) => { c.rect(19, 19, 17, 17); c.rect(28, 28, 17, 17) },
}
const textures = new Map<string, THREE.Texture>()
function glyph(kind: string): THREE.Texture {
  let texture = textures.get(kind)
  if (!texture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    const c = canvas.getContext('2d')!
    c.fillStyle = 'rgba(20,21,23,.86)'; c.beginPath(); c.arc(32, 32, 27, 0, 7); c.fill()
    c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'; c.beginPath(); GLYPHS[kind](c); c.stroke()
    texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    textures.set(kind, texture)
  }
  return texture
}
export const markerKind = (object: SceneObject) => (GLYPHS[object.kind] ? object.kind : null)

/** Метки постоянного размера для света, звука, старта, персонажей и групп. */
export class Markers {
  readonly root = new THREE.Group()
  readonly pickable: THREE.Sprite[] = []
  private readonly sprites = new Map<string, THREE.Sprite>()
  constructor(private readonly view: SceneView) {}

  sync(document: SceneDocument, selection: readonly string[]) {
    const alive = new Set<string>()
    for (const object of document.objects) {
      const kind = markerKind(object)
      if (!kind || object.hidden) continue
      alive.add(object.id)
      let sprite = this.sprites.get(object.id)
      if (!sprite) {
        sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph(kind), sizeAttenuation: false, depthTest: false, transparent: true, toneMapped: false }))
        sprite.scale.setScalar(0.034)
        sprite.userData.sceneId = object.id
        this.sprites.set(object.id, sprite); this.root.add(sprite); this.pickable.push(sprite)
      }
      sprite.material.color.set(selection.includes(object.id) ? '#ffc45e' : object.kind === 'light' ? object.light!.color : '#d6d3cb')
      this.view.objects.get(object.id)?.root.getWorldPosition(sprite.position)
      if (object.kind === 'actor' || object.kind === 'spawn') sprite.position.y += 1.7
    }
    for (const [id, sprite] of this.sprites) if (!alive.has(id)) { sprite.removeFromParent(); sprite.material.dispose(); this.sprites.delete(id); this.pickable.splice(this.pickable.indexOf(sprite), 1) }
  }
  follow() { for (const [id, sprite] of this.sprites) { const view = this.view.objects.get(id); if (!view) continue; view.root.getWorldPosition(sprite.position); if (view.source.kind === 'actor' || view.source.kind === 'spawn') sprite.position.y += 1.7 } }
}
