import type { Graph, GraphNode, GraphValue } from '../graph/types'
import { hasGraphErrors, nodeValue, validateGraph } from '../graph/validate'
import { booleanMesh, type BooleanMode } from '../mesh/csg'
import { fbm3 } from '../mesh/noise'
import { bevelEdges, mirrorMesh, setFaceSlot, subdivide } from '../mesh/operations'
import { bounds, dot, edgeFaces, faceAreaVector, faceNormal, mapVertices, MAX_MESH_FACES, mergeMeshes, normalize, type Point, type PolyMesh } from '../mesh/poly-mesh'
import { archMesh, boxMesh, coneMesh, cylinderMesh, planeMesh, sphereMesh, stairsMesh, torusMesh, tubeMesh } from '../mesh/primitives'
import { triangulateLoop } from '../mesh/triangulate'
import { GEOMETRY_REGISTRY } from './nodes'

const EMPTY: PolyMesh = { v: [], f: [] }
const RAD = Math.PI / 180

export function rotatePoint([x, y, z]: Point, [rx, ry, rz]: Point): Point {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)]
  // Порядок XYZ совпадает с Euler three.js: сначала Z, затем Y, затем X.
  const [x1, y1] = [x * cz - y * sz, x * sz + y * cz]
  const [x2, z2] = [x1 * cy + z * sy, -x1 * sy + z * cy]
  return [x2, y1 * cx - z2 * sx, y1 * sx + z2 * cx]
}

function vertexNormals(mesh: PolyMesh): Point[] {
  const normals: Point[] = mesh.v.map(() => [0, 0, 0])
  mesh.f.forEach((loop, face) => { const area = faceAreaVector(mesh, face); for (const index of loop) for (let i = 0; i < 3; i++) normals[index][i] += area[i] })
  return normals.map(normalize)
}

