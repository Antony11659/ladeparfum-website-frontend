import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { fetchPerfumes, selectPerfumeImage } from '../services/perfumeApi.js'
import './Catalog.css'

const genders = [
  { value: '', label: 'Все' },
  { value: 'F', label: 'Женские' },
  { value: 'M', label: 'Мужские' },
  { value: 'U', label: 'Унисекс' },
]

function perfumeCount(count) {
  const lastTwo = count % 100
  const last = count % 10
  const word = lastTwo >= 11 && lastTwo <= 14 ? 'ароматов' : last === 1 ? 'аромат' : last >= 2 && last <= 4 ? 'аромата' : 'ароматов'
  return `Найдено ${count} ${word}`
}

function CatalogResults({ initialSearch, initialGender }) {
  const [perfumes, setPerfumes] = useState([])
  const [status, setStatus] = useState('loading')
  const [request, setRequest] = useState(0)
  const [search, setSearch] = useState(initialSearch)
  const [gender, setGender] = useState(initialGender)
  const [brand, setBrand] = useState('')
  const [brandSearch, setBrandSearch] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterToggle = useRef(null)
  const [sorting, setSorting] = useState('asc')
  const [visibleCount, setVisibleCount] = useState(20)

  useEffect(() => {
    const controller = new AbortController()
    fetchPerfumes({ signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return
        setPerfumes(data)
        setStatus('success')
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error')
      })
    return () => controller.abort()
  }, [request])

  function changeFilter(setValue, value) {
    setValue(value)
    setVisibleCount(20)
  }

  const brands = [...new Set(perfumes.map((perfume) => perfume.brand.name))]
    .sort((a, b) => a.localeCompare(b, ['ru', 'en']))
  const query = search.trim().toLocaleLowerCase()
  const matches = perfumes.filter((perfume) => (
    // The live API currently uses W; accept the documented F value too.
    (!gender || perfume.gender === gender || (gender === 'F' && perfume.gender === 'W')) &&
    (!brand || perfume.brand.name === brand) &&
    (!query || perfume.name.toLocaleLowerCase().includes(query) || perfume.brand.name.toLocaleLowerCase().includes(query))
  )).sort((a, b) => (
    (sorting === 'asc' ? 1 : -1) * a.name.localeCompare(b.name, ['ru', 'en'])
  ))

  const brandQuery = brandSearch.trim().toLocaleLowerCase()
  const matchingBrands = brands.filter((name) => name.toLocaleLowerCase().includes(brandQuery))

  function resetFilters() {
    setSearch('')
    setGender('')
    setBrand('')
    setBrandSearch('')
    setVisibleCount(20)
  }

  function renderGenders(className) {
    return (
      <div className={className} role="group" aria-label="Для кого">
        {genders.map(({ value, label }) => (
          <button key={value} className="store-button store-button--secondary" type="button"
            aria-pressed={gender === value} onClick={() => changeFilter(setGender, value)}>
            {label}
          </button>
        ))}
      </div>
    )
  }

  return (
    <main className="catalog section-shell" lang="ru">
      <nav className="catalog-breadcrumb" aria-label="Хлебные крошки">
        <Link to="/">Главная</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Каталог</span>
      </nav>
      <h1>Каталог ароматов</h1>
      <label className="catalog-search">
        <span>Поиск по названию или бренду</span>
        <input className="store-field" type="search" placeholder="Поиск аромата…" value={search}
          onChange={(event) => changeFilter(setSearch, event.target.value)} />
      </label>

      {renderGenders('catalog-genders catalog-genders--mobile')}

      <div className="catalog-layout">
        <div className="catalog-controls">
          <button className="store-button store-button--secondary catalog-filter-toggle"
            type="button" ref={filterToggle} aria-expanded={filtersOpen} aria-controls="catalog-filters"
            onClick={() => setFiltersOpen((open) => !open)}>
            <Icon name="filter" /> Фильтры{brand ? ' · 1' : ''}
          </button>
          <label className="catalog-sort">
            <span>Сортировка</span>
            <select className="store-field" value={sorting} onChange={(event) => changeFilter(setSorting, event.target.value)}>
              <option value="asc">Название: А–Я</option>
              <option value="desc">Название: Я–А</option>
            </select>
          </label>
        </div>

        <aside className="store-panel catalog-sidebar" id="catalog-filters"
          aria-labelledby="catalog-filters-title" data-open={filtersOpen}>
          <h2 id="catalog-filters-title">Фильтры</h2>
          <div className="catalog-sidebar-genders">
            <h3>Для кого</h3>
            {renderGenders('catalog-genders catalog-genders--sidebar')}
          </div>
          <fieldset className="catalog-brand-filter">
            <legend>Бренды</legend>
            <label className="catalog-brand-search">
              <span>Поиск бренда</span>
              <input className="store-field" type="search" value={brandSearch}
                onChange={(event) => setBrandSearch(event.target.value)} />
            </label>
            <div className="catalog-brand-list">
              {['', ...matchingBrands].map((name) => (
                <label key={name}>
                  <input type="radio" name="catalog-brand" checked={brand === name}
                    onChange={() => changeFilter(setBrand, name)} />
                  <span>{name || 'Все бренды'}</span>
                </label>
              ))}
              {status === 'success' && !matchingBrands.length && <p>Бренды не найдены.</p>}
            </div>
          </fieldset>
          <button className="store-button store-button--secondary" type="button"
            onClick={resetFilters}>Сбросить фильтры</button>
          <button className="store-button catalog-filter-apply" type="button" onClick={() => {
            setFiltersOpen(false)
            filterToggle.current?.focus()
          }}>Показать ароматы</button>
        </aside>

        <div className="catalog-products">
          {status === 'success' && <p className="catalog-count" role="status">{perfumeCount(matches.length)}</p>}
          {status === 'loading' && <div className="store-panel catalog-message">
            <p className="store-status store-status--loading" role="status">Загружаем каталог ароматов…</p>
          </div>}
          {status === 'error' && (
            <div className="store-panel catalog-message" role="alert">
              <p className="store-status store-status--error">Не удалось загрузить каталог. Проверьте подключение к интернету и попробуйте ещё раз.</p>
              <button className="store-button store-button--secondary" type="button" onClick={() => { setStatus('loading'); setRequest((value) => value + 1) }}>Повторить</button>
            </div>
          )}
          {status === 'success' && (matches.length ? (
            <>
              <div className="catalog-grid">
                {matches.slice(0, visibleCount).map((perfume) => (
                  <ProductCard id={perfume.id} key={perfume.id} presentation="catalog" brand={perfume.brand.name} name={perfume.name} imageUrl={selectPerfumeImage(perfume.images)} />
                ))}
              </div>
              {visibleCount < matches.length && <button className="store-button store-button--secondary catalog-more" type="button" onClick={() => setVisibleCount((count) => count + 20)}>Показать ещё</button>}
            </>
          ) : <p className="store-panel catalog-message">Ароматы не найдены. Попробуйте изменить поиск или фильтры.</p>)}
        </div>
      </div>
    </main>
  )
}

function Catalog() {
  const [params] = useSearchParams()
  const search = params.get('q') ?? ''
  const requestedGender = params.get('gender')
  const gender = genders.find(({ value }) => value === requestedGender)?.value ?? ''

  return <CatalogResults key={JSON.stringify([search, gender])} initialSearch={search} initialGender={gender} />
}

export default Catalog
