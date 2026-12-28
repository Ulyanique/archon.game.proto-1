import assert from 'node:assert/strict'
import { archMesh, boxMesh, coneMesh, cylinderMesh, latheMesh, planeMesh, prismMesh, sphereMesh, stairsMesh, torusMesh, tubeMesh, wedgeMesh } from '../src/engine/mesh/primitives'
import { bevelEdges, collapseVertices, deleteFaces, drawRectOnFace, extrudeFaces, fillHoles, insetFaces, isClosed, loopCut, mirrorMesh, moveVertices, signedVolume, subdivide } from '../src/engine/mesh/operations'
import { booleanMesh } from '../src/engine/mesh/csg'
import { bounds, edgeFaces, faceNormal, isPolyMesh, mapVertices, weld, type PolyMesh } from '../src/engine/mesh/poly-mesh'
import { polyToGeometry, geometryToPoly } from '../src/engine/mesh/to-geometry'
import { triangulateLoop, triangulateWithHole } from '../src/engine/mesh/triangulate'

const near = (actual: number, expected: number, tolerance = 1e-6, message = '') => assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} ≠ ${expected}`)
const solid = (mesh: PolyMesh, name: string, volume?: number, tolerance = 1e-6) => {
  assert.ok(isPolyMesh(mesh), `${name}: формат`)
  assert.ok(isClosed(mesh), `${name}: сетка замкнута и ориентирована`)
  assert.ok(signedVolume(mesh) > 0, `${name}: нормали наружу (${signedVolume(mesh)})`)
  if (volume !== undefined) near(signedVolume(mesh), volume, tolerance, `${name}: объём`)
}

solid(boxMesh(2, 3, 4), 'куб', 24)
solid(cylinderMesh(1, 2, 64), 'цилиндр', Math.PI * 2, 0.02)
solid(coneMesh(1, 0, 3, 64), 'конус', Math.PI, 0.02)
solid(coneMesh(1, 0.5, 1, 32), 'усечённый конус')
solid(sphereMesh(1, 48, 24), 'сфера', (4 / 3) * Math.PI, 0.04)
solid(torusMesh(1, 0.25, 48, 24), 'тор', 2 * Math.PI ** 2 * 0.0625, 0.03)
solid(tubeMesh(1, 0.2, 2, 64), 'труба', Math.PI * (1 - 0.64) * 2, 0.02)
solid(wedgeMesh(1, 1, 1), 'клин', 0.5)
solid(stairsMesh(1, 2, 4, 8), 'лестница', 1 * 4 * 2 * (9 / 16))
solid(archMesh(2.4, 3, 0.4, 1.4, 1.6, 24), 'арка')
solid(prismMesh([[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]], 1), 'невыпуклая призма', 3)
solid(latheMesh([[0, 0], [1, 0.2], [0.4, 1], [0, 1.2]], 16), 'тело вращения')

const box = boxMesh(2, 2, 2)
const top = box.f.findIndex((_, face) => faceNormal(box, face)[1] > 0.9)
const raised = extrudeFaces(box, [top], 1)
solid(raised.mesh, 'выдавливание вверх', 12)
assert.deepEqual(faceNormal(raised.mesh, raised.faces![0]).map(Math.round), [0, 1, 0], 'выделение остаётся на вытянутой грани')
solid(extrudeFaces(raised.mesh, raised.faces!, -0.5).mesh, 'вдавливание', 10)
const quads = planeMesh(2, 2, 2, 2)
const patch = extrudeFaces(quads, [0, 1], 1)
assert.equal(patch.mesh.f.length, 4 + 6, 'область из двух граней не создаёт внутреннюю перегородку')

const inset = insetFaces(box, [top], 0.25)
solid(inset.mesh, 'вставка сохраняет объём', 8)
near(bounds({ v: inset.mesh.f[inset.faces![0]].map((i) => inset.mesh.v[i]), f: [] }).max[0], 0.75, 1e-9, 'вставка на точное расстояние')

const bevelled = bevelEdges(box, edgeFaces(box).keys(), 0.2)
solid(bevelled.mesh, 'фаска всех рёбер')
assert.equal(bevelled.mesh.f.length, 6 + 12 + 8, 'фаска куба: грани, полосы, углы')
assert.ok(signedVolume(bevelled.mesh) < 8 && signedVolume(bevelled.mesh) > 7, 'фаска снимает небольшую часть объёма')
solid(bevelEdges(box, [[...edgeFaces(box).keys()][0]], 0.3).mesh, 'фаска одного ребра', 8 - 0.5 * 0.3 * 0.3 * 2, 1e-6)

const cut = loopCut(box, '4:5', 0.25)
solid(cut.mesh, 'петлевой рез', 8)
assert.equal(cut.edges!.length, 4, 'рез опоясывает куб')
assert.equal(cut.mesh.f.length, 10)
assert.equal(new Set(cut.vertices!.map((index) => cut.mesh.v[index][0].toFixed(3))).size, 1, 'рез идёт на одной доле ребра')

const smooth = subdivide(subdivide(box))
solid(smooth, 'Катмулл — Кларк')
near(Math.abs(subdivide(box).v[0][0]), 5 / 9, 1e-9, 'угол куба после шага Катмулла — Кларка')
near(signedVolume(subdivide(box)), 10 / 3, 1e-9, 'объём после первого шага')
solid(subdivide(box, false), 'плоское деление', 8)

const open = deleteFaces(box, new Set([top]))
assert.ok(!isClosed(open))
solid(fillHoles(open).mesh, 'закрытие отверстия', 8)
solid(mirrorMesh(mapVertices(box, ([x, y, z]) => [x + 3, y, z]), 0), 'зеркало', 8)
assert.ok(collapseVertices(box, [4, 5]).mesh.f.length <= 6)
near(signedVolume(moveVertices(box, new Set([4, 5, 6, 7]), ([x, y, z]) => [x, y + 1, z])), 12, 1e-6, 'сдвиг вершин')

const rect = drawRectOnFace(box, top, [-0.5, 2, -0.5], [1, 0, 0], [0, 0, 1], [1, 1], triangulateWithHole)
solid(rect.mesh, 'прямоугольник на грани', 8)
solid(extrudeFaces(rect.mesh, rect.faces!, 1).mesh, 'push/pull прямоугольника', 9)
solid(extrudeFaces(rect.mesh, rect.faces!, -1).mesh, 'push/pull внутрь', 7)

const wall = boxMesh(4, 3, 0.3)
const hole = mapVertices(boxMesh(1, 2, 1), ([x, y, z]) => [x, y + 0.5, z])
const carved = booleanMesh(wall, hole, 'subtract', triangulateLoop)
near(signedVolume(carved), 4 * 3 * 0.3 - 1 * 2 * 0.3, 1e-4, 'булево вычитание проёма')
near(signedVolume(booleanMesh(boxMesh(2, 2, 2), mapVertices(boxMesh(2, 2, 2), ([x, y, z]) => [x + 1, y + 0.5, z + 0.25]), 'union', triangulateLoop)), 16 - 1 * 1.5 * 1.75, 1e-4, 'объединение')
near(signedVolume(booleanMesh(boxMesh(2, 2, 2), mapVertices(boxMesh(2, 2, 2), ([x, y, z]) => [x + 1, y + 0.5, z + 0.25]), 'intersect', triangulateLoop)), 1 * 1.5 * 1.75, 1e-4, 'пересечение')

const { geometry, triangleFace, slots } = polyToGeometry({ ...box, m: [0, 1, 0, 0, 0, 0] })
assert.equal(geometry.index!.count / 3, 12)
assert.equal(triangleFace.length, 12)
assert.deepEqual(slots, [0, 1])
assert.equal(geometry.groups.length, 2)
const restored = weld(geometryToPoly(geometry))
solid(restored, 'возврат из GPU-геометрии', 8)
assert.equal(isPolyMesh({ v: [[0, 0, 0]], f: [[0, 1, 2]] }), false, 'индекс за пределами отвергается')
console.log('STUDIO MESH OK: 12 примитивов, операции, булевы, GPU-представление')
