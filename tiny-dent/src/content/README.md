# content

Authored, hot-reloadable game data. Simulation rules belong in `systems`; numeric balance belongs in `config/tuning.ts`.

- `residents.ts`: native species identities, characters and authored native planets. `systems/residents.ts` (`planetSpecies`) draws each signal planet's species with a 60% material match and 10% for each other active species, using `species.ts` (`speciesHabitat.home`); the probabilities and character tuning are in `config/tuning.ts` (`residents`).
