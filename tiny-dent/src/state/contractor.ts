import { create } from 'zustand'
import { defaultAppearance, type Appearance } from '../content/contractor'

// Identity belongs to the player, so it survives remounts and travel between planets.
export const useContractor = create<{
  name: string; appearance: Appearance
  /** False for a guest who skipped the name: such a run is never saved, since "Contractor" would be everyone's key. */
  named: boolean
  save: (name: string, appearance: Appearance, named?: boolean) => void
}>()(set => ({ name: '', named: false, appearance: { ...defaultAppearance }, save: (name, appearance, named = true) => set({ name: name.trim(), named, appearance: { ...appearance } }) }))
