import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The site is served from https://<user>.github.io/ui-automation-playground/
export default defineConfig({
  base: '/ui-automation-playground/',
  plugins: [react()],
})
