import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// TECH-02, TECH-05: an independent build served at the shared site's /game/ path.
export default defineConfig({
  plugins: [react()],
  base: '/game/',
  // Saved worlds use the guidebook's Firebase project; its VITE_FIREBASE_* values are read from there (CI passes them as environment).
  envDir: '../worldbuilding-guidebook',
})
