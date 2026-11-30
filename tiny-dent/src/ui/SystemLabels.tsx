import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import type { SystemPlanet } from '../systems/system'
import type { SystemLayout } from '../systems/systemView'
import type { ProjectSphere } from '../views/ScreenProjector'
import { planetConfig, visibleRadius } from '../world/planet'
import { VOXEL_WORLD_SIZE } from '../world/voxels/voxelMath.js'
import { tuning } from '../config/tuning'
import { PoacherGlyph } from './PoacherGlyph'
import { systemViewFrame, useSystemView } from '../state/systemView'
import { Icon } from './kit/Icon'
import { stampColor } from './kit/stamp'

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// SYS-06: a plain-text tag above every world. Positions are written straight to the DOM from the camera's frame,
// so moving the camera never re-renders React.
export function SystemLabels({ planets, layout, sphereRef, alert = null }: { planets: SystemPlanet[]; layout: SystemLayout; sphereRef: RefObject<ProjectSphere | null>; alert?: string | null }) {
  const tags = useRef(new Map<string, HTMLElement>())
  const hover = useSystemView(state => state.hover)
  const focus = useSystemView(state => state.focus)

  useEffect(() => {
    const tick = () => {
      const project = sphereRef.current
      const [from, to] = tuning.system.fade.otherWorlds
      const opacity = smoothstep(from, to, systemViewFrame.pull)
      for (const planet of planets) {
        const tag = tags.current.get(planet.seed)
        const at = layout.positions[planet.seed]
        if (!tag || !at || !project) continue
        const { x, y, r } = project(at, visibleRadius(planet.seed))
        tag.style.opacity = String(opacity)
        tag.style.transform = `translate(${x.toFixed(1)}px, ${(y - r - 8).toFixed(1)}px) translate(-50%, -100%)`
      }
    }
    systemViewFrame.ticks.add(tick)
    return () => { systemViewFrame.ticks.delete(tick) }
  }, [planets, layout, sphereRef])

  return <div className="system-tags" aria-hidden="true">
    {planets.filter(planet => layout.positions[planet.seed]).map(planet => <div key={planet.seed} className="system-tag"
      ref={element => { if (element) tags.current.set(planet.seed, element); else tags.current.delete(planet.seed) }}
      data-world-seed={planet.seed} data-active={planet.active} data-open={hover === planet.seed || focus === planet.seed} data-visited={planet.visited}
      style={{ '--tag-stamp': stampColor[planetConfig(planet.seed).surface] } as CSSProperties}>
      {alert === planet.seed && <i className="poacher-flag" title="The Star Poacher is here, or was last seen here"><PoacherGlyph size={22} /></i>}
      {planet.active && <em>YOU ARE HERE</em>}
      <strong><i className="system-tag-swatch" />{planet.name}{!planet.visited && <Icon name="signal" />}</strong>
      {(hover === planet.seed || focus === planet.seed) && !planet.active && <small>{planet.traits}</small>}
    </div>)}
  </div>
}
