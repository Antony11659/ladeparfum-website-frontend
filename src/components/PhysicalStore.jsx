import { useId } from 'react'
import { businessContacts, physicalStore } from '../config/businessInformation.js'
import './PhysicalStore.css'

export default function PhysicalStore({ homepage = false }) {
  const titleId = useId()
  const { name, address, metro, hours, listingUrl, reviewsUrl, mapUrl, directionsUrl } = physicalStore
  const { phone } = businessContacts

  return (
    <section className={homepage ? 'section-shell physical-store physical-store--home' : 'physical-store'} aria-labelledby={titleId}>
      <header className="physical-store-heading">
        {homepage && <p className="eyebrow">ЖДЁМ ВАС</p>}
        <h2 id={titleId}>Наш магазин в Москве</h2>
        {homepage && <p>Познакомьтесь с коллекцией La De Parfum лично.</p>}
      </header>
      <div className="physical-store-grid">
        <div className="store-panel physical-store-details">
          <h3>{name}</h3>
          <dl>
            <div><dt>Адрес</dt><dd>{address}</dd></div>
            <div><dt>Метро</dt><dd>{metro}</dd></div>
            <div><dt>Часы работы</dt><dd>{hours}</dd></div>
            <div><dt>Телефон</dt><dd><a href={`tel:${phone.number}`}>{phone.display}</a></dd></div>
          </dl>
          <div className="physical-store-actions">
            <a className="store-button physical-store-directions" href={directionsUrl}
              target="_blank" rel="noopener noreferrer">Построить маршрут</a>
            <a className="store-button store-button--secondary" href={reviewsUrl}
              target="_blank" rel="noopener noreferrer">Отзывы покупателей</a>
          </div>
        </div>
        <div className="store-panel physical-store-map">
          <a href={listingUrl} target="_blank" rel="noopener noreferrer">Открыть в Яндекс Картах</a>
          <iframe src={mapUrl} loading="lazy" title="Магазин La De Parfum в Москве на Яндекс Картах" />
        </div>
      </div>
    </section>
  )
}
