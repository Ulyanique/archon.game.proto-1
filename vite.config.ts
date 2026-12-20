import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { levelEditorApiPlugin } from './tools/level-editor-api'
import wasm from 'vite-plugin-wasm'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// SINGLE=1 — собрать всё в один HTML (для офлайн-раздачи одним файлом).
// По умолчанию бандл разбит по чанкам: первая загрузка быстрее, движок и React кешируются отдельно.
const single = process.env.SINGLE === '1'

function archonSwVersionPlugin(): Plugin {
  let outDir = 'dist'
  return {
    name: 'archon-sw-version',
    apply: 'build',
    configResolved(cfg) {
      outDir = path.resolve(cfg.root, cfg.build.outDir)
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js')
      if (!fs.existsSync(swPath)) return
      const hash = crypto.createHash('sha256')
      const walk = (dir: string) => {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
          const full = path.join(dir, ent.name)
          if (ent.isDirectory()) walk(full)
          else if (full !== swPath) {
            hash.update(path.relative(outDir, full))
            hash.update(fs.readFileSync(full))
          }
        }
      }
      walk(outDir)
      const version = hash.digest('hex').slice(0, 10)
      const sw = fs.readFileSync(swPath, 'utf8').replaceAll('__ARCHON_SW_VERSION__', version)
      fs.writeFileSync(swPath, sw)
    },
  }
}

export default defineConfig(({ command }) => ({
  define: {
    __ARCHON_EDITOR_AVAILABLE__: JSON.stringify(command !== 'build' || !single),
  },
  plugins: [
    react(),
    tailwindcss(),
    levelEditorApiPlugin(__dirname),
    // Rapier грузит .wasm отдельным файлом — нужен плагин (только в сборке, dev справляется сам)
    ...(command === 'build' ? [wasm()] : []),
    ...(command === 'build' && single ? [viteSingleFile()] : []),
    ...(command === 'build' && !single ? [archonSwVersionPlugin()] : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      // в сборке берём лёгкий пакет: .wasm отдельным файлом (в node-тестах остаётся -compat)
      ...(command === 'build' ? { '@dimforge/rapier3d-compat': '@dimforge/rapier3d' } : {}),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // превью-прокси Arena приходит на чужой Host — разрешаем любые хосты
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  // относительные пути к ассетам: сборка работает и из подкаталога
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 8000,
    cssCodeSplit: !single,
    rollupOptions: single
      ? {}
      : {
          input: {
            index: path.resolve(__dirname, 'index.html'),
            'tools/level-editor': path.resolve(__dirname, 'tools/level-editor.html'),
          },
          output: {
            // вендоры отдельно от игрового кода: правки геймплея не сбрасывают кеш three/react
            manualChunks(id: string) {
              if (!id.includes('node_modules')) return undefined
              if (/node_modules[\\/](three|@dimforge)[\\/]/.test(id)) return 'engine'
              if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react'
              if (/node_modules[\\/](zustand)[\\/]/.test(id)) return 'state'
              return 'vendor'
            },
          },
        },
  },
}))
