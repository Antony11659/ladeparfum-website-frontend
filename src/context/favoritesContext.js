import { createContext, useContext } from 'react'

export const FavoritesContext = createContext(null)

export function useFavorites() {
  const favorites = useContext(FavoritesContext)
  if (!favorites) throw new Error('FavoritesProvider is required')
  return favorites
}
