import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..")

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === "build" ? "/overlay/" : "/",
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    fs: { allow: [root] },
    proxy: {
      "/api": "http://127.0.0.1:4173",
      "/logos": "http://127.0.0.1:4173",
      "/fonts": "http://127.0.0.1:4173",
      "/brand": "http://127.0.0.1:4173",
      "/ws": { target: "ws://127.0.0.1:4173", ws: true },
    },
  },
}))
