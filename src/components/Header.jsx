import { useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useCart } from '../context/cartContext.js'
import { useFavorites } from '../context/favoritesContext.js'
import { useCustomerSession } from '../context/customerSessionContext.js'
import Icon from './Icon.jsx'
import NewYearTheme from './NewYearTheme.jsx'

import { catalogNavigation } from '../config/catalogNavigation.js'

const customerLinks = [
  { to: '/favorites', icon: 'heart', label: 'Избранное' },
  { to: '/cart', icon: 'bag', label: 'Корзина' },
  { to: '/profile', icon: 'user', label: 'Профиль' },
]

function Header() {
  const { state, customer } = useCustomerSession()
  const authenticated = state === 'authenticated'
  const accountLabel = authenticated ? customer.name || 'Профиль' : 'Войти'
  const { cartCount } = useCart()
  const { favoritesCount } = useFavorites()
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
          <NewYearTheme placement="logo" />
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
        <nav className="header-customer-navigation" aria-label="Покупателям">
          {customerLinks.map(({ to, icon, label }) => (
            <NavLink key={to} to={to} end={to !== '/profile'} className="header-customer-link"
              aria-label={icon === 'bag' ? `Корзина, ${cartCount} шт.` : icon === 'heart' ? `Избранное, ${favoritesCount} шт.` : undefined}
              onClick={() => setMenuOpen(false)}>
              <span className="header-customer-icon">
                <Icon name={icon} />
                {icon === 'user' && authenticated && <span className="customer-nav-status" aria-hidden="true" />}
                {icon === 'heart' && favoritesCount > 0 && <span className="cart-badge favorites-badge" aria-hidden="true">{favoritesCount > 99 ? '99+' : favoritesCount}</span>}
                {icon === 'bag' && cartCount > 0 && <span className="cart-badge" aria-hidden="true">{cartCount > 99 ? '99+' : cartCount}</span>}
              </span>
              <span className={icon === 'user' ? 'header-account-label' : undefined}
                title={icon === 'user' ? accountLabel : undefined}>{icon === 'user' ? accountLabel : label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}

export default Header
