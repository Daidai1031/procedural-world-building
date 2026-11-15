import { create } from 'zustand'
import { defaultAppearance, type Appearance } from '../content/contractor'

// Identity belongs to the player, so it survives remounts and travel between planets.
export const useContractor = create<{
  name: string; appearance: Appearance
  save: (name: string, appearance: Appearance) => void
}>()(set => ({ name: '', appearance: { ...defaultAppearance }, save: (name, appearance) => set({ name: name.trim(), appearance: { ...appearance } }) }))
