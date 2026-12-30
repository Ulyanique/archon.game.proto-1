/**
 * Разведка WebGPU для будущего перехода с WebGL2 (см. docs/AAA-TECH-2026-12-28.md).
 *
 * Пробник только отвечает «есть ли адаптер и устройство и что они умеют» — он не создаёт
 * рендерер, не трогает игровой пайплайн и не может сломать загрузку: все ошибки
 * сворачиваются в результат. Модуль сознательно не импортирует three: WebGPU здесь —
 * чистый navigator.gpu, а WebGPURenderer из поставки three нужен только стенду
 * (tools/webgpu-spike.html) и в production-бандл игры не попадает.
 */

export interface WebGPUAdapterFacts {
  vendor?: string
  architecture?: string
  device?: string
  description?: string
}

export interface WebGPUProbeResult {
  /** Адаптер и устройство получены: WebGPU в этом браузере реально доступен. */
  available: boolean
  reason?: 'no-gpu' | 'adapter-null' | 'adapter-error' | 'device-error'
  error?: string
  adapter?: WebGPUAdapterFacts
  /** Лимиты устройства (только числовые поля); нужны сравнению с потребностями движка. */
  limits?: Record<string, number>
}

interface GpuAdapterLike {
  info?: Partial<Record<keyof WebGPUAdapterFacts, string>>
  requestDevice(descriptor?: unknown): Promise<unknown>
}

interface GpuLike {
  requestAdapter(options?: { powerPreference?: string }): Promise<GpuAdapterLike | null>
}

interface NavigatorLike {
  gpu?: GpuLike
}

const errText = (e: unknown) => String(e instanceof Error ? e.message : e)

/** Ключевые лимиты устройства: читаем по именам, потому что GPUSupportedLimits
 * в браузерах не обязан быть перечисляемым объектом (Object.entries по нему пуст). */
const WEBGPU_LIMIT_KEYS = [
  'maxBufferSize',
  'maxStorageBufferBindingSize',
  'maxUniformBufferBindingSize',
  'maxTextureDimension2D',
  'maxTextureDimension3D',
  'maxBindGroups',
  'maxBindingsPerBindGroup',
  'maxComputeWorkgroupStorageSize',
  'maxComputeWorkgroupsPerDimension',
  'maxVertexAttributes',
  'maxVertexBuffers',
  'maxInterStageShaderVariables',
  'maxSampledTexturesPerShaderStage',
  'maxSamplersPerShaderStage',
  'maxStorageBuffersInVertexShader',
  'maxStorageBuffersInFragmentShader',
  'maxUniformBuffersInVertexShader',
  'maxUniformBuffersInFragmentShader',
] as const

/**
 * Один проход разведки. `nav` подменяется тестами фейками; без аргумента —
 * настоящий navigator. Никогда не бросает: любая ошибка становится результатом.
 */
export async function probeWebGPU(nav?: NavigatorLike | null): Promise<WebGPUProbeResult> {
  const gpu = nav === undefined ? (globalThis as { navigator?: NavigatorLike }).navigator?.gpu : nav?.gpu
  if (!gpu || typeof gpu.requestAdapter !== 'function') return { available: false, reason: 'no-gpu' }

  let adapter: GpuAdapterLike | null
  try {
    adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' })
  } catch (e) {
    return { available: false, reason: 'adapter-error', error: errText(e) }
  }
  if (!adapter) return { available: false, reason: 'adapter-null' }

  const facts: WebGPUAdapterFacts = {}
  const info = adapter.info ?? {}
  for (const key of ['vendor', 'architecture', 'device', 'description'] as const) {
    const value = info[key]
    if (typeof value === 'string' && value) facts[key] = value
  }

  let device: unknown
  try {
    device = await adapter.requestDevice()
  } catch (e) {
    return { available: false, reason: 'device-error', error: errText(e), adapter: facts }
  }

  const limits: Record<string, number> = {}
  const raw = (device as { limits?: Record<string, unknown> } | null)?.limits
  if (raw) {
    for (const key of WEBGPU_LIMIT_KEYS) {
      const value = raw[key]
      if (typeof value === 'number') limits[key] = value
    }
  }
  // Устройство разведке больше не нужно: закрываем сразу. Держать открытым второе
  // устройство рядом с будущим устройством рендерера слабые реализации не любят
  // (на SwiftShader стенда это роняло instance рендерера).
  const destroy = (device as { destroy?: unknown } | null)?.destroy
  if (typeof destroy === 'function') {
    try {
      ;(destroy as () => void).call(device)
    } catch {
      /* закрытие необязательно: результат уже собран */
    }
  }
  return { available: true, adapter: facts, ...(Object.keys(limits).length > 0 ? { limits } : {}) }
}

let started: Promise<WebGPUProbeResult> | null = null
let settled: WebGPUProbeResult | null = null

/** Запускает разведку один раз на процесс и запоминает итог для QA/диагностики. */
export function startWebGPUProbe(): Promise<WebGPUProbeResult> {
  if (!started) {
    started = probeWebGPU().then((result) => {
      settled = result
      return result
    })
  }
  return started
}

/** Итог разведки, если она уже завершилась; null — ещё нет или не запускалась. */
export function webgpuProbeResult(): WebGPUProbeResult | null {
  return settled
}
