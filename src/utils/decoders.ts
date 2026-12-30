import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'

/**
 * Общие декодеры ассетов для GLTFLoader: Draco (геометрия) и Basis/KTX2 (текстуры).
 * Транскодеры вендорятся в `public/decoders/` из поставки three 0.187 (MIT) и раздаётся
 * вместе с игрой; пути строятся от `import.meta.env.BASE_URL`, а не от `document.baseURI`:
 * страница студии лежит в `/tools/studio.html`, и относительный путь уводил декодеры
 * в `/tools/decoders/`, где их нет. Для офлайн-запуска с `file://` сохраняем прежнюю
 * относительную схему (страницы в корне раздачи тогда находятся), как было у Draco.
 */

type ExtensionsLike = { has: (name: string) => boolean; get: (name: string) => unknown }
/** Минимум рендерера, который нужен KTX2Loader.detectSupport. */
export type Ktx2SupportRenderer = { extensions: ExtensionsLike }

function appRoot(base?: string): string {
  const root = base ?? (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/'
  return root.endsWith('/') ? root : `${root}/`
}

/** URL файла относительно корня приложения; под `file://` — относительно страницы. */
export function decoderUrl(rel: string, base?: string): string {
  if (typeof document !== 'undefined' && document.baseURI.startsWith('file:')) {
    return new URL(rel, document.baseURI).href
  }
  return `${appRoot(base)}${rel}`
}

/** Путь транскодера Basis; KTX2Loader сам догрузит из него basis_transcoder.js/.wasm. */
export function basisTranscoderPath(base?: string): string {
  return decoderUrl('decoders/basis/', base)
}

/** Настраивает DRACOLoader на вендоренные файлы; вне браузера (тесты) — тихий no-op. */
export function configureDraco(loader: { setDecoderPath(path: { js: string; wasm: string }): void }): void {
  if (typeof document === 'undefined') return
  loader.setDecoderPath({
    js: decoderUrl('decoders/draco/draco_wasm_wrapper.js'),
    wasm: decoderUrl('decoders/draco/draco_decoder.wasm'),
  })
}

let registeredRenderer: Ktx2SupportRenderer | null = null
let cachedLoader: KTX2Loader | null = null
let cachedFromRegistered = false
let pendingLoader: Promise<KTX2Loader | null> | null = null

/**
 * Рендерер, чьи расширения определяют целевой GPU-формат транскодирования KTX2.
 * Вызывается при создании рендереров игры и студии. Если загрузчик уже был собран
 * по временному контексту, он сбрасывается и пересоберётся под настоящий рендерер.
 */
export function registerKtx2Renderer(renderer: Ktx2SupportRenderer): void {
  registeredRenderer = renderer
  if (cachedLoader && !cachedFromRegistered) cachedLoader = null
}

/** Временный WebGL2-контекст для detectSupport, пока настоящий рендерер не создан. */
function probeRenderer(): Ktx2SupportRenderer | null {
  if (typeof document === 'undefined') return null
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return null
    const cache = new Map<string, unknown>()
    return {
      extensions: {
        has: (name) => {
          if (!cache.has(name)) cache.set(name, gl.getExtension(name))
          return cache.get(name) != null
        },
        get: (name) => cache.get(name) ?? gl.getExtension(name),
      },
    }
  } catch {
    return null
  }
}

/**
 * Общий KTX2Loader приложения (один на процесс): транскодер и поддержка форматов
 * настраиваются один раз. Без рендерера и без браузера возвращает null — тогда
 * GLTFLoader просто не раскодит текстуры KHR_texture_basisu, как было до подключения.
 */
export function getKtx2Loader(): Promise<KTX2Loader | null> {
  if (cachedLoader && (cachedFromRegistered || !registeredRenderer)) return Promise.resolve(cachedLoader)
  if (pendingLoader) return pendingLoader
  // Поддержка проверяется до создания промиса: иначе синхронный early-return внутри
  // IIFE успел бы выполнить finally до присваивания, и промис с null остался навсегда.
  const fromRegistered = registeredRenderer != null
  const support = registeredRenderer ?? probeRenderer()
  if (!support) return Promise.resolve(null)
  pendingLoader = (async (): Promise<KTX2Loader | null> => {
    try {
      const { KTX2Loader: Loader } = await import('three/examples/jsm/loaders/KTX2Loader.js')
      const loader = new Loader()
      loader.setTranscoderPath(basisTranscoderPath())
      loader.detectSupport(support as never)
      cachedLoader = loader
      cachedFromRegistered = fromRegistered
      return loader
    } catch {
      return null
    } finally {
      pendingLoader = null
    }
  })()
  return pendingLoader
}

/** Подключает KTX2 к GLTFLoader, если транскодер доступен в этом окружении. */
export async function attachKtx2(gltf: GLTFLoader): Promise<void> {
  const loader = await getKtx2Loader()
  if (loader) gltf.setKTX2Loader(loader)
}
