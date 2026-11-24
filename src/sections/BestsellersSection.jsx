import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { fetchPerfumes, selectPerfumeImage } from '../services/perfumeApi.js'

const popularIds = ['1', '229', '194', '128', '244']

function selectPopularPerfumes(perfumes) {
  const byId = new Map()
  for (const perfume of perfumes) {
    const id = String(perfume.id)
    if (!byId.has(id)) byId.set(id, perfume)
  }

  const selected = []
  for (const id of new Set([...popularIds, ...byId.keys()])) {
    if (byId.has(id)) selected.push(byId.get(id))
    if (selected.length === 10) break
  }
  return selected
}

function BestsellersSection() {
  const [result, setResult] = useState({ status: 'loading', products: [] })

  useEffect(() => {
    const controller = new AbortController()
    fetchPerfumes({ signal: controller.signal })
      .then((perfumes) => {
        if (!controller.signal.aborted) {
          setResult({ status: 'success', products: selectPopularPerfumes(perfumes) })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ status: 'error', products: [] })
      })
    return () => controller.abort()
  }, [])

  return (
    <section className="section-shell popular-perfumes" aria-labelledby="bestsellers-title">
      <div className="section-heading">
        <h2 id="bestsellers-title">Чаще всего покупают</h2>
        <Link className="popular-catalog-link" to="/catalog">Все ароматы <Icon name="arrow" /></Link>
      </div>
      {result.status === 'loading' && <p className="popular-status" role="status">Загружаем ароматы…</p>}
      {result.status === 'error' && <p className="popular-status" role="status">Не удалось загрузить ароматы.</p>}
      {result.status === 'success' && result.products.length === 0 && <p className="popular-status">Ароматы пока отсутствуют.</p>}
      {result.products.length > 0 && (
        <div className="product-grid popular-grid">
          {result.products.map(({ id, name, brand, images }) => (
            <ProductCard key={id} id={id} name={name} brand={brand.name} imageUrl={selectPerfumeImage(images)} presentation="popular" />
          ))}
        </div>
      )}
    </section>
  )
}

export default BestsellersSection
