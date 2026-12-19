import { fileURLToPath } from 'node:url'

const three = fileURLToPath(new URL('../../tiny-dent/node_modules/three/', import.meta.url))

export default {
  publicDir: false,
  // The scene imports the game's source, so both resolve the game's single copy of three.
  resolve: { alias: [
    { find: /^three$/, replacement: `${three}build/three.module.js` },
    { find: /^three\/(.*)$/, replacement: `${three}$1` },
  ] },
  build: {
    outDir: fileURLToPath(new URL('../home/scene', import.meta.url)),
    emptyOutDir: true,
    rolldownOptions: { output: { minify: true } },
    // HOME_CAPTURE=1 also builds the planet loop on its own, for rendering the hero video (see home-scene/planet.js).
    lib: { entry: { 'board-engine': fileURLToPath(new URL('./board-engine.js', import.meta.url)), home: fileURLToPath(new URL('./main.js', import.meta.url)), 'world-systems': fileURLToPath(new URL('./world-systems.js', import.meta.url)), ...(process.env.HOME_CAPTURE ? { 'planet-capture': fileURLToPath(new URL('./planet.js', import.meta.url)) } : {}) }, formats: ['es'], fileName: (_format, name) => `${name}.js` },
  },
}
