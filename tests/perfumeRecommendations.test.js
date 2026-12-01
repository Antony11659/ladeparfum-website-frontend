import assert from 'node:assert/strict'
import test from 'node:test'
import { fragranceDirections, getFragranceDirections } from '../src/config/fragranceFamilies.js'
import { recommendPerfumes } from '../src/services/perfumeRecommendations.js'

function perfume(id, overrides = {}) {
  return {
    id,
    brand: { name: 'Maison' },
    name: 'Parfum',
    gender: 'U',
    fragrance_family: 'Citrus Woody',
    images: [],
    variants: [{ id: 100, volume_ml: 10 }],
    ...overrides,
  }
}

const ids = (records, gender = 'any', direction = 'discovery') =>
  recommendPerfumes(records, { gender, direction }).map(({ id }) => id)

test('gender gates are strict and exact gender ranks ahead of image preference', () => {
  const records = [
    perfume(1, { gender: 'W' }),
    perfume(2, { gender: 'M' }),
    perfume(3, { images: [{ image_url: 'https://example.test/primary.webp', is_primary: true }] }),
    perfume(4, { gender: 'F' }),
  ]
  assert.deepEqual(ids(records, 'W', 'fresh'), [1, 3])
  assert.deepEqual(ids(records, 'M', 'fresh'), [2, 3])
  assert.deepEqual(ids(records, 'U'), [3])
  assert.deepEqual(ids(records), [3, 1, 2])
})

test('each direction supports explicit families and compound matches', () => {
  const records = [
    perfume(1), perfume(2, { fragrance_family: 'Floral Fruity' }),
    perfume(3, { fragrance_family: 'Amber Gourmand' }),
  ]
  for (const [direction, id] of [
    ['fresh', 1], ['woody', 1], ['floral', 2], ['fruity', 2], ['oriental', 3], ['gourmand', 3],
  ]) {
    const result = recommendPerfumes(records, { gender: 'any', direction })
    assert.deepEqual(result.map((item) => item.id), [id])
    assert.equal(result[0].matchedDirection, fragranceDirections[direction])
  }
})

test('recognizes approved aliases and never expands by substring', () => {
  for (const family of [' Aromatic Fougère ', 'aromatic fougere', 'Aromatic Fougère', '  CITRUSES ', 'Fougère']) {
    assert.deepEqual(getFragranceDirections(family), ['fresh'])
  }
  assert.deepEqual(getFragranceDirections('Flower'), ['floral'])
  assert.deepEqual(getFragranceDirections('Amber Fougère'), ['fresh', 'oriental'])
  assert.deepEqual(getFragranceDirections('Fruity Floral'), ['floral', 'fruity'])
  for (const family of ['Citrus Test', 'Test Family', 'Aphrodisiac', 'Chypre', 'Leather', '', null, 42]) {
    assert.deepEqual(getFragranceDirections(family), [])
  }
})

test('missing and unknown families participate only in discovery', () => {
  const records = [perfume(1, { fragrance_family: null }), perfume(2, { fragrance_family: 'Unknown' })]
  assert.deepEqual(ids(records, 'U', 'woody'), [])
  assert.deepEqual(ids(records, 'U'), [1, 2])
  assert.equal(recommendPerfumes(records, { gender: 'U', direction: 'discovery' })[0].matchedDirection, null)
})

test('requires a usable product record and a supported variant with a valid numeric ID', () => {
  const invalid = [
    { id: ' 1 ' }, { id: 'abc' }, { id: 0 }, { id: Number.MAX_SAFE_INTEGER + 1 },
    { name: ' ' }, { brand: null }, { images: null }, { variants: undefined }, { variants: [] },
    { variants: [null] }, { variants: [{ id: 1, volume_ml: 5 }] },
    { variants: [{ id: 1, volume_ml: '10' }] }, { variants: [{ id: '1', volume_ml: 10 }] },
    { variants: [{ id: 0, volume_ml: 10 }, { id: 2, volume_ml: 10 }] }, { is_archived: true },
  ]
  assert.deepEqual(ids([...invalid.map((fields, i) => perfume(i + 1, fields)),
    perfume('100', { is_archived: false, variants: [{ id: 1, volume_ml: 3 }] }), perfume(101)]), [100, 101])
})

test('reuses primary and fallback images and returns only product presentation fields', () => {
  const images = [
    { image_url: 'https://example.test/fallback.webp', sort_order: 1 },
    { image_url: 'https://example.test/main.webp', is_primary: true },
  ]
  const record = perfume('12', { images })
  const [result] = recommendPerfumes([record], { gender: 'U', direction: 'woody' })
  assert.deepEqual(result, {
    id: 12, brand: 'Maison', name: 'Parfum', gender: 'U', fragranceFamily: 'Citrus Woody',
    matchedDirection: 'Древесные', images, imageUrl: images[1].image_url, productPath: '/product/12',
  })
  assert.deepEqual(ids([
    perfume(1, { images: [{ image_url: ' ' }] }),
    perfume(2, { images: [images[0]] }),
    perfume(3, { images, fragrance_family: 'Amber Gourmand' }),
  ], 'U', 'fresh'), [2, 1])
})

test('sorts by brand, name and ID, deduplicates before applying the five-result limit', () => {
  const records = [
    perfume(7), perfume(3, { name: 'A' }), perfume(4, { name: 'B' }), perfume(2),
    perfume(9, { brand: { name: 'A' } }), perfume('2'), perfume(8), perfume(6),
  ]
  assert.deepEqual(ids(records), [9, 3, 4, 2, 6])
  assert.deepEqual(ids([...records].reverse()), [9, 3, 4, 2, 6])
})

test('invalid or unmatched preferences return an explicit empty array', () => {
  for (const preferences of [null, {}, { gender: 'X', direction: 'fresh' },
    { gender: 'U', direction: 'constructor' }, { gender: 'U', direction: ['fresh'] }]) {
    assert.deepEqual(recommendPerfumes([perfume(1)], preferences), [])
  }
  assert.deepEqual(recommendPerfumes({}, { gender: 'U', direction: 'fresh' }), [])
  assert.deepEqual(ids([null, perfume(1, { gender: 'W' })], 'U'), [])
})
