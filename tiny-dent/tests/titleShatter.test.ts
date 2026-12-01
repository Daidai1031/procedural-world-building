import test from 'node:test'
import assert from 'node:assert/strict'
import { titleShardMotion, titleShards } from '../src/cinematic/titleShatter'

test('title fracture tiles the wordmark and replays identically when scrubbing', () => {
  const shards = titleShards()
  const area = shards.reduce((sum, { points: [a, b, c] }) => sum + Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2, 0)
  assert.ok(Math.abs(area - 0.25) < 1e-10)
  assert.deepEqual(titleShards(), shards)
  for (const shard of shards) {
    const start = titleShardMotion(shard, 0)
    assert.ok(start.x === 0 && start.y === 0 && start.z === 0 && start.spin === 0)
    assert.equal(start.scale, 1)
    assert.equal(start.opacity, 1)
    const mid = titleShardMotion(shard, 0.5), end = titleShardMotion(shard, 1)
    assert.ok(mid.z < 0 && mid.opacity > 0)
    assert.ok(Math.hypot(end.x, end.y) > Math.hypot(mid.x, mid.y))
    assert.equal(end.opacity, 0)
    assert.ok(end.scale < 0.05)
    assert.deepEqual(titleShardMotion(shard, 0.5), mid)
  }
  const directions = shards.map(shard => titleShardMotion(shard, 0.5))
  assert.ok(directions.some(p => p.x < -0.1) && directions.some(p => p.x > 0.1))
  assert.ok(directions.some(p => p.y < -0.1) && directions.some(p => p.y > 0.1))
})
