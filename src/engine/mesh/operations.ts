import {
  add, centroid, compact, cross, dot, edgeFaces, edgeKey, faceAreaVector, faceNormal, length, lerp, mapVertices, normalize, parseEdge, scale, slotOf, sub, weld,
  type Point, type PolyMesh,
} from './poly-mesh'

/** Результат операции вместе с новым выделением — следующий жест продолжает работу с ним. */
export interface MeshEdit { mesh: PolyMesh; faces?: number[]; edges?: string[]; vertices?: number[] }

const withFaces = (mesh: PolyMesh, v: Point[], f: number[][], m: number[]): PolyMesh => ({
  v, f, ...(m.some(Boolean) ? { m } : {}), ...(mesh.smooth ? { smooth: mesh.smooth } : {}),
})
const slots = (mesh: PolyMesh) => mesh.f.map((_, face) => slotOf(mesh, face))

export function moveVertices(mesh: PolyMesh, vertices: ReadonlySet<number>, transform: (point: Point) => Point): PolyMesh {
  return mapVertices(mesh, (point, index) => (vertices.has(index) ? transform(point) : point))
}

/** Выдавливает область граней как целое: внутренние рёбра не создают перегородок. */
export function extrudeFaces(mesh: PolyMesh, faces: readonly number[], amount: number | Point): MeshEdit {
  const region = new Set(faces)
  if (!region.size) return { mesh, faces: [] }
  const v = mesh.v.map((point): Point => [...point])
  const f = mesh.f.map((loop) => [...loop])
  const m = slots(mesh)
  const normals = new Map<number, Point>()
  for (const face of region) for (const index of mesh.f[face]) normals.set(index, add(normals.get(index) ?? [0, 0, 0], normalize(faceAreaVector(mesh, face))))
  const top = new Map<number, number>()
  for (const [index, normal] of normals) {
    let offset: Point
    if (typeof amount === 'number') {
      const direction = normalize(normal)
      // Компенсация угла: смежные грани остаются на расстоянии amount, а не укорачиваются.
      const owner = [...region].find((face) => mesh.f[face].includes(index))!
      const cosine = Math.max(0.25, dot(direction, faceNormal(mesh, owner)))
      offset = scale(direction, amount / cosine)
    } else offset = amount
    top.set(index, v.length)
    v.push(add(mesh.v[index], offset))
  }
  const count = new Map<string, number>()
  for (const face of region) mesh.f[face].forEach((a, i, loop) => { const key = edgeKey(a, loop[(i + 1) % loop.length]); count.set(key, (count.get(key) ?? 0) + 1) })
  for (const face of region) {
    const loop = mesh.f[face]
    loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length]
      if (count.get(edgeKey(a, b)) !== 1) return
      f.push([a, b, top.get(b)!, top.get(a)!])
      m.push(slotOf(mesh, face))
    })
    f[face] = loop.map((index) => top.get(index)!)
  }
  const result = compactKeeping(withFaces(mesh, v, f, m), [...region])
  return { mesh: result.mesh, faces: result.faces }
}

/** compact() с отслеживанием номеров граней, которые должны остаться выделенными. */
function compactKeeping(mesh: PolyMesh, faces: readonly number[]): { mesh: PolyMesh; faces: number[] } {
  const keep = new Set(faces)
  const kept: number[] = []
  let next = 0
  mesh.f.forEach((loop, face) => {
    const clean = loop.filter((index, i) => index !== loop[(i + 1) % loop.length])
    if (new Set(clean).size < 3) return
    if (keep.has(face)) kept.push(next)
    next++
  })
  return { mesh: compact(mesh), faces: kept }
}

/** Точка угла грани, смещённая внутрь на d1 и d2 от двух прилегающих рёбер. */
function insetCorner(previous: Point, point: Point, next: Point, normal: Point, d1: number, d2: number): Point {
  const a = normalize(sub(point, previous))
  const b = normalize(sub(next, point))
  const inA = cross(normal, a)
  const inB = cross(normal, b)
  const sine = dot(cross(a, b), normal)
  if (Math.abs(sine) < 1e-4) return add(point, scale(normalize(add(inA, inB)), Math.max(d1, d2)))
  // Пересечение двух линий, параллельных рёбрам: P + a·s + inA·d1 = P + b·t + inB·d2.
  const s = dot(cross(sub(scale(inB, d2), scale(inA, d1)), b), normal) / sine
  return add(point, add(scale(a, s), scale(inA, d1)))
}

