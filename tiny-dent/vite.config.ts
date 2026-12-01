import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cinematicDev } from './cinematic/devServer'

// TECH-02, TECH-05: an independent build served at the shared site's /game/ path.
export default defineConfig({
  plugins: [react(), cinematicDev()],
  base: '/game/',
  // Saved worlds use the guidebook's Firebase project; its VITE_FIREBASE_* values are read from there (CI passes them as environment).
  envDir: '../worldbuilding-guidebook',
  build: {
    rolldownOptions: {
      // D-119: the Cinematic Mode page is a second entry, served at /game/cinematic/.
      input: { main: 'index.html', cinematic: 'cinematic/index.html' },
      output: {
        // The libraries are most of the download and change rarely, while the game code changes on every deploy. Separate
        // files let a returning player keep the libraries cached and fetch only the game code again. Total size is
        // unchanged: the game needs all of them to draw its first frame.
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 30 },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 20 },
            { name: 'r3f', test: /node_modules[\\/](@react-three[\\/]fiber|react-reconciler|its-fine|suspend-react|react-use-measure|use-sync-external-store|zustand)[\\/]/, priority: 10 },
          ],
        },
      },
    },
    // The three.js chunk alone is about 700 kB minified and cannot be made smaller by splitting. The default 500 kB warning
    // would fire on every build for it, so the limit sits just above it. Raise it only if a game chunk grows past it.
    chunkSizeWarningLimit: 800,
  },
})
