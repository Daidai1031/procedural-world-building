import type { IStudio } from '@theatre/studio'

// D-119: Theatre's editor is AGPL and several megabytes, so only the dev server loads it (main.tsx). A build has none,
// and plays the saved keyframes with @theatre/core alone.
let studio: IStudio | null = null
export const theatreStudio = () => studio

export async function startStudio() {
  if (!import.meta.env.DEV) return null
  const module = await import('@theatre/studio')
  // The package is CommonJS; depending on the interop the instance is `default` or `default.default`.
  const loaded = module.default as IStudio & { default?: IStudio }
  studio = typeof loaded.initialize === 'function' ? loaded : loaded.default!
  studio.initialize()
  return studio
}
