import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useCart } from '../context/cartContext.js'
import Icon from './Icon.jsx'

import { catalogNavigation } from '../config/catalogNavigation.js'

function Header() {
  const { cartCount } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef(null)
  const searchInput = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const search = params.get('q') ?? ''
  const gender = params.get('gender') ?? ''

  function submitSearch(event) {
    event.preventDefault()
    const query = searchInput.current.value.trim()
    setMenuOpen(false)
    navigate(query ? `/catalog?${new URLSearchParams({ q: query })}` : '/catalog')
  }

  function closeMenuOnEscape(event) {
    if (event.key === 'Escape' && menuOpen) {
      setMenuOpen(false)
      menuButton.current.focus()
    }
  }

  return (
    <header className="site-header" lang="ru" onKeyDown={closeMenuOnEscape}>
      <div className="header-inner">
        <button ref={menuButton} className="icon-button header-menu" type="button" aria-label="Меню" aria-expanded={menuOpen} aria-controls="header-navigation" onClick={() => setMenuOpen(!menuOpen)}><Icon name="menu" /></button>
        <Link className="brand" to="/" onClick={() => setMenuOpen(false)}>
          LA DE PARFUM
          <span>PERFUME COLLECTION</span>
        </Link>
        <nav id="header-navigation" className={`header-navigation${menuOpen ? ' is-open' : ''}`} aria-label="Категории каталога">
          {catalogNavigation.map((item) => (
            <Link key={item.to} to={item.to} aria-current={location.pathname === '/catalog' && gender === item.gender ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{item.label}</Link>
          ))}
        </nav>
        <div className="header-actions">
          <button className="icon-button" type="button" aria-label="Поиск" onClick={() => { setMenuOpen(false); searchInput.current.focus() }}><Icon name="search" /></button>
          <Link className="icon-button cart-navigation-link" to="/cart" onClick={() => setMenuOpen(false)} aria-label={`Корзина, ${cartCount} шт.`}><Icon name="bag" />{cartCount > 0 && <span className="cart-badge" aria-hidden="true">{cartCount > 99 ? '99+' : cartCount}</span>}</Link>
        </div>
        <form className="header-search" role="search" onSubmit={submitSearch}>
          <button className="icon-button" type="submit" aria-label="Найти аромат"><Icon name="search" /></button>
          <input ref={searchInput} key={location.key} type="search" aria-label="Поиск по названию или бренду" placeholder="Поиск ароматов..." defaultValue={search} />
        </form>
      </div>
    </header>
  )
}

export default Header