export function insetFaces(mesh: PolyMesh, faces: readonly number[], amount: number): MeshEdit {
  const v = mesh.v.map((point): Point => [...point])
  const f = mesh.f.map((loop) => [...loop])
  const m = slots(mesh)
  const done: number[] = []
  for (const face of new Set(faces)) {
    const loop = mesh.f[face]
    const normal = faceNormal(mesh, face)
    const inner = loop.map((index, i) => {
      v.push(insetCorner(mesh.v[loop[(i - 1 + loop.length) % loop.length]], mesh.v[index], mesh.v[loop[(i + 1) % loop.length]], normal, amount, amount))
      return v.length - 1
    })
    loop.forEach((a, i) => { const j = (i + 1) % loop.length; f.push([a, loop[j], inner[j], inner[i]]); m.push(slotOf(mesh, face)) })
    f[face] = inner
    done.push(face)
  }
  return { mesh: withFaces(mesh, v, f, m), faces: done }
}

/**
 * Фаска на рёбрах. Каждая грань сжимается внутрь, рёбра превращаются в полосы, вершины — в
 * многоугольные заглушки; совпавшие точки свариваются. Сетка остаётся замкнутой по построению.
 */
export function bevelEdges(mesh: PolyMesh, edges: Iterable<string>, amount: number): MeshEdit {
  const adjacency = edgeFaces(mesh)
  const selected = new Set([...edges].filter((key) => adjacency.get(key)?.length === 2))
  if (!selected.size || amount <= 0) return { mesh }
  const v: Point[] = []
  const f: number[][] = []
  const m: number[] = []
  const corners = new Map<string, number>()
  mesh.f.forEach((loop, face) => {
    const normal = faceNormal(mesh, face)
    f.push(loop.map((index, i) => {
      const previous = loop[(i - 1 + loop.length) % loop.length], next = loop[(i + 1) % loop.length]
      const d1 = selected.has(edgeKey(previous, index)) ? amount : 0
      const d2 = selected.has(edgeKey(index, next)) ? amount : 0
      const limit = Math.min(length(sub(mesh.v[previous], mesh.v[index])), length(sub(mesh.v[next], mesh.v[index]))) * 0.49
      const point = d1 || d2 ? insetCorner(mesh.v[previous], mesh.v[index], mesh.v[next], normal, Math.min(d1, limit), Math.min(d2, limit)) : mesh.v[index]
      v.push([...point])
      corners.set(`${face}:${index}`, v.length - 1)
      return v.length - 1
    }))
    m.push(slotOf(mesh, face))
  })
  const bevelStart = f.length
  // Полоса вдоль каждого ребра: ориентация противоположна соседним граням.
  const following = new Map<string, number>()
  mesh.f.forEach((loop, face) => loop.forEach((a, i) => following.set(`${a}>${loop[(i + 1) % loop.length]}`, face)))
  for (const [key, owners] of adjacency) {
    if (owners.length !== 2) continue
    const [a, b] = parseEdge(key)
    const one = following.get(`${a}>${b}`), two = following.get(`${b}>${a}`)
    if (one === undefined || two === undefined) continue
    f.push([corners.get(`${one}:${b}`)!, corners.get(`${one}:${a}`)!, corners.get(`${two}:${a}`)!, corners.get(`${two}:${b}`)!])
    m.push(slotOf(mesh, one))
  }
  // Заглушка вершины: обходим грани вокруг неё через общие рёбра.
  const around = new Map<number, number>()
  mesh.f.forEach((loop, face) => loop.forEach((index) => { if (!around.has(index)) around.set(index, face) }))
  for (const [index, first] of around) {
    const fan: number[] = []
    let face: number | undefined = first
    for (let guard = 0; face !== undefined && guard < 64; guard++) {
      fan.push(corners.get(`${face}:${index}`)!)
      const loop: number[] = mesh.f[face]
      const previous = loop[(loop.indexOf(index) - 1 + loop.length) % loop.length]
      face = following.get(`${index}>${previous}`)
      if (face === first) break
    }
    if (face === first && fan.length >= 3) { f.push(fan); m.push(slotOf(mesh, first)) }
  }
  const result = weld(withFaces(mesh, v, f, m), 1e-5)
  return { mesh: { ...result, smooth: Math.max(mesh.smooth ?? 0, 30) }, faces: result.f.map((_, face) => face).filter((face) => face >= bevelStart) }
}

