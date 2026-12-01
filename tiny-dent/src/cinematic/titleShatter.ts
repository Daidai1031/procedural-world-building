import { smoothstep } from './model'

export type ShardPoint = readonly [number, number]
export type TitleShard = { points: ShardPoint[]; center: ShardPoint; seed: number }

const noise = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) }

/** Shared edges keep the intact wordmark seamless at the fracture frame. */
export function titleShards(): TitleShard[] {
  const columns = 24, rows = 6
  const weights = Array.from({ length: columns }, (_, x) => 0.4 + noise(x + 70) * 1.6)
  const total = weights.reduce((sum, w) => sum + w, 0)
  const edges = [0]
  for (const weight of weights) edges.push(edges[edges.length - 1] + weight / total)
  const points: ShardPoint[][] = Array.from({ length: rows + 1 }, (_, y) =>
    Array.from({ length: columns + 1 }, (_, x) => [
      edges[x] - 0.5,
      (y + (y > 0 && y < rows ? (noise(y * 97 + x + 900) - 0.5) * 0.45 : 0)) / rows / 4 - 0.125,
    ]))
  const shards: TitleShard[] = []
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    const a = points[y][x], b = points[y][x + 1], c = points[y + 1][x], d = points[y + 1][x + 1]
    for (const triangle of (x + y) % 2 ? [[a, b, c], [b, d, c]] : [[a, b, d], [a, d, c]]) {
      shards.push({ points: triangle, center: [triangle.reduce((sum, p) => sum + p[0], 0) / 3,
        triangle.reduce((sum, p) => sum + p[1], 0) / 3], seed: noise(shards.length + 400) })
    }
  }
  return shards
}

export function titleShardMotion(shard: TitleShard, progress: number) {
  const u = Math.max(0, Math.min(1, progress))
  // A brief inward tug gives the breakup weight before the stones drift apart.
  const tug = -0.035 * Math.sin(Math.PI * Math.min(1, u / 0.24))
  const spread = u * u * (0.65 + shard.seed) + tug
  const angle = Math.atan2(shard.center[1] * 2.8, shard.center[0]) + (shard.seed - 0.5) * 0.7 + Math.sin(u * Math.PI) * 0.22
  return {
    x: Math.cos(angle) * spread, y: Math.sin(angle) * spread,
    z: -u * (0.2 + shard.seed * 1.2),
    spin: u * (shard.seed - 0.5) * 5,
    scale: 1 - 0.96 * smoothstep((u - 0.25) / 0.75),
    opacity: 1 - smoothstep((u - 0.55) / 0.45),
  }
}
