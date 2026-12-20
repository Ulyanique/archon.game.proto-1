export async function runWithLoadingTransition<T>(label: string, action: () => T | Promise<T>, duration = 600): Promise<T> {
  const started = performance.now()
  window.dispatchEvent(new CustomEvent('archon:loading-start', { detail: { label } }))
  await new Promise<void>((resolve) => requestAnimationFrame(() => window.setTimeout(resolve, 40)))
  try {
    const result = await action()
    const remaining = duration - (performance.now() - started)
    if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining))
    window.dispatchEvent(new CustomEvent('archon:loading-finish'))
    return result
  } catch (error) {
    window.dispatchEvent(new CustomEvent('archon:loading-finish'))
    throw error
  }
}
