import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { levelEditorApiPlugin } from './tools/level-editor-api'
import { studioApiPlugin } from './tools/studio-api'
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

/** В однофайловой офлайн-сборке воркер звуков вшивается в HTML без внешнего файла. */
function soundWorkerFactoryPlugin(useInline: boolean): Plugin {
  const bankPath = path.resolve(__dirname, 'src/engine/audio/bank/bank.ts').replace(/\\/g, '/')
  const inlinePath = path.resolve(__dirname, 'src/engine/audio/bank/worker-factory-inline.ts')
  const volumeInlinePath = path.resolve(__dirname, 'src/engine/volume/mesh-worker-factory-inline.ts')
  const erosionInlinePath = path.resolve(__dirname, 'src/engine/geography/erosion-worker-factory-inline.ts')
  return {
    name: 'archon-sound-worker-factory',
    enforce: 'pre',
    resolveId(source, importer) {
      if (useInline && source === './worker-factory' && importer?.replace(/\\/g, '/').endsWith(bankPath)) return inlinePath
      // Воркер мешинга объёмной геометрии: тот же приём, что и для звука.
      // Имя модуля уникально, поэтому не важно, как его импортируют: относительно или через алиас '@'.
      if (useInline && /(^|\/)mesh-worker-factory$/.test(source)) return volumeInlinePath
      // Воркер эрозии рельефа: тот же приём.
      if (useInline && /(^|\/)erosion-worker-factory$/.test(source)) return erosionInlinePath
      return null
    },
  }
}
function dracoSingleDecoderPlugin(): Plugin {
  return {
    name: 'archon-draco-single-decoder',
    apply: 'build',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').includes('three/examples/jsm/loaders/DRACOLoader.js')) return null
      return code.replace(/new URL\(\s*['"]\.\.\/libs\/draco\/[^'"]+['"]\s*,\s*import\.meta\.url\s*\)\.toString\(\)/g, "''")
    },
  }
}

export default defineConfig(({ command }) => ({
  define: {
    __ARCHON_EDITOR_AVAILABLE__: JSON.stringify(command !== 'build' || !single),
    __ARCHON_SINGLE_BUILD__: JSON.stringify(command === 'build' && single),
  },
  plugins: [
    react(),
    tailwindcss(),
    soundWorkerFactoryPlugin(command === 'build' && single),
    dracoSingleDecoderPlugin(),
    levelEditorApiPlugin(__dirname),
    studioApiPlugin(__dirname),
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
      // в однофайловой офлайн-сборке воркер звуков вшивается в HTML без внешнего файла
      ...(command === 'build' && single
        ? { [path.resolve(__dirname, 'src/engine/audio/bank/worker-factory.ts')]: path.resolve(__dirname, 'src/engine/audio/bank/worker-factory-inline.ts') }
        : {}),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // превью-прокси Arena приходит на чужой Host — разрешаем любые хосты
    allowedHosts: true,
    // Сохранение сцены — данные, а не код: оно не должно перезагружать открытую студию.
    watch: { ignored: ['**/levels/scenes/**', '**/levels/project.json*', '**/assets/studio/**'] },
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  // Загрузчики форматов подключаются по требованию. Без этого списка первый импорт модели
  // заставлял dev-сервер пересобрать зависимости и перезагрузить студию посреди работы.
  optimizeDeps: {
    include: [
      'three/examples/jsm/controls/TransformControls.js',
      'three/examples/jsm/environments/RoomEnvironment.js',
      'three/examples/jsm/exporters/GLTFExporter.js',
      'three/examples/jsm/geometries/RoundedBoxGeometry.js',
      'three/examples/jsm/libs/meshopt_decoder.module.js',
      'three/examples/jsm/loaders/3MFLoader.js',
      'three/examples/jsm/loaders/ColladaLoader.js',
      'three/examples/jsm/loaders/DRACOLoader.js',
      'three/examples/jsm/loaders/FBXLoader.js',
      'three/examples/jsm/loaders/GLTFLoader.js',
      'three/examples/jsm/loaders/MTLLoader.js',
      'three/examples/jsm/loaders/OBJLoader.js',
      'three/examples/jsm/loaders/PLYLoader.js',
      'three/examples/jsm/loaders/STLLoader.js',
      'three/examples/jsm/loaders/TDSLoader.js',
      'three/examples/jsm/loaders/USDLoader.js',
      'three/examples/jsm/loaders/VRMLLoader.js',
      'three/examples/jsm/postprocessing/EffectComposer.js',
      'three/examples/jsm/postprocessing/GTAOPass.js',
      'three/examples/jsm/postprocessing/OutputPass.js',
      'three/examples/jsm/postprocessing/RenderPass.js',
      'three/examples/jsm/utils/BufferGeometryUtils.js',
      'three/examples/jsm/utils/SkeletonUtils.js',
    ],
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
            'tools/studio': path.resolve(__dirname, 'tools/studio.html'),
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
