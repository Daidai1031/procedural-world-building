import type { CinematicData } from './data'
import type { CinematicProject, Episode, Shot } from './model'
import project from '../../cinematic/data/project.json'
import episodes from '../../cinematic/data/episodes.json'
import theatre from '../../cinematic/data/theatre-state.json'

const shotFiles = import.meta.glob<Shot>('../../cinematic/data/shots/*.json', { eager: true, import: 'default' })

export function bundledData(): CinematicData {
  return {
    project: project as CinematicProject, episodes: episodes as Episode[],
    shots: Object.values(shotFiles), theatre: Object.keys(theatre).length ? theatre : null,
  }
}
