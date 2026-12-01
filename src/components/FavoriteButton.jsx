import { useFavorites } from '../context/favoritesContext.js'
import Icon from './Icon.jsx'
import './FavoriteButton.css'

export default function FavoriteButton({ perfumeId, className = '' }) {
  const { isFavorite, addFavorite, removeFavorite } = useFavorites()
  const saved = isFavorite(perfumeId)

  return (
    <button type="button" className={`favorite-toggle ${className}`}
      aria-label={saved ? 'Удалить из избранного' : 'Добавить в избранное'}
      aria-pressed={saved} onClick={() => (saved ? removeFavorite : addFavorite)(perfumeId)}>
      <Icon name="heart" />
    </button>
  )
}
