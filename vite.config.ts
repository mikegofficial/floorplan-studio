import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base works on GitHub Pages (/floorplan-studio/), custom domains, and AI Studio
export default defineConfig({
  base: './',
  plugins: [react()],
})