/** Кольцевой разрез через четырёхугольники, начиная с ребра. */
export function loopCut(mesh: PolyMesh, start: string, position = 0.5): MeshEdit {
  const adjacency = edgeFaces(mesh)
  if (!adjacency.has(start)) return { mesh }
  const cuts = new Map<string, [number, number]>()
  const faces = new Set<number>()
  const [a, b] = parseEdge(start)
  cuts.set(start, [a, b])
  const queue: string[] = [start]
  while (queue.length) {
    const key = queue.pop()!
    const [from] = cuts.get(key)!
    for (const face of adjacency.get(key) ?? []) {
      const loop = mesh.f[face]
      if (faces.has(face) || loop.length !== 4) continue
      faces.add(face)
      const i = loop.findIndex((index, at) => edgeKey(index, loop[(at + 1) % 4]) === key)
      // Направление переносится через грань, чтобы разрез оставался на одной доле всех рёбер.
      const opposite: [number, number] = loop[i] === from ? [loop[(i + 3) % 4], loop[(i + 2) % 4]] : [loop[(i + 2) % 4], loop[(i + 3) % 4]]
      const next = edgeKey(opposite[0], opposite[1])
      if (!cuts.has(next)) { cuts.set(next, opposite); queue.push(next) }
    }
  }
  const v = mesh.v.map((point): Point => [...point])
  const middle = new Map<string, number>()
  for (const [key, [from, to]] of cuts) { middle.set(key, v.length); v.push(lerp(mesh.v[from], mesh.v[to], position)) }
  const f: number[][] = []
  const m: number[] = []
  const edges: string[] = []
  mesh.f.forEach((loop, face) => {
    if (faces.has(face)) {
      const i = loop.findIndex((index, at) => middle.has(edgeKey(index, loop[(at + 1) % 4])) && middle.has(edgeKey(loop[(at + 2) % 4], loop[(at + 3) % 4])))
      const [p, q, r, s] = [0, 1, 2, 3].map((offset) => loop[(i + offset) % 4])
      const one = middle.get(edgeKey(p, q))!, two = middle.get(edgeKey(r, s))!
      f.push([p, one, two, s], [one, q, r, two])
      m.push(slotOf(mesh, face), slotOf(mesh, face))
      edges.push(edgeKey(one, two))
      return
    }
    // Соседняя грань, у которой разрезано ребро, получает новую вершину без T-стыка.
    f.push(loop.flatMap((index, i) => { const cut = middle.get(edgeKey(index, loop[(i + 1) % loop.length])); return cut === undefined ? [index] : [index, cut] }))
    m.push(slotOf(mesh, face))
  })
  return { mesh: withFaces(mesh, v, f, m), edges, vertices: [...middle.values()] }
}

