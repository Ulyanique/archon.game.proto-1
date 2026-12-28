declare const __ARCHON_EDITOR_AVAILABLE__: boolean
declare const __ARCHON_SINGLE_BUILD__: boolean

declare module '*?worker&inline' {
  const WorkerFactory: new () => Worker
  export default WorkerFactory
}

declare module 'archon:sound-worker-factory' {
  export function createSoundWorker(): Worker
}

interface ImportMeta {
  glob?: (pattern: string, options?: Record<string, unknown>) => Record<string, unknown>
}
