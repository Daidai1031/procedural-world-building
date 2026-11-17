import assert from 'node:assert/strict'
import test from 'node:test'
import { autoStartLevel, qualityDpr, qualityProfile, type QualityLevel } from '../src/state/quality'
import { chunkLevel, lodDetail } from '../src/world/lodChunks.js'

const levels: QualityLevel[] = ['high', 'medium', 'low']

test('each lower level asks for less than the one above it', () => {
  for (let index = 1; index < levels.length; index += 1) {
    const above = qualityProfile[levels[index - 1]], here = qualityProfile[levels[index]]
    assert.ok(here.pixelScale < above.pixelScale)
    assert.ok(here.lodFullDetail < above.lodFullDetail)
    assert.ok(here.frameBudgetMs < above.frameBudgetMs)
  }
  assert.ok(qualityDpr.low[0] < qualityDpr.medium[0] && qualityDpr.medium[0] < qualityDpr.high[0])
})

test('the terrain band stays wide enough that neighbouring columns differ by at most one level', () => {
  // lodChunks.js: a column is about 2.15 world units from its neighbour at the closest.
  for (const level of levels) assert.ok(qualityProfile[level].lodBand > 2.15)
})

test('a lower level brings coarser terrain closer to the camera', () => {
  const camera = { x: 0, y: 0, z: 8 }
  const saved = { ...lodDetail }
  try {
    const at = (level: QualityLevel) => {
      lodDetail.fullDetail = qualityProfile[level].lodFullDetail; lodDetail.band = qualityProfile[level].lodBand
      return chunkLevel(1, 3, camera, 3)
    }
    assert.ok(at('low') >= at('medium') && at('medium') >= at('high'))
    assert.ok(at('low') > at('high'))
  } finally { Object.assign(lodDetail, saved) }
})

test('auto starts on Medium for a modest machine and High otherwise', () => {
  assert.equal(autoStartLevel(4, 16), 'medium')
  assert.equal(autoStartLevel(16, 4), 'medium')
  assert.equal(autoStartLevel(8, 16), 'high')
  assert.equal(autoStartLevel(8, undefined), 'high')
})
