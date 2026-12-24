import type { SceneDocument } from '../../engine/scene/types'
import { sceneIds, uniqueId } from '../../engine/scene/create'
import { withDescendants } from './commands'
import { edit, studio, toast } from './store'

type Fragment = Pick<SceneDocument, 'objects' | 'materials' | 'meshes' | 'assets'> & { roots: string[] }
let fragment: Fragment | null = null

/** Копия хранит всё, от чего зависит: её можно вставить в другую сцену. */
export function copyObjects(): number {
  const { document, selection } = studio()
  if (!document || !selection.length) return 0
  const all = withDescendants(document, selection), objects = document.objects.filter((item) => all.has(item.id))
  const slots = new Set(objects.flatMap((item) => item.slots ?? [])), assets = new Set(objects.map((item) => item.asset))
  fragment = {
    objects, roots: objects.filter((item) => !item.parent || !all.has(item.parent)).map((item) => item.id),
    materials: document.materials.filter((item) => slots.has(item.id)), assets: document.assets.filter((item) => assets.has(item.id)),
    meshes: Object.fromEntries(objects.filter((item) => item.mesh).map((item) => [item.mesh!, document.meshes[item.mesh!]])),
  }
  return objects.length
}
export function pasteObjects() {
  const { document } = studio()
  if (!fragment || !document) return toast('Буфер пуст')
  const source = fragment, used = sceneIds(document), names = new Map<string, string>(), meshes = new Map<string, string>(), materials = new Map<string, string>()
  for (const item of source.objects) { const id = uniqueId(item.id.replace(/-\d+$/, ''), used); used.add(id); names.set(item.id, id) }
  const meshIds = new Set(Object.keys(document.meshes)), materialIds = new Set(document.materials.map((item) => item.id))
  for (const [id, mesh] of Object.entries(source.meshes)) { const next = document.meshes[id] === mesh ? id : uniqueId(id, meshIds); meshIds.add(next); meshes.set(id, next) }
  for (const item of source.materials) { const same = document.materials.find((own) => own.id === item.id)?.graph === item.graph, next = same ? item.id : uniqueId(item.id, materialIds); materialIds.add(next); materials.set(item.id, next) }
  const roots = source.roots.map((id) => names.get(id)!)
  edit('Вставить', (draft) => {
    for (const [id, mesh] of Object.entries(source.meshes)) draft.meshes[meshes.get(id)!] = mesh
    for (const item of source.materials) { const id = materials.get(item.id)!; if (!draft.materials.some((own) => own.id === id)) draft.materials.push({ ...item, id }) }
    for (const item of source.assets) if (!draft.assets.some((own) => own.id === item.id)) draft.assets.push(item)
    for (const item of source.objects) {
      const next = { ...item, id: names.get(item.id)! }
      if (item.mesh) next.mesh = meshes.get(item.mesh)!
      if (item.slots) next.slots = item.slots.map((slot) => materials.get(slot) ?? slot)
      if (item.parent && names.has(item.parent)) next.parent = names.get(item.parent)!
      else { delete next.parent; next.position = [item.position[0] + 0.5, item.position[1], item.position[2] + 0.5] }
      draft.objects.push(next)
    }
  }, { selection: roots })
}
