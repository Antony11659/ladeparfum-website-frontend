import { Link, matchPath, useLocation } from 'react-router-dom'
import { useCart } from '../context/cartContext.js'
import Icon from './Icon.jsx'

const items = [
  { label: 'Главная', icon: 'home', to: '/' },
  { label: 'Каталог', icon: 'catalog', to: '/catalog', relatedPaths: ['/product/:id'] },
  { label: 'Избранное', icon: 'heart', to: '/favorites' },
  { label: 'Корзина', icon: 'bag', to: '/cart', relatedPaths: ['/checkout', '/payment-success', '/payment-failed'] },
  { label: 'Профиль', icon: 'user', to: '/profile' },
]

function BottomNavigation() {
  const { cartCount } = useCart()
  const { pathname } = useLocation()
  return (
    <nav className="bottom-navigation" aria-label="Основная навигация" lang="ru">
      {items.map(({ label, icon, to, relatedPaths }) => {
        const onPage = matchPath(to, pathname)
        const inSection = relatedPaths?.some((path) => matchPath(path, pathname))
        const isCart = icon === 'bag'

        return (
          <Link key={to} to={to} className="bottom-navigation-item"
            aria-current={onPage ? 'page' : inSection ? 'location' : undefined}
            aria-label={isCart ? `Корзина, ${cartCount} шт.` : undefined}>
            <span className="cart-navigation-icon">
              <Icon name={icon} />
              {isCart && cartCount > 0 && <span className="cart-badge" aria-hidden="true">{cartCount > 99 ? '99+' : cartCount}</span>}
            </span>
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export default BottomNavigation
