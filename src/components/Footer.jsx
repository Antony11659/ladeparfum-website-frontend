import { Link } from 'react-router-dom'
import { catalogNavigation } from '../config/catalogNavigation.js'
import Icon from './Icon.jsx'
import './Footer.css'

const catalogLabels = {
  '': 'Все ароматы',
  F: 'Женские ароматы',
  M: 'Мужские ароматы',
  U: 'Унисекс',
}

function Footer() {
  return (
    <footer className="site-footer" lang="ru">
      <div className="section-shell">
        <div className="footer-grid">
          <div className="footer-identity">
            <Link className="footer-brand" to="/">
              LA DE PARFUM
              <span>PERFUME COLLECTION</span>
            </Link>
            <p className="footer-tagline">Мир любимых ароматов</p>
            <p className="footer-description">Парфюмерия для каждого момента вашей жизни.</p>
          </div>

          <nav aria-labelledby="footer-catalog-title">
            <h2 id="footer-catalog-title">Каталог</h2>
            <ul className="footer-links">
              {catalogNavigation.map(({ label, to, gender }) => (
                <li key={to}><Link to={to}>{catalogLabels[gender] ?? label}</Link></li>
              ))}
            </ul>
          </nav>

          <section aria-labelledby="footer-customer-title">
            <h2 id="footer-customer-title">Покупателям</h2>
            <p className="footer-description">Доступность и стоимость доставки уточняются при оформлении заказа.</p>
          </section>
        </div>

        <ul className="footer-services" aria-label="Доставка и оплата">
          <li><Icon name="truck" /><span>Ozon Доставка</span></li>
          <li><Icon name="shield" /><span>Ozon Pay</span></li>
        </ul>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} La De Parfum</p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