/** Вычисляет граф геометрии. Каждый узел считается один раз; ошибки называют конкретный узел. */
export function evaluateGeometryGraph(graph: Graph): PolyMesh {
  const issues = validateGraph(graph, GEOMETRY_REGISTRY)
  if (hasGraphErrors(issues)) throw new Error(issues.find((issue) => issue.level === 'error')!.message)
  const sink = graph.nodes.find((node) => node.type === 'output.mesh')
  if (!sink) throw new Error('В графе нет узла «Модель»')
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]))
  const links = new Map(graph.links.map((link) => [`${link.to}:${link.in}`, link]))
  const cache = new Map<string, PolyMesh | GraphValue>()

  const input = (node: GraphNode, pin: string): PolyMesh | GraphValue | undefined => {
    const link = links.get(`${node.id}:${pin}`)
    return link ? run(nodes.get(link.from)!) : nodeValue(node, GEOMETRY_REGISTRY.get(node.type)!, pin)
  }
  const mesh = (node: GraphNode, pin = 'mesh'): PolyMesh => { const value = input(node, pin); return value && typeof value === 'object' && !Array.isArray(value) ? value : EMPTY }
  const num = (node: GraphNode, pin: string): number => { const value = input(node, pin); const n = Array.isArray(value) ? value[0] : Number(value); return Number.isFinite(n) ? n : 0 }
  const vec = (node: GraphNode, pin: string): Point => { const value = input(node, pin); return Array.isArray(value) ? value : [Number(value) || 0, Number(value) || 0, Number(value) || 0] }
  const field = (node: GraphNode, id: string) => nodeValue(node, GEOMETRY_REGISTRY.get(node.type)!, id)
  const repeat = (source: PolyMesh, count: number, place: (point: Point, index: number) => Point) => {
    const total = Math.max(1, Math.min(256, Math.round(count)))
    if (total * source.f.length > MAX_MESH_FACES) throw new Error('Массив превышает предел граней модели')
    return mergeMeshes(Array.from({ length: total }, (_, index) => mapVertices(source, (point) => place(point, index))))
  }

  const run = (node: GraphNode): PolyMesh | GraphValue => {
    const cached = cache.get(node.id)
    if (cached !== undefined) return cached
    const result = compute(node)
    cache.set(node.id, result)
    return result
  }
  const compute = (node: GraphNode): PolyMesh | GraphValue => {
    switch (node.type) {
      case 'output.mesh': return mesh(node)
      case 'shape.box': return boxMesh(num(node, 'width'), num(node, 'height'), num(node, 'depth'))
      case 'shape.plane': return planeMesh(num(node, 'width'), num(node, 'depth'), Math.min(128, num(node, 'sx')), Math.min(128, num(node, 'sz')))
      case 'shape.cylinder': return cylinderMesh(num(node, 'radius'), num(node, 'height'), Math.min(128, num(node, 'segments')))
      case 'shape.cone': return coneMesh(num(node, 'radius'), num(node, 'top'), num(node, 'height'), Math.min(128, num(node, 'segments')))
      case 'shape.sphere': return sphereMesh(num(node, 'radius'), Math.min(96, num(node, 'segments')), Math.min(64, num(node, 'rings')))
      case 'shape.torus': return torusMesh(num(node, 'radius'), num(node, 'tube'), Math.min(96, num(node, 'segments')), Math.min(48, num(node, 'sides')))
      case 'shape.tube': return tubeMesh(num(node, 'radius'), num(node, 'thickness'), num(node, 'height'), Math.min(96, num(node, 'segments')))
      case 'shape.stairs': return stairsMesh(num(node, 'width'), num(node, 'height'), num(node, 'depth'), Math.min(80, num(node, 'steps')))
      case 'shape.arch': return archMesh(num(node, 'width'), num(node, 'height'), num(node, 'depth'), num(node, 'opening'), num(node, 'spring'), Math.min(48, num(node, 'segments')))
      case 'edit.transform': {
        const move = vec(node, 'move'), size = vec(node, 'scale')
        const angles = vec(node, 'rotate').map((value) => value * RAD) as Point
        const moved = mapVertices(mesh(node), (point) => { const p = rotatePoint([point[0] * size[0], point[1] * size[1], point[2] * size[2]], angles); return [p[0] + move[0], p[1] + move[1], p[2] + move[2]] })
        return size[0] * size[1] * size[2] < 0 ? { ...moved, f: moved.f.map((loop) => [...loop].reverse()) } : moved
      }
      case 'edit.bevel': {
        const source = mesh(node)
        const limit = Math.cos(num(node, 'angle') * RAD)
        const sharp = [...edgeFaces(source)].filter(([, faces]) => faces.length === 2 && dot(faceNormal(source, faces[0]), faceNormal(source, faces[1])) < limit).map(([key]) => key)
        return bevelEdges(source, sharp, num(node, 'amount')).mesh
      }
      case 'edit.subdivide': {
        let result = mesh(node)
        for (let i = 0; i < Math.min(4, Math.round(num(node, 'levels'))); i++) {
          if (result.f.length * 4 > MAX_MESH_FACES) throw new Error('Сглаживание превышает предел граней модели')
          result = subdivide(result, field(node, 'smooth') !== false)
        }
        return result
      }
      case 'edit.noise': {
        const source = mesh(node)
        const amount = num(node, 'amount'), frequency = num(node, 'scale'), octaves = Math.max(1, Math.min(8, Math.round(num(node, 'octaves')))), seed = Math.round(num(node, 'seed'))
        const up = field(node, 'mode') === 'up', ridged = field(node, 'ridged') === true
        const normals = up ? [] : vertexNormals(source)
        return mapVertices(source, (point, index) => {
          const value = fbm3(point[0] * frequency, up ? 0 : point[1] * frequency, point[2] * frequency, octaves, seed, ridged) * amount
          const direction = up ? ([0, 1, 0] as Point) : normals[index]
          return [point[0] + direction[0] * value, point[1] + direction[1] * value, point[2] + direction[2] * value]
        })
      }
      case 'edit.taper': case 'edit.twist': case 'edit.bend': {
        const source = mesh(node)
        const { min, max } = bounds(source)
        const height = Math.max(1e-6, max[1] - min[1])
        if (node.type === 'edit.taper') { const k = num(node, 'amount'); return mapVertices(source, ([x, y, z]) => { const s = 1 + (k - 1) * ((y - min[1]) / height); return [x * s, y, z * s] }) }
        const angle = num(node, 'angle') * RAD
        if (node.type === 'edit.twist') return mapVertices(source, ([x, y, z]) => { const a = angle * ((y - min[1]) / height), c = Math.cos(a), s = Math.sin(a); return [x * c - z * s, y, x * s + z * c] })
        if (Math.abs(angle) < 1e-4) return source
        const radius = height / angle
        return mapVertices(source, ([x, y, z]) => { const a = ((y - min[1]) / height) * angle; return [radius - (radius - x) * Math.cos(a), min[1] + (radius - x) * Math.sin(a), z] })
      }
      case 'edit.smooth': return { ...mesh(node), smooth: Math.max(0, Math.min(180, num(node, 'angle'))) }
      case 'edit.material': { const source = mesh(node); return setFaceSlot(source, new Set(source.f.keys()), Math.max(0, Math.min(31, Math.round(num(node, 'slot'))))) }
      case 'array.linear': { const step = vec(node, 'offset'); return repeat(mesh(node), num(node, 'count'), (point, i) => [point[0] + step[0] * i, point[1] + step[1] * i, point[2] + step[2] * i]) }
      case 'array.radial': {
        const count = Math.max(1, Math.round(num(node, 'count'))), radius = num(node, 'radius'), sweep = num(node, 'sweep') * RAD
        const full = Math.abs(Math.abs(sweep) - Math.PI * 2) < 1e-6
        return repeat(mesh(node), count, (point, i) => rotatePoint([point[0] + radius, point[1], point[2]], [0, -(sweep * i) / (full ? count : Math.max(1, count - 1)), 0]))
      }
      case 'array.mirror': {
        const source = mesh(node)
        const mirrored = mirrorMesh(source, field(node, 'axis') === 'y' ? 1 : field(node, 'axis') === 'z' ? 2 : 0)
        return field(node, 'keep') === false ? mirrored : mergeMeshes([source, mirrored])
      }
      case 'combine.join': return mergeMeshes(['a', 'b', 'c', 'd'].map((pin) => mesh(node, pin)).filter((item) => item.f.length))
      case 'combine.boolean': return booleanMesh(mesh(node, 'a'), mesh(node, 'b'), field(node, 'mode') as BooleanMode, triangulateLoop)
      case 'value.number': return Number(field(node, 'value')) || 0
      case 'value.vector': return [num(node, 'x'), num(node, 'y'), num(node, 'z')]
      case 'value.math': {
        const a = num(node, 'a'), b = num(node, 'b')
        switch (field(node, 'op')) { case 'sub': return a - b; case 'mul': return a * b; case 'div': return b ? a / b : 0; case 'min': return Math.min(a, b); case 'max': return Math.max(a, b); default: return a + b }
      }
      default: throw new Error(`Узел «${node.type}» не исполняется`)
    }
  }
  const result = run(sink)
  if (!result || typeof result !== 'object' || Array.isArray(result)) return EMPTY
  if (result.f.length > MAX_MESH_FACES) throw new Error('Модель превышает предел граней')
  return result
}

export const defaultGeometryGraph = (): Graph => ({
  version: 1,
  nodes: [
    { id: 'n1', type: 'shape.box', x: 40, y: 80 },
    { id: 'n2', type: 'edit.bevel', x: 300, y: 80 },
    { id: 'out', type: 'output.mesh', x: 560, y: 80 },
  ],
  links: [{ id: 'l1', from: 'n1', out: 'mesh', to: 'n2', in: 'mesh' }, { id: 'l2', from: 'n2', out: 'mesh', to: 'out', in: 'mesh' }],
})