/** Подразделение: smooth=true — Катмулл — Кларк, иначе плоское деление. */
export function subdivide(mesh: PolyMesh, smooth = true): PolyMesh {
  const adjacency = edgeFaces(mesh)
  const v = mesh.v.map((point): Point => [...point])
  const facePoint = mesh.f.map((loop) => { v.push(centroid(mesh, loop)); return v.length - 1 })
  const edgePoint = new Map<string, number>()
  for (const [key, faces] of adjacency) {
    const [a, b] = parseEdge(key)
    const mid = lerp(mesh.v[a], mesh.v[b], 0.5)
    v.push(smooth && faces.length === 2 ? lerp(mid, lerp(v[facePoint[faces[0]]], v[facePoint[faces[1]]], 0.5), 0.5) : mid)
    edgePoint.set(key, v.length - 1)
  }
  if (smooth) {
    const touchingFaces = new Map<number, number[]>()
    mesh.f.forEach((loop, face) => loop.forEach((index) => touchingFaces.set(index, [...(touchingFaces.get(index) ?? []), face])))
    const touchingEdges = new Map<number, string[]>()
    for (const key of adjacency.keys()) for (const index of parseEdge(key)) touchingEdges.set(index, [...(touchingEdges.get(index) ?? []), key])
    mesh.v.forEach((point, index) => {
      const edges = touchingEdges.get(index) ?? []
      const boundary = edges.filter((key) => adjacency.get(key)!.length !== 2)
      if (boundary.length) {
        const mids = boundary.map((key) => { const [a, b] = parseEdge(key); return lerp(mesh.v[a], mesh.v[b], 0.5) })
        const sum = mids.reduce((total, item) => add(total, item), [0, 0, 0] as Point)
        v[index] = lerp(point, scale(sum, 1 / mids.length), 0.5)
        return
      }
      const faces = touchingFaces.get(index) ?? []
      const n = faces.length
      if (n < 3) return
      const F = scale(faces.reduce((total, face) => add(total, v[facePoint[face]]), [0, 0, 0] as Point), 1 / n)
      const R = scale(edges.reduce((total, key) => { const [a, b] = parseEdge(key); return add(total, lerp(mesh.v[a], mesh.v[b], 0.5)) }, [0, 0, 0] as Point), 1 / edges.length)
      v[index] = scale(add(add(F, scale(R, 2)), scale(point, n - 3)), 1 / n)
    })
  }
  const f: number[][] = []
  const m: number[] = []
  mesh.f.forEach((loop, face) => loop.forEach((index, i) => {
    const next = edgePoint.get(edgeKey(index, loop[(i + 1) % loop.length]))!
    const previous = edgePoint.get(edgeKey(loop[(i - 1 + loop.length) % loop.length], index))!
    f.push([index, next, facePoint[face], previous])
    m.push(slotOf(mesh, face))
  }))
  return { ...withFaces(mesh, v, f, m), ...(smooth ? { smooth: Math.max(60, mesh.smooth ?? 0) } : {}) }
}

export function deleteFaces(mesh: PolyMesh, faces: ReadonlySet<number>): PolyMesh {
  const keep = mesh.f.map((_, face) => face).filter((face) => !faces.has(face))
  return compact(withFaces(mesh, mesh.v, keep.map((face) => mesh.f[face]), keep.map((face) => slotOf(mesh, face))))
}

export function deleteVertices(mesh: PolyMesh, vertices: ReadonlySet<number>): PolyMesh {
  return deleteFaces(mesh, new Set(mesh.f.flatMap((loop, face) => (loop.some((index) => vertices.has(index)) ? [face] : []))))
}

/** Стягивает выделенные вершины в общую точку. */
export function collapseVertices(mesh: PolyMesh, vertices: readonly number[]): MeshEdit {
  if (vertices.length < 2) return { mesh }
  const target = vertices[0]
  const group = new Set(vertices)
  const v = mesh.v.map((point, index): Point => (index === target ? centroid(mesh, vertices) : point))
  return { mesh: compact({ ...mesh, v, f: mesh.f.map((loop) => loop.map((index) => (group.has(index) ? target : index))) }) }
}

