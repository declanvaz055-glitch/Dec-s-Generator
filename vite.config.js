import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Set VITE_BASE to '/your-repository-name/' for GitHub Pages project sites.
  base: command === 'build' ? (process.env.VITE_BASE || '/') : '/',
}))
