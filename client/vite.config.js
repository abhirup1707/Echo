import { rolldown } from 'rolldown'
import { createRequire } from 'node:module'
import { soloPlugin } from '../shared/soloPlugin.js'
const words = createRequire(import.meta.url)('an-array-of-english-words')
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), soloPlugin(rolldown, words)],
})