/** Закрывает каждый открытый контур одной гранью. */
export function fillHoles(mesh: PolyMesh): MeshEdit {
  const directed = new Set(mesh.f.flatMap((loop) => loop.map((a, i) => `${a}>${loop[(i + 1) % loop.length]}`)))
  const next = new Map<number, number>()
  for (const edge of directed) { const [a, b] = edge.split('>').map(Number); if (!directed.has(`${b}>${a}`)) next.set(b, a) }
  const f = mesh.f.map((loop) => [...loop])
  const m = slots(mesh)
  const faces: number[] = []
  while (next.size) {
    const start = next.keys().next().value as number
    const loop = [start]
    let current = next.get(start)
    next.delete(start)
    while (current !== undefined && current !== start && loop.length < 512) { loop.push(current); const following = next.get(current); next.delete(current); current = following }
    if (loop.length >= 3 && current === start) { faces.push(f.length); f.push(loop); m.push(0) }
  }
  return { mesh: withFaces(mesh, mesh.v, f, m), faces }
}

/**
 * Прямоугольник на грани (рабочий приём SketchUp): внутренний контур отделяется в новую грань,
 * которую сразу можно тянуть. origin — любая точка плоскости, u/v — её ортонормированный базис.
 */
export function drawRectOnFace(mesh: PolyMesh, face: number, origin: Point, u: Point, w: Point, size: [number, number], triangulate: (outer: [number, number][], hole: [number, number][]) => number[][]): MeshEdit {
  const loop = mesh.f[face]
  const project = (point: Point): [number, number] => { const d = sub(point, origin); return [dot(d, u), dot(d, w)] }
  const outer = loop.map((index) => project(mesh.v[index]))
  const [x0, x1] = [Math.min(0, size[0]), Math.max(0, size[0])]
  const [y0, y1] = [Math.min(0, size[1]), Math.max(0, size[1])]
  if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return { mesh }
  const signed = outer.reduce((sum, [x, y], i) => { const [nx, ny] = outer[(i + 1) % outer.length]; return sum + x * ny - nx * y }, 0)
  let rect: [number, number][] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
  if (signed < 0) rect = rect.reverse()
  const v = mesh.v.map((point): Point => [...point])
  const inner = rect.map(([x, y]) => { v.push(add(origin, add(scale(u, x), scale(w, y)))); return v.length - 1 })
  const indices = [...loop, ...inner]
  const f = mesh.f.map((item) => [...item])
  const m = slots(mesh)
  for (const triangle of triangulate(outer, rect)) {
    const mapped = triangle.map((index) => indices[index])
    const n = cross(sub(v[mapped[1]], v[mapped[0]]), sub(v[mapped[2]], v[mapped[0]]))
    if (length(n) < 1e-10) continue
    f.push(dot(n, faceNormal(mesh, face)) < 0 ? mapped.reverse() : mapped)
    m.push(slotOf(mesh, face))
  }
  f[face] = inner
  return { mesh: withFaces(mesh, v, f, m), faces: [face] }
}

export function mirrorMesh(mesh: PolyMesh, axis: 0 | 1 | 2): PolyMesh {
  const flipped = mapVertices(mesh, (point) => { const next: Point = [...point]; next[axis] = -next[axis]; return next })
  return { ...flipped, f: flipped.f.map((loop) => [...loop].reverse()) }
}

export function setFaceSlot(mesh: PolyMesh, faces: ReadonlySet<number>, slot: number): PolyMesh {
  const m = slots(mesh).map((value, face) => (faces.has(face) ? slot : value))
  return withFaces(mesh, mesh.v, mesh.f, m)
}

/** Объём со знаком: положительный у замкнутой сетки с нормалями наружу. */
export function signedVolume(mesh: PolyMesh): number {
  let volume = 0
  for (const loop of mesh.f) for (let i = 1; i + 1 < loop.length; i++) volume += dot(mesh.v[loop[0]], cross(mesh.v[loop[i]], mesh.v[loop[i + 1]]))
  return volume / 6
}

/** Замкнута и согласованно ориентирована: каждое ребро встречается один раз в каждую сторону. */
export function isClosed(mesh: PolyMesh): boolean {
  const directed = new Map<string, number>()
  for (const loop of mesh.f) loop.forEach((a, i) => { const key = `${a}>${loop[(i + 1) % loop.length]}`; directed.set(key, (directed.get(key) ?? 0) + 1) })
  return [...directed].every(([key, count]) => count === 1 && directed.get(key.split('>').reverse().join('>')) === 1)
}
