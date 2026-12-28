import { useShallow } from 'zustand/react/shallow'
import { objectMesh, slotNames } from '../../engine/scene/shape'
import { SOUND_NAMES } from '../../engine/scene-audio/emitter'
import type { BodyKind, LightShape, OpeningKind, SceneObject, SoundKind, SoundShape, Vec3, WallOpening, WallShape } from '../../engine/scene/types'
import { convertToMesh, createMaterial, assignMaterial, openLogic, patchObjects } from '../state/commands'
import { objectById, setStudio, studio, useStudio } from '../state/store'
import { enterMesh } from '../actions'
import { ACTORS } from '../library/actors'
import { OPENINGS } from '../viewport/tools/opening'
import { ColorRow, IconButton, NumberField, NumberRow, Row, Section, Segments, SelectField, TextField, Toggle, VectorRow } from './fields'
import { MeshPanel } from './MeshPanel'
import { Thumb } from './Thumb'

const KIND_NAMES: Record<SceneObject['kind'], string> = { mesh: 'Сетка', procedural: 'Генератор', wall: 'Стена', model: 'Модель', light: 'Свет', sound: 'Звук', actor: 'Персонаж или предмет', spawn: 'Старт игрока', group: 'Группа' }

function Transform({ objects }: { objects: SceneObject[] }) {
  const ids = objects.map((item) => item.id), first = objects[0]
  const row = (label: string, field: 'position' | 'rotation' | 'scale', step: number) => (
    <VectorRow label={label} value={first[field]} step={step} mixed={[0, 1, 2].map((axis) => objects.some((item) => item[field][axis] !== first[field][axis]))}
      onChange={(axis, value) => patchObjects(ids, label, (object) => { const next = [...object[field]] as Vec3; next[axis] = field === 'scale' && Math.abs(value) < 0.001 ? 0.001 : value; object[field] = next }, `${field}:${axis}`)} />
  )
  return <Section title="Положение">{row('Место', 'position', 0.05)}{row('Поворот', 'rotation', 1)}{row('Масштаб', 'scale', 0.05)}</Section>
}
function Materials({ object }: { object: SceneObject }) {
  const { materials, document, element } = useStudio(useShallow((state) => ({ materials: state.document!.materials, document: state.document!, element: state.element })))
  const names = slotNames(object, objectMesh(document, object)), editing = useStudio((state) => state.editing === object.id && state.elements.length > 0)
  return (
    <Section title="Материалы" action={object.kind === 'mesh' || object.kind === 'procedural' ? <IconButton icon="plus" size={13} label="Добавить слот материала" onClick={() => assignMaterial([object.id], object.slots?.[0] || createMaterial(), names.length)} /> : null}>
      {names.map((name, slot) => { const id = object.slots?.[slot] || object.slots?.[0] || '', material = materials.find((item) => item.id === id); return (
        <div className="st-slot" key={slot}>
          <button type="button" className="st-slot-thumb" title="Открыть узлы материала" disabled={!material} onClick={() => setStudio({ graph: { type: 'material', id } })}><Thumb preview={material ? { graph: material.graph } : null} icon="face" live /></button>
          <div><small>{name}</small><SelectField label={name} value={id} options={[['', 'По умолчанию'], ...materials.map((item) => [item.id, item.name] as [string, string])]} onChange={(value) => assignMaterial([object.id], value, slot)} /></div>
          <IconButton icon="nodes" size={14} label={material ? 'Изменить узлами' : 'Создать материал'} onClick={() => { const next = material ? id : createMaterial(); if (!material) assignMaterial([object.id], next, slot); setStudio({ graph: { type: 'material', id: next } }) }} />
          {editing && element === 'face' && names.length > 1 && <button type="button" className="st-link" onClick={() => void import('../state/mesh-ops').then(({ setElementSlot }) => setElementSlot(slot))}>граням</button>}
        </div>) })}
      <button type="button" className="st-link" onClick={() => setStudio({ library: true, libraryTab: 'materials' })}>Библиотека материалов</button>
    </Section>
  )
}
function Wall({ object }: { object: SceneObject }) {
  const wall = object.wall!
  const patch = (value: Partial<WallShape>, key: string) => patchObjects([object.id], 'Стена', (target) => { target.wall = { ...target.wall!, ...value } }, `wall:${key}`)
  const opening = (id: string, value: Partial<WallOpening>, key: string) => patch({ openings: wall.openings.map((item) => (item.id === id ? { ...item, ...value } : item)) }, `${id}:${key}`)
  return <>
    <Section title="Стена">
      <NumberRow label="Длина" unit="м" value={wall.length} min={0.05} max={2000} step={0.1} onChange={(length) => patch({ length }, 'length')} />
      <NumberRow label="Высота" unit="м" value={wall.height} min={0.05} max={200} step={0.1} onChange={(height) => patch({ height }, 'height')} />
      <NumberRow label="Толщина" unit="м" value={wall.thickness} min={0.01} max={20} step={0.05} onChange={(thickness) => patch({ thickness }, 'thickness')} />
    </Section>
    <Section title={`Проёмы · ${wall.openings.length}`} action={<IconButton icon="plus" size={13} label="Поставить проём" keys="O" onClick={() => setStudio({ tool: 'opening' })} />}>
      {wall.openings.map((item) => <div className="st-opening" key={item.id}>
        <div className="st-opening-head"><SelectField<OpeningKind> label="Вид проёма" value={item.kind} options={(Object.keys(OPENINGS) as OpeningKind[]).map((kind) => [kind, OPENINGS[kind].label])} onChange={(kind) => opening(item.id, { kind }, 'kind')} /><IconButton icon="close" size={12} label="Удалить проём" onClick={() => patch({ openings: wall.openings.filter((other) => other.id !== item.id) }, 'remove')} /></div>
        <div className="st-grid2">
          {([['x', 'Слева', 0, wall.length - item.width], ['y', 'Снизу', 0, wall.height - item.height], ['width', 'Ширина', 0.05, wall.length - item.x], ['height', 'Высота', 0.05, wall.height - item.y]] as const).map(([field, label, min, max]) => <label key={field}><small>{label}</small><NumberField label={label} value={item[field]} min={min} max={Math.max(min, max)} step={0.05} onChange={(value) => opening(item.id, { [field]: value }, field)} /></label>)}
        </div>
      </div>)}
      {!wall.openings.length && <button type="button" className="st-link" onClick={() => setStudio({ tool: 'opening' })}>Поставить дверь или окно</button>}
    </Section>
  </>
}
function Light({ objects }: { objects: SceneObject[] }) {
  const ids = objects.map((item) => item.id), light = objects[0].light!
  const patch = (value: Partial<LightShape>, key: string) => patchObjects(ids, 'Свет', (target) => { if (target.light) target.light = { ...target.light, ...value } }, `light:${key}`)
  return <Section title="Свет">
    <Segments label="Вид света" value={light.type} options={[['point', 'Во все стороны'], ['spot', 'Конус']]} onChange={(type) => patch({ type }, 'type')} />
    <ColorRow label="Цвет" value={light.color} onChange={(color) => patch({ color }, 'color')} />
    <NumberRow label="Яркость" value={light.intensity} min={0} max={100000} step={1} onChange={(intensity) => patch({ intensity }, 'intensity')} />
    <NumberRow label="Дальность" unit="м" value={light.range} min={0.1} max={500} step={0.5} onChange={(range) => patch({ range }, 'range')} />
    {light.type === 'spot' && <NumberRow label="Угол" unit="°" value={light.angle} min={1} max={170} step={1} onChange={(angle) => patch({ angle }, 'angle')} />}
    <NumberRow label="Мерцание" value={light.flicker} min={0} max={1} step={0.02} onChange={(flicker) => patch({ flicker }, 'flicker')} />
    <Toggle label="Тени" value={light.shadow} onChange={(shadow) => patch({ shadow }, 'shadow')} />
  </Section>
}
function Sound({ object }: { object: SceneObject }) {
  const sound = object.sound!
  const patch = (value: Partial<SoundShape>, key: string) => patchObjects([object.id], 'Звук', (target) => { target.sound = { ...target.sound!, ...value } }, `sound:${key}`)
  return <Section title="Звук">
    <Row label="Источник"><SelectField<SoundKind> label="Источник" value={sound.type} options={Object.entries(SOUND_NAMES) as [SoundKind, string][]} onChange={(type) => patch({ type }, 'type')} /></Row>
    <NumberRow label="Громкость" value={sound.volume} min={0} max={2} step={0.05} onChange={(volume) => patch({ volume }, 'volume')} />
    <NumberRow label="Слышно до" unit="м" value={sound.radius} min={0.5} max={500} step={0.5} onChange={(radius) => patch({ radius }, 'radius')} />
    <Toggle label="Включён со старта" value={sound.enabled} onChange={(enabled) => patch({ enabled }, 'enabled')} />
  </Section>
}
const PHYSICAL = new Set<SceneObject['kind']>(['mesh', 'procedural', 'wall', 'model'])

