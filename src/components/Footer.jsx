import { Link, useMatch } from 'react-router-dom'
import { catalogNavigation } from '../config/catalogNavigation.js'
import Icon from './Icon.jsx'
import './Footer.css'

function Footer() {
  const isHomepage = useMatch('/')

  if (!isHomepage) {
    return <footer className="site-footer"><p>© 2026 La De Parfum</p></footer>
  }

  return (
    <footer className="site-footer homepage-footer" lang="ru">
      <div className="section-shell">
        <div className="homepage-footer-grid">
          <div className="homepage-footer-identity">
            <Link className="homepage-footer-brand" to="/">
              LA DE PARFUM
              <span>PERFUME COLLECTION</span>
            </Link>
            <p>Твой аромат. Твой характер.</p>
          </div>

          <nav aria-labelledby="footer-catalog-title">
            <h2 id="footer-catalog-title">Каталог</h2>
            <ul className="homepage-footer-links">
              {catalogNavigation.map(({ label, to, gender }) => (
                <li key={to}><Link to={to}>{gender ? label : 'Все ароматы'}</Link></li>
              ))}
            </ul>
          </nav>

          <section aria-labelledby="footer-customer-title">
            <h2 id="footer-customer-title">Покупателям</h2>
            <ul className="homepage-footer-services">
              <li><Icon name="truck" /><span>Доставка Ozon</span></li>
              <li><Icon name="shield" /><span>Оплата через Ozon Pay</span></li>
            </ul>
          </section>
        </div>
        <p className="homepage-footer-copyright">© 2026 La De Parfum</p>
      </div>
    </footer>
  )
}

export default Footer
