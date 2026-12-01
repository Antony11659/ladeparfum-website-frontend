import assert from 'node:assert/strict'
import test from 'node:test'
import { createFavoritesStore, FAVORITES_STORAGE_KEY } from '../src/services/favoritesStorage.js'

function storageFixture(raw) {
  let value = raw
  return {
    getItem: () => value,
    setItem(key, nextValue) {
      assert.equal(key, FAVORITES_STORAGE_KEY)
      value = nextValue
    },
  }
}

test('restores, normalizes, and persists only unique central perfume IDs', () => {
  const storage = storageFixture('[229, "229", " 007 ", 7, 0, -1, "1e2", 2.5, true, {"id": 2}]')
  const options = { getStorage: () => storage }
  const favorites = createFavoritesStore(options)
  assert.deepEqual(favorites.getSnapshot(), [229, 7])
  favorites.addFavorite('229')
  favorites.addFavorite('42')
  favorites.removeFavorite('007')
  assert.equal(storage.getItem(FAVORITES_STORAGE_KEY), '[229,42]')
  assert.deepEqual(createFavoritesStore(options).getSnapshot(), [229, 42])
})

test('recovers safely from malformed and non-array values', () => {
  for (const raw of [null, '', '{', '{"ids":[229]}', '42']) {
    const storage = storageFixture(raw)
    const favorites = createFavoritesStore({ getStorage: () => storage })
    assert.deepEqual(favorites.getSnapshot(), [])
    favorites.removeFavorite(1)
    favorites.addFavorite(229)
    assert.equal(storage.getItem(FAVORITES_STORAGE_KEY), '[229]')
  }
})

test('keeps multiple session changes when storage is unavailable or writes fail', () => {
  const unavailable = createFavoritesStore({ getStorage() { throw new Error('blocked') } })
  unavailable.addFavorite(7)
  unavailable.addFavorite(42)
  unavailable.removeFavorite(7)
  assert.deepEqual(unavailable.getSnapshot(), [42])

  const storage = { getItem: () => '[229]', setItem() { throw new Error('full') } }
  const favorites = createFavoritesStore({ getStorage: () => storage })
  favorites.addFavorite(7)
  favorites.removeFavorite(229)
  assert.deepEqual(favorites.getSnapshot(), [7])
})

test('refreshes across tabs, including key removal, without re-persisting received values', () => {
  const storage = storageFixture('[229]')
  const eventTarget = new EventTarget()
  const options = { getStorage: () => storage, eventTarget }
  const first = createFavoritesStore(options)
  const second = createFavoritesStore(options)
  const snapshots = []
  const stop = second.subscribe(() => snapshots.push(second.getSnapshot()))
  first.addFavorite(7)
  // A local edit can see a completed write before its storage event is delivered.
  second.addFavorite(42)
  assert.deepEqual(second.getSnapshot(), [229, 7, 42])
  function dispatch(key) {
    eventTarget.dispatchEvent(Object.assign(new Event('storage'), { key, storageArea: storage }))
  }
  first.removeFavorite(229)
  dispatch('unrelated')
  assert.deepEqual(second.getSnapshot(), [229, 7, 42])
  dispatch(FAVORITES_STORAGE_KEY)
  assert.deepEqual(second.getSnapshot(), [7, 42])
  storage.setItem(FAVORITES_STORAGE_KEY, null)
  dispatch(null)
  assert.deepEqual(second.getSnapshot(), [])
  assert.deepEqual(snapshots, [[229, 7, 42], [7, 42], []])
  stop()
  storage.setItem(FAVORITES_STORAGE_KEY, '[9]')
  dispatch(FAVORITES_STORAGE_KEY)
  assert.deepEqual(second.getSnapshot(), [])
})
