import { resolve } from 'node:path'
import { defineConfig, mergeConfig } from 'vite'
import gameConfig from '../vite.config'

export default defineConfig(mergeConfig(gameConfig({ command: 'build', mode: 'production' }), {
  build: {
    outDir: resolve('preview/level-editor-build'),
    emptyOutDir: true,
    rollupOptions: { input: resolve('tools/level-editor.html') },
  },
}))
