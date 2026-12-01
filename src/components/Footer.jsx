import { Link } from 'react-router-dom'
import { catalogNavigation } from '../config/catalogNavigation.js'
import { customerInformationNavigation } from '../config/customerInformationNavigation.js'
import { businessContacts, physicalStore } from '../config/businessInformation.js'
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
            <address className="footer-store">
              <a href={physicalStore.listingUrl} target="_blank" rel="noopener noreferrer">{physicalStore.shortAddress}</a>
              <span>{physicalStore.hours}</span>
              <a href={`tel:${businessContacts.phone.number}`}>{businessContacts.phone.display}</a>
            </address>
          </div>

          <nav aria-labelledby="footer-catalog-title">
            <h2 id="footer-catalog-title">Каталог</h2>
            <ul className="footer-links">
              {catalogNavigation.map(({ label, to, gender }) => (
                <li key={to}><Link to={to}>{catalogLabels[gender] ?? label}</Link></li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="footer-customer-title">
            <h2 id="footer-customer-title">Покупателям</h2>
            <ul className="footer-links">
              {customerInformationNavigation.map(({ title, to }) => <li key={to}><Link to={to}>{title}</Link></li>)}
            </ul>
          </nav>
        </div>

        <ul className="footer-services" aria-label="Доставка и оплата">
          <li><Icon name="truck" /><span>Ozon Доставка</span></li>
          <li><Icon name="shield" /><span>Ozon Pay</span></li>
          <li><a className="footer-community-link" href={businessContacts.telegramCommunity.url} target="_blank" rel="noopener noreferrer">
            <Icon name="telegram" /><span>{businessContacts.telegramCommunity.username}</span>
          </a></li>
        </ul>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} La De Parfum</p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
