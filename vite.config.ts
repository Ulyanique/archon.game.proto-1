import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import wasm from "vite-plugin-wasm";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
// SINGLE=1 — собрать всё в один HTML (для офлайн-раздачи одним файлом).
// По умолчанию бандл разбит по чанкам: первая загрузка быстрее, движок и React кешируются отдельно.
const single = process.env.SINGLE === "1";

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // Rapier грузит .wasm отдельным файлом — нужен плагин (только в сборке, dev справляется сам)
    ...(command === "build" ? [wasm()] : []),
    ...(command === "build" && single ? [viteSingleFile()] : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      // в сборке берём лёгкий пакет: .wasm отдельным файлом (в node-тестах остаётся -compat)
      ...(command === "build" ? { "@dimforge/rapier3d-compat": "@dimforge/rapier3d" } : {}),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: false,
    // превью-прокси Arena приходит на чужой Host — разрешаем любые хосты
    allowedHosts: true,
  },
  preview: {
    host: "0.0.0.0",
    allowedHosts: true,
  },
  // относительные пути к ассетам: сборка работает и из подкаталога
  base: "./",
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 8000,
    cssCodeSplit: !single,
    rollupOptions: single ? {} : {
      output: {
        // вендоры отдельно от игрового кода: правки геймплея не сбрасывают кеш three/react
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (/node_modules[\\/](three|@dimforge)[\\/]/.test(id)) return "engine";
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "react";
          if (/node_modules[\\/](zustand)[\\/]/.test(id)) return "state";
          return "vendor";
        },
      },
    },
  },
}));
