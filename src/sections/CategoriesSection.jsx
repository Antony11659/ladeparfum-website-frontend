import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { catalogNavigation } from '../config/catalogNavigation.js'

function CategoriesSection() {
  return (
    <nav className="section-shell category-shortcuts" aria-label="Быстрый переход в каталог">
      {catalogNavigation.map(({ label, to, gender, icon }) => (
        <Link key={to} className={gender ? undefined : 'category-shortcut-primary'} to={to}>
          <Icon name={icon} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  )
}

export default CategoriesSection
