import { Link, matchPath, useLocation } from 'react-router-dom'
import { useCart } from '../context/cartContext.js'
import { useFavorites } from '../context/favoritesContext.js'
import { useCustomerSession } from '../context/customerSessionContext.js'
import Icon from './Icon.jsx'

const items = [
  { label: 'Главная', icon: 'home', to: '/' },
  { label: 'Каталог', icon: 'catalog', to: '/catalog', relatedPaths: ['/product/:id'] },
  { label: 'Избранное', icon: 'heart', to: '/favorites' },
  { label: 'Корзина', icon: 'bag', to: '/cart', relatedPaths: ['/checkout', '/payment-success', '/payment-failed'] },
  { label: 'Профиль', icon: 'user', to: '/profile', relatedPaths: [
    '/profile/login',
    '/profile/details',
    '/profile/orders',
    '/profile/orders/:orderId',
  ] },
]

function BottomNavigation() {
  const { state } = useCustomerSession()
  const authenticated = state === 'authenticated'
  const { cartCount } = useCart()
  const { favoritesCount } = useFavorites()
  const { pathname } = useLocation()
  return (
    <nav className="bottom-navigation" aria-label="Основная навигация" lang="ru">
      {items.map(({ label, icon, to, relatedPaths }) => {
        const onPage = matchPath(to, pathname)
        const inSection = relatedPaths?.some((path) => matchPath(path, pathname))
        const isCart = icon === 'bag'
        const isFavorites = icon === 'heart'

        return (
          <Link key={to} to={to} className="bottom-navigation-item"
            aria-current={onPage ? 'page' : inSection ? 'location' : undefined}
            aria-label={isCart ? `Корзина, ${cartCount} шт.` : isFavorites ? `Избранное, ${favoritesCount} шт.` : undefined}>
            <span className="cart-navigation-icon">
              <Icon name={icon} />
              {icon === 'user' && authenticated && <span className="customer-nav-status" aria-hidden="true" />}
              {isFavorites && favoritesCount > 0 && <span className="cart-badge favorites-badge" aria-hidden="true">{favoritesCount > 99 ? '99+' : favoritesCount}</span>}
              {isCart && cartCount > 0 && <span className="cart-badge" aria-hidden="true">{cartCount > 99 ? '99+' : cartCount}</span>}
            </span>
            <span>{icon === 'user' && !authenticated ? 'Войти' : label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export default BottomNavigation
