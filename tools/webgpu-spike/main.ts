/**
 * Разведочный стенд WebGPU (только dev, в production-сборку не входит: страница не в inputs).
 *
 * Вопрос стенда: что из наших приёмов шейдеров переживёт WebGPURenderer из three 0.187?
 *  a) обычный MeshStandardMaterial — базовая линия;
 *  b) сырой ShaderMaterial в GLSL1 (приём облаков/звёзд);
 *  c) замена глобального ShaderChunk.fog_fragment (приём installAir) — «громкая» версия
 *     (пурпурный туман) + чтение пикселя из рендер-таргета: применилась ли замена на самом деле;
 *  d) GLSL-инъекция через onBeforeCompile (приём surfaceDetail/groundDetail) — тоже «громко»
 *     (чистый пурпурный куб) и пиксель на проверку.
 * Каждый образец рендерится своим рендерером: на программных реализациях WebGPU
 * (SwiftShader стенда) устройство капризно, и общий рендерер отравлял бы образцы.
 * Итог — JSON в #report; заголовок становится «webgpu-spike done» для QA-скриптов.
 *
 * Оговорка: в dev vite предсобирает зависимости; входы three и three/webgpu могут получить
 * разные копии three.core.js, тогда образец (c) окажется неконклюзивным именно в dev —
 * для production-пути проверка повторяется собранным бандлом. На headless SwiftShader
 * центральный пиксель возвращается прозрачным (канвас уже очищен композитором), поэтому
 * подтверждение эффекта пиксель-в-пиксель — только на настоящем GPU.
 */
import * as THREE from 'three/webgpu'
import { ShaderChunk as CoreShaderChunk } from 'three'
import { probeWebGPU } from '../../src/engine/webgpu-probe'

const errors: string[] = []
const origError = console.error.bind(console)
console.error = (...args: unknown[]) => {
  errors.push(args.map((a) => (a instanceof Error ? a.message : String(a))).join(' ').slice(0, 400))
  origError(...args)
}
window.addEventListener('unhandledrejection', (e) => {
  errors.push('unhandledrejection: ' + String(e.reason instanceof Error ? e.reason.message : e.reason).slice(0, 400))
})

const report: Record<string, unknown> = {}
function finish(extra: Record<string, unknown>) {
  Object.assign(report, extra)
  report.errorsTotal = errors.length
  const el = document.getElementById('report')
  if (el) el.textContent = JSON.stringify(report, null, 2)
  document.title = 'webgpu-spike done'
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function baseScene(): { scene: THREE.Scene; camera: THREE.PerspectiveCamera } {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#2a343c')
  const camera = new THREE.PerspectiveCamera(60, 640 / 360, 0.1, 100)
  camera.position.set(3, 2, 4)
  camera.lookAt(0, 0.5, 0)
  const sun = new THREE.DirectionalLight(0xffffff, 3)
  sun.position.set(2, 4, 1)
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x444444, 0.6))
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.1, 6),
    new THREE.MeshStandardMaterial({ color: '#7a6a55', roughness: 1 }),
  )
  ground.position.y = -0.05
  scene.add(ground)
  return { scene, camera }
}

function cube(scene: THREE.Scene, x: number, material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), material)
  mesh.position.set(x, 0.5, 0)
  scene.add(mesh)
}

async function makeRenderer() {
  const renderer = new THREE.WebGPURenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setSize(640, 360)
  document.body.appendChild(renderer.domElement)
  await wait(200)
  return renderer
}

/** Рендер образца на канвас своим рендерером; возвращает факт и срезанные ошибки. */
async function renderSample(build: (scene: THREE.Scene) => void): Promise<Record<string, unknown>> {
  const { scene, camera } = baseScene()
  build(scene)
  const renderer = await makeRenderer()
  const before = errors.length
  const t0 = performance.now()
  let thrown = ''
  try {
    await renderer.compileAsync(scene, camera)
    renderer.render(scene, camera)
    await wait(600)
  } catch (e) {
    thrown = e instanceof Error ? e.message : String(e)
  }
  const mine = errors.slice(before)
  const result = {
    ok: !thrown && mine.length === 0,
    threw: thrown || undefined,
    ms: Math.round(performance.now() - t0),
    consoleErrors: mine.slice(0, 4),
  }
  renderer.dispose()
  renderer.domElement.remove()
  await wait(400)
  return result
}

