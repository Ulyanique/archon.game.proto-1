import assert from 'node:assert/strict'
import {
  attachKtx2,
  basisTranscoderPath,
  configureDraco,
  decoderUrl,
  getKtx2Loader,
  registerKtx2Renderer,
} from '../src/utils/decoders'

// Пути строятся от корня приложения (BASE_URL), а не от страницы: страница студии
// лежит в /tools/, и относительный путь уводил декодеры в несуществующий каталог.
assert.equal(basisTranscoderPath('/'), '/decoders/basis/')
assert.equal(basisTranscoderPath('/archon'), '/archon/decoders/basis/')
assert.equal(basisTranscoderPath('/archon/'), '/archon/decoders/basis/')
assert.equal(decoderUrl('decoders/draco/draco_decoder.wasm', '/a/'), '/a/decoders/draco/draco_decoder.wasm')

// Draco без браузера не выставляет путь (тестовое окружение), с документом — от корня.
{
  let configured: { js: string; wasm: string } | null = null
  configureDraco({ setDecoderPath: (p) => { configured = p } })
  assert.equal(configured, null, 'без document путь Draco не выставляется')

  const fakeDocument = { baseURI: 'http://example.test/tools/studio.html' }
  ;(globalThis as { document?: unknown }).document = fakeDocument
  try {
    configureDraco({ setDecoderPath: (p) => { configured = p } })
    assert.deepEqual(configured, {
      js: '/decoders/draco/draco_wasm_wrapper.js',
      wasm: '/decoders/draco/draco_decoder.wasm',
    })
    // file:// — прежняя относительная схема от страницы
    fakeDocument.baseURI = 'file:///dist/index.html'
    assert.equal(decoderUrl('decoders/basis/'), 'file:///dist/decoders/basis/')
  } finally {
    delete (globalThis as { document?: unknown }).document
  }
}

type LoaderFacts = { workerConfig: Record<string, boolean>; transcoderPath: string }
const facts = (loader: unknown) => loader as LoaderFacts

// Без рендерера и без браузера загрузчик недоступен — вызывающие идут прежним путём.
assert.equal(await getKtx2Loader(), null)

// До настоящего рендерера поддержка пробуется временным WebGL2-контекстом (shim):
// здесь PVRTC нет, остальные форматы есть — так видна разница с зарегистрированным путём.
{
  const fakeGl = {
    getExtension: (name: string) =>
      name.includes('pvrtc') ? null
      : name === 'WEBGL_compressed_texture_astc' ? { getSupportedProfiles: () => [] }
      : {},
  }
  ;(globalThis as { document?: unknown }).document = {
    baseURI: 'http://example.test/tools/studio.html',
    createElement: () => ({ getContext: () => fakeGl }),
  }
  try {
    const shim = await getKtx2Loader()
    assert.ok(shim, 'по временному контексту загрузчик тоже собирается')
    assert.equal(facts(shim).transcoderPath, '/decoders/basis/')
    assert.equal(facts(shim).workerConfig.pvrtcSupported, false)
    assert.equal(await getKtx2Loader(), shim, 'shim-загрузчик переиспользуется до регистрации рендерера')
  } finally {
    delete (globalThis as { document?: unknown }).document
  }
}

const allFormats = {
  extensions: {
    has: () => true,
    get: () => ({ getSupportedProfiles: () => ['hdr'] }),
  },
}
registerKtx2Renderer(allFormats)
const first = await getKtx2Loader()
assert.ok(first, 'с зарегистрированным рендерером загрузчик создаётся')
// three на Linux без Android отключает ASTC/ETC1/ETC2 (Mesa эмулирует их программно) —
// это поведение detectSupport, а не наша ошибка; ожидаем его честно в обоих окружениях.
const mesaGuard = typeof navigator !== 'undefined' && navigator.platform.includes('Linux') && !navigator.userAgent.includes('Android')
assert.deepEqual(facts(first).workerConfig, {
  astcSupported: !mesaGuard,
  astcHDRSupported: true,
  etc1Supported: !mesaGuard,
  etc2Supported: !mesaGuard,
  dxtSupported: true,
  bptcSupported: true,
  pvrtcSupported: true,
})

assert.equal(await getKtx2Loader(), first, 'загрузчик переиспользуется')

let attached: unknown = null
await attachKtx2({ setKTX2Loader: (loader: unknown) => { attached = loader } } as never)
assert.equal(attached, first, 'attachKtx2 передаёт в GLTFLoader тот же загрузчик')

// Регистрация рендерера сбрасывает shim-кэш (см. выше), но первый настоящий рендерер
// побеждает: расширения — свойство GPU/браузера, а не экземпляра рендерера.
registerKtx2Renderer({ extensions: { has: () => false, get: () => null } })
assert.equal(await getKtx2Loader(), first)

console.log('ASSET DECODERS OK')
