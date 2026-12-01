export const FAVORITES_STORAGE_KEY = 'ladeparfum_favorites_v1'

export function normalizePerfumeId(value) {
  const id = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : value
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

function parseFavoriteIds(raw) {
  try {
    const values = JSON.parse(raw)
    return Array.isArray(values)
      ? [...new Set(values.map(normalizePerfumeId).filter((id) => id !== null))]
      : []
  } catch {
    return []
  }
}

export function createFavoritesStore({
  getStorage = () => globalThis.localStorage,
  eventTarget = globalThis.window,
} = {}) {
  const listeners = new Set()
  let pendingInMemory = false
  let ids = read() ?? []

  function read() {
    try {
      return parseFavoriteIds(getStorage().getItem(FAVORITES_STORAGE_KEY))
    } catch {
      return null
    }
  }

  function publish(nextIds) {
    if (ids.length === nextIds.length && ids.every((id, index) => id === nextIds[index])) return
    ids = nextIds
    listeners.forEach((listener) => listener())
  }

  function synchronize(event) {
    if (event.key !== FAVORITES_STORAGE_KEY && event.key !== null) return
    try {
      if (event.storageArea && event.storageArea !== getStorage()) return
    } catch {
      return
    }
    const storedIds = read()
    if (storedIds === null) return
    pendingInMemory = false
    publish(storedIds)
  }

  function setFavorite(value, saved) {
    const id = normalizePerfumeId(value)
    if (id === null) return
    // Include changes another tab persisted before its event reaches this tab.
    const latest = pendingInMemory ? ids : read() ?? ids
    if (latest.includes(id) === saved) {
      publish(latest)
      return
    }

    const nextIds = saved ? [...latest, id] : latest.filter((item) => item !== id)
    try {
      getStorage().setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextIds))
      pendingInMemory = false
    } catch {
      pendingInMemory = true
    }
    publish(nextIds)
  }

  return {
    getSnapshot: () => ids,
    subscribe(listener) {
      if (listeners.size === 0) eventTarget?.addEventListener('storage', synchronize)
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) eventTarget?.removeEventListener('storage', synchronize)
      }
    },
    addFavorite: (id) => setFavorite(id, true),
    removeFavorite: (id) => setFavorite(id, false),
  }
}
