import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // './' so the static build also works when served from a
  // sub-path, e.g. GitHub Pages (mdrifatdev.github.io/Knit-Simulator/).
  base: './',
  plugins: [react(), tailwindcss()],
})
