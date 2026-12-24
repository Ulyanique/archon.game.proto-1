import * as THREE from 'three'

type Warmer = Pick<THREE.WebGLRenderer, 'compileAsync' | 'setRenderTarget' | 'getRenderTarget'>
/** Дольше этого запуск не ждём: лучше короткий рывок, чем зависший экран. */
const LIMIT_MS = 6000

const canWarm = (renderer: unknown): renderer is Warmer => typeof (renderer as Warmer | undefined)?.compileAsync === 'function'
const limited = (work: Promise<unknown>) => Promise.race([work, new Promise((done) => setTimeout(done, LIMIT_MS))])

/**
 * Шейдер зависит от цели рисования (HDR-буфер или экран), поэтому сборка идёт с той же целью,
 * что и настоящий кадр. Отправка синхронная, ожидание — нет.
 */
export async function prewarmScene(renderer: unknown, scene: THREE.Object3D, camera: THREE.Camera, lights: THREE.Scene, target: THREE.WebGLRenderTarget | null) {
  if (!canWarm(renderer)) return
  const previous = renderer.getRenderTarget()
  let work: Promise<unknown>
  try {
    renderer.setRenderTarget(target)
    work = renderer.compileAsync(scene, camera, lights)
  } finally { renderer.setRenderTarget(previous) }
  await limited(work.catch((error) => console.warn('Прогрев шейдеров пропущен', error)))
}

/** По одному треугольнику на материал: шейдер собирается, хотя предметов с этим материалом ещё нет. */
export function warmGroup(materials: Iterable<THREE.Material>) {
  const group = new THREE.Group(), geometries: THREE.BufferGeometry[] = []
  const triangle = (colors: boolean) => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1], 3))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2))
    if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(9).fill(1), 3))
    geometries.push(geometry)
    return geometry
  }
  const plain = triangle(false), colored = triangle(true)
  for (const material of new Set(materials)) {
    const colors = 'vertexColors' in material && material.vertexColors === true
    const mesh = material instanceof THREE.PointsMaterial ? new THREE.Points(colors ? colored : plain, material)
      : material instanceof THREE.LineBasicMaterial ? new THREE.LineSegments(plain, material) : new THREE.Mesh(colors ? colored : plain, material)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  return { group, dispose: () => geometries.forEach((geometry) => geometry.dispose()) }
}