/**
 * Тот же образец маленьким канвасом впритык к кубу; центральный пиксель читается
 * синхронным drawImage в 2D-канвас сразу после рендера: WebGLRenderTarget на WebGPU-
 * бэкенде кадр не отдаёт (падает на format), а канвас в том же таске ещё копируется.
 */
async function samplePixel(
  build: (scene: THREE.Scene) => void,
  camPos: [number, number, number],
): Promise<Record<string, unknown>> {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#2a343c')
  const sun = new THREE.DirectionalLight(0xffffff, 3)
  sun.position.set(2, 4, 1)
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x444444, 0.6))
  build(scene)
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100)
  camera.position.set(...camPos)
  camera.lookAt(1.6, 0.5, 0)
  const renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance' })
  renderer.setSize(64, 64)
  document.body.appendChild(renderer.domElement)
  await wait(200)
  let pixel: number[] | string = 'no-readback'
  try {
    await renderer.compileAsync(scene, camera)
    renderer.render(scene, camera)
    const copy = document.createElement('canvas')
    copy.width = 64
    copy.height = 64
    const ctx = copy.getContext('2d')
    if (!ctx) throw new Error('нет 2d контекста')
    ctx.drawImage(renderer.domElement, 0, 0)
    const data = ctx.getImageData(32, 32, 1, 1).data
    pixel = [data[0], data[1], data[2], data[3]]
  } catch (e) {
    pixel = 'error: ' + (e instanceof Error ? e.message : String(e))
  }
  renderer.dispose()
  renderer.domElement.remove()
  await wait(400)
  return { centerPixel: pixel }
}

async function main() {
  const probe = await probeWebGPU()
  report.probe = probe
  if (!probe.available) {
    finish({ rendered: false, note: 'WebGPU недоступен в этом браузере/окружении' })
    return
  }

  const samples: Record<string, unknown> = {}

  samples.plain = await renderSample((scene) => {
    cube(scene, -1.6, new THREE.MeshStandardMaterial({ color: '#b05838', roughness: 0.9 }))
  })

  samples.rawShaderMaterial = await renderSample((scene) => {
    const material = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() { gl_FragColor = vec4( vUv.x, 0.4, 1.0 - vUv.y, 1.0 ); }`,
    })
    cube(scene, 0, material)
  })

  const oliveFog = (scene: THREE.Scene) => {
    scene.fog = new THREE.FogExp2(0x889988, 0.06)
    cube(scene, 1.6, new THREE.MeshStandardMaterial({ color: '#9a8a4a', roughness: 0.9 }))
  }
  if (CoreShaderChunk && typeof CoreShaderChunk.fog_fragment === 'string') {
    // Громко: если замена дойдёт до бэкенда, куб на дистанции 9 м заметно подмешается в пурпур.
    CoreShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 1.0, 0.0, 1.0 ), clamp( fogFactor * 1.4, 0.0, 1.0 ) );
#endif`
    samples.fogChunk = await renderSample(oliveFog)
    samples.fogChunkPixel = await samplePixel(oliveFog, [1.6, 0.7, 9])
  } else {
    samples.fogChunk = { ok: false, note: 'ShaderChunk не найден в импортах three' }
  }

  const magentaInjected = (scene: THREE.Scene) => {
    const material = new THREE.MeshStandardMaterial({ color: '#4a7a9a', roughness: 0.9 })
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n\tdiffuseColor.rgb = vec3( 1.0, 0.0, 1.0 );',
      )
    }
    cube(scene, 1.6, material)
  }
  samples.glsOnBeforeCompile = await renderSample(magentaInjected)
  samples.glslPixel = await samplePixel(magentaInjected, [1.6, 0.5, 3])

  finish({ rendered: true, samples })
}

void main()
