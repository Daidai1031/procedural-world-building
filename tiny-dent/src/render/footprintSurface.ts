import { DataTexture, LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType } from 'three'
import type { Footprint } from '../systems/footprints'

const WIDTH = 2048, HEIGHT = 1024
export const dentLimit = 0.012
const textures = new WeakMap<object, DataTexture>()

export function footprintTexture(world: object) {
  let texture = textures.get(world)
  if (!texture) {
    texture = new DataTexture(new Uint8Array(WIDTH * HEIGHT), WIDTH, HEIGHT, RedFormat, UnsignedByteType)
    texture.minFilter = texture.magFilter = LinearFilter
    texture.wrapS = RepeatWrapping
    texture.needsUpdate = true
    textures.set(world, texture)
  }
  return texture
}

// A round, shallow bowl with no raised rim. Depths add where steps overlap.
export function dentWeight(distance: number, radius: number) {
  const t = Math.max(0, 1 - distance * distance / (radius * radius))
  return t * t
}

export function setFootprintSurface(world: object, prints: readonly Footprint[]) {
  const texture = footprintTexture(world)
  const data = texture.image.data as Uint8Array
  data.fill(0)
  for (const print of prints) {
    const r = Math.hypot(...print.center)
    const [nx, ny, nz] = print.center.map(v => v / r)
    const latitude = Math.asin(Math.max(-1, Math.min(1, ny)))
    const u = Math.atan2(nz, nx) / (2 * Math.PI) + 0.5
    const v = latitude / Math.PI + 0.5
    const angular = print.radius / r
    const dy = Math.ceil(angular * HEIGHT / Math.PI) + 1
    const dx = Math.min(WIDTH / 2, Math.ceil(angular * WIDTH / (2 * Math.PI * Math.max(0.005, Math.cos(latitude)))) + 2)
    const cx = Math.floor(u * WIDTH), cy = Math.floor(v * HEIGHT)
    for (let y = Math.max(0, cy - dy); y <= Math.min(HEIGHT - 1, cy + dy); y++) {
      const lat = ((y + 0.5) / HEIGHT - 0.5) * Math.PI
      const cos = Math.cos(lat), sin = Math.sin(lat)
      for (let x = cx - dx; x <= cx + dx; x++) {
        const lon = ((x + 0.5) / WIDTH - 0.5) * 2 * Math.PI
        const chord = r * Math.sqrt(Math.max(0, 2 - 2 * (nx * cos * Math.cos(lon) + ny * sin + nz * cos * Math.sin(lon))))
        const weight = dentWeight(chord, print.radius)
        if (!weight) continue
        const index = y * WIDTH + ((x % WIDTH) + WIDTH) % WIDTH
        data[index] = Math.min(255, data[index] + Math.round(255 * print.depth / dentLimit * weight))
      }
    }
  }
  texture.needsUpdate = true
}
