import { resolve } from 'node:path'
import { defineConfig, mergeConfig } from 'vite'
import gameConfig from '../vite.config'

// Same build-time Rapier/WASM pipeline as the game; the lab is not shipped in the game bundle.
export default defineConfig(mergeConfig(gameConfig({ command: 'build', mode: 'production' }), {
  build: {
    outDir: resolve('preview/engineering-build'),
    emptyOutDir: true,
    rollupOptions: { input: resolve('tools/engineering-lab.html') },
  },
}))
