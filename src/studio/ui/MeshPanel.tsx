import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { leaveMesh } from '../actions'
import { setMesh } from '../state/commands'
import { adjustOperation, lastOperation, MESH_OPERATIONS, operationsFor, runOperation } from '../state/mesh-ops'
import { objectById, setStudio, useStudio } from '../state/store'
import { softRadius } from '../viewport/mesh-editor'
import { NumberRow, Section, Segments } from './fields'

export function MeshPanel() {
  const { document, editing, element, elements } = useStudio(useShallow((state) => ({ document: state.document!, editing: state.editing, element: state.element, elements: state.elements })))
  const [soft, setSoft] = useState(softRadius.value)
  const object = objectById(document, editing), mesh = object?.mesh ? document.meshes[object.mesh] : null, last = lastOperation()
  if (!object || !mesh) return null
  const operation = last && MESH_OPERATIONS.find((item) => item.id === last.operation)
  return <>
    <div className="st-object-head"><b>{object.name}</b><small>{mesh.v.length} верш. · {mesh.f.length} гран. · выделено {elements.length}</small></div>
    <Section title="Сетка">
      <Segments label="Элементы" value={element} options={[['vertex', 'Вершины'], ['edge', 'Рёбра'], ['face', 'Грани']]} onChange={(value) => setStudio({ element: value, elements: [] })} />
      <div className="st-operations">{operationsFor(element, elements.length).map(({ operation: item, enabled }) => <button key={item.id} type="button" disabled={!enabled} onClick={() => runOperation(item.id)}><span>{item.label}</span>{item.key && <kbd>{item.key}</kbd>}</button>)}</div>
    </Section>
    {last && operation?.amount && <Section title={operation.label}><NumberRow label={operation.amount.label} value={last.amount} min={operation.amount.min} max={operation.amount.max} step={operation.amount.step} onChange={adjustOperation} /></Section>}
    <Section title="Поверхность">
      <NumberRow label="Сглаживание" unit="°" hint="Рёбра с углом меньше этого выглядят гладкими" value={mesh.smooth ?? 0} min={0} max={180} step={5} onChange={(smooth) => setMesh(object.id, { ...mesh, smooth }, 'Сглаживание', 'smooth')} />
      <NumberRow label="Мягкий радиус" unit="м" hint="Перемещение плавно увлекает соседние вершины: удобно лепить рельеф" value={soft} min={0} max={50} step={0.25} onEnd={() => {}} onChange={(value) => { softRadius.value = value; setSoft(value) }} />
      <div className="st-buttons"><button type="button" onClick={leaveMesh}>Готово</button></div>
    </Section>
  </>
}
