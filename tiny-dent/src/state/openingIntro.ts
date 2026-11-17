import { create } from 'zustand'

// Set by the 3D opening once the Drifter and his party have arrived; the title copy and Start wait for it.
export const useOpeningIntro = create<{ shown: boolean }>(() => ({ shown: false }))
