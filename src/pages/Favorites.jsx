import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { useFavorites } from '../context/favoritesContext.js'
import { normalizePerfumeId } from '../services/favoritesStorage.js'
import { fetchPerfumes, selectPerfumeImage } from '../services/perfumeApi.js'
import './Favorites.css'

function FavoritesResults({ favoriteIds }) {
  const { removeFavorite } = useFavorites()
  const [result, setResult] = useState({ status: 'loading' })
  const [request, setRequest] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchPerfumes({ signal: controller.signal })
      .then((perfumes) => {
        if (controller.signal.aborted) return
        const byId = new Map(perfumes.map((perfume) => [normalizePerfumeId(perfume.id), perfume]))
        setResult({ status: 'success', byId })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ status: 'error' })
      })
    return () => controller.abort()
  }, [request])

  if (result.status === 'loading') return (
    <div className="store-panel favorites-state">
      <p className="store-status store-status--loading" role="status">Загружаем избранные ароматы…</p>
    </div>
  )

  if (result.status === 'error') return (
    <div className="store-panel favorites-state" role="alert">
      <p className="store-status store-status--error">Не удалось загрузить ароматы. Попробуйте ещё раз.</p>
      <button className="store-button store-button--secondary" type="button" onClick={() => {
        setResult({ status: 'loading' })
        setRequest((value) => value + 1)
      }}>Повторить</button>
    </div>
  )

  const perfumes = favoriteIds.map((id) => result.byId.get(id)).filter(Boolean)
  const unavailableIds = favoriteIds.filter((id) => !result.byId.has(id))

  return (
    <>
      {perfumes.length > 0 && <div className="catalog-grid">
        {perfumes.map((perfume) => (
          <ProductCard key={perfume.id} id={perfume.id} presentation="catalog"
            brand={perfume.brand.name} name={perfume.name} imageUrl={selectPerfumeImage(perfume.images)} />
        ))}
      </div>}
      {unavailableIds.length > 0 && (
        <section className="store-panel favorites-unavailable" aria-labelledby="favorites-unavailable-title">
          <h2 id="favorites-unavailable-title">Недоступные ароматы</h2>
          <ul>
            {unavailableIds.map((id) => (
              <li key={id}>
                <span>Аромат № {id} недоступен.</span>
                <button className="store-button store-button--secondary" type="button"
                  aria-label={`Удалить из избранного: аромат № ${id}`}
                  onClick={() => removeFavorite(id)}>Удалить из избранного</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

export default function Favorites() {
  const { favoriteIds, favoritesCount } = useFavorites()

  return (
    <main className="favorites section-shell">
      <nav className="favorites-breadcrumb" aria-label="Хлебные крошки">
        <Link to="/">Главная</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Избранное</span>
      </nav>
      <div className="favorites-heading">
        <div>
          <h1>Избранное</h1>
          <p role="status">Сохранено ароматов: {favoritesCount}</p>
        </div>
        {favoritesCount > 0 && <Link className="store-button store-button--secondary" to="/catalog">Продолжить покупки</Link>}
      </div>
      {favoritesCount ? <FavoritesResults favoriteIds={favoriteIds} /> : (
        <section className="store-panel favorites-state favorites-empty">
          <Icon name="heart" />
          <h2>В избранном пока пусто</h2>
          <p>Сохраняйте любимые ароматы, чтобы не потерять их.</p>
          <Link className="store-button favorites-empty-action" to="/catalog">Перейти в каталог</Link>
        </section>
      )}
    </main>
  )
}