export function ObjectPanel() {
  const { document, selection, editing } = useStudio(useShallow((state) => ({ document: state.document, selection: state.selection, editing: state.editing })))
  const objects = selection.map((id) => objectById(document, id)).filter((item): item is SceneObject => !!item)
  if (!document || !objects.length) return <div className="st-empty"><p>Ничего не выбрано</p><button type="button" className="st-link" onClick={() => setStudio({ library: true })}>Добавить объект</button></div>
  const object = objects[0], ids = objects.map((item) => item.id), same = objects.every((item) => item.kind === object.kind)
  if (editing) return <><MeshPanel /><Materials object={object} /></>
  return <>
    <div className="st-object-head">{objects.length === 1 ? <TextField label="Имя" value={object.name} onChange={(name) => { if (name.trim()) patchObjects([object.id], 'Переименовать', (target) => { target.name = name.trim() }) }} /> : <b>Выбрано: {objects.length}</b>}<small>{same ? KIND_NAMES[object.kind] : 'Разные объекты'}</small></div>
    <Transform objects={objects} />
    {objects.length === 1 && object.kind === 'wall' && <Wall object={object} />}
    {same && object.kind === 'light' && <Light objects={objects} />}
    {objects.length === 1 && object.kind === 'sound' && <Sound object={object} />}
    {objects.length === 1 && object.kind === 'actor' && <Section title="Кто это"><Row label="Вид"><SelectField label="Вид" value={`${object.actor!.kind}:${object.actor!.id}`} options={ACTORS.map((item) => [`${item.actor.kind}:${item.actor.id}`, `${item.group} · ${item.name}`])} onChange={(value) => { const entry = ACTORS.find((item) => `${item.actor.kind}:${item.actor.id}` === value); if (entry) patchObjects([object.id], 'Вид персонажа', (target) => { target.actor = { ...entry.actor } }) }} /></Row></Section>}
    {objects.length === 1 && ['mesh', 'wall', 'procedural'].includes(object.kind) && <Materials object={object} />}
    {same && PHYSICAL.has(object.kind) && <Section title="Физика">
      <Segments<BodyKind> label="Физика" value={object.body ?? 'static'} options={[['static', 'Неподвижный'], ['dynamic', 'Физика'], ['none', 'Сквозной']]} onChange={(body) => patchObjects(ids, 'Физика', (target) => { target.body = body })} />
      {object.body === 'dynamic' && <NumberRow label="Масса" unit="кг" value={object.mass ?? 10} min={0.01} max={100000} step={1} onChange={(mass) => patchObjects(ids, 'Масса', (target) => { target.mass = mass }, 'mass')} />}
    </Section>}
    {objects.length === 1 && <Section title="Действия"><div className="st-buttons">
      {object.kind === 'procedural' && <button type="button" onClick={() => setStudio({ graph: { type: 'geometry', id: object.id } })}>Узлы формы</button>}
      {(object.kind === 'mesh' || object.kind === 'model') && <button type="button" onClick={enterMesh}>{object.kind === 'model' ? 'Превратить в сетку и править' : 'Править сетку'}</button>}
      {(object.kind === 'wall' || object.kind === 'procedural') && <button type="button" onClick={() => { if (convertToMesh(object.id)) setStudio({ editing: object.id, elements: [], tool: 'move' }) }}>Превратить в сетку и править</button>}
      <button type="button" onClick={() => openLogic(object.id)}>{object.logic?.nodes.length ? `Логика · ${object.logic.nodes.length}` : 'Добавить логику'}</button>
      {object.logic && <button type="button" onClick={() => { patchObjects([object.id], 'Удалить логику', (target) => { delete target.logic }); if (studio().graph?.id === object.id && studio().graph?.type === 'logic') setStudio({ graph: null }) }}>Удалить логику</button>}
    </div></Section>}
  </>
}
