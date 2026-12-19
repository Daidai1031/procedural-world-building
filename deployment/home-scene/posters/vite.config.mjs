import { fileURLToPath } from 'node:url'
import base from '../vite.config.mjs'

// Dev server for render-posters.mjs only. Never part of the deployed site.
export default {
  ...base,
  root: fileURLToPath(new URL('.', import.meta.url)),
  server: { fs: { allow: [fileURLToPath(new URL('../../../', import.meta.url))] } },
  build: undefined,
}
