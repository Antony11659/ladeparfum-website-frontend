import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import './CustomerPlaceholder.css'

export default function CustomerPlaceholder({ icon, title, message, catalogLink }) {
  return (
    <main className="section-shell customer-placeholder">
      <section className="store-panel customer-placeholder-panel">
        <Icon name={icon} />
        <h1>{title}</h1>
        <p>{message}</p>
        {catalogLink && <Link className="store-button" to="/catalog">Перейти в каталог</Link>}
      </section>
    </main>
  )
}
