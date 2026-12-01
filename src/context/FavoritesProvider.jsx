import { useState, useSyncExternalStore } from 'react'
import { createFavoritesStore, normalizePerfumeId } from '../services/favoritesStorage.js'
import { FavoritesContext } from './favoritesContext.js'

export default function FavoritesProvider({ children }) {
  const [store] = useState(createFavoritesStore)
  const favoriteIds = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const savedIds = new Set(favoriteIds)

  return (
    <FavoritesContext.Provider value={{
      favoriteIds,
      favoritesCount: favoriteIds.length,
      isFavorite: (id) => savedIds.has(normalizePerfumeId(id)),
      addFavorite: store.addFavorite,
      removeFavorite: store.removeFavorite,
    }}>
      {children}
    </FavoritesContext.Provider>
  )
}
