import { useRef, useState } from 'react'
import Icon from './Icon.jsx'
import PerfumePlaceholder from './PerfumePlaceholder.jsx'
import { selectPerfumeImage } from '../services/perfumeApi.js'
import { bottleImages } from '../config/bottleImages.js'

const slideLabels = ['Аромат-референс', 'Флакон La De Parfum']

function ProductGallery({ product, volume }) {
  const [slide, setSlide] = useState(0)
  const [failedReference, setFailedReference] = useState(null)
  const [failedBottle, setFailedBottle] = useState(null)
  const touchStart = useRef(null)
  const referenceUrl = selectPerfumeImage(product.images)
  const bottleUrl = bottleImages[volume]

  function handleTouchEnd(event) {
    if (touchStart.current === null) return
    const distance = event.changedTouches[0].clientX - touchStart.current
    if (Math.abs(distance) > 50) setSlide((current) => 1 - current)
    touchStart.current = null
  }

  return (
    <section className="product-gallery" aria-label="Референс и флакон La De Parfum" aria-roledescription="карусель">
      <div className="product-gallery-stage" onTouchStart={(event) => { touchStart.current = event.touches[0].clientX }} onTouchEnd={handleTouchEnd} onTouchCancel={() => { touchStart.current = null }}>
        <figure hidden={slide !== 0} aria-label="Слайд 1 из 2">
          <div className="product-gallery-image">
            {referenceUrl && failedReference !== referenceUrl ? (
              <img src={referenceUrl} alt={`Аромат-референс: ${product.brand.name} ${product.name}. Не продаваемый флакон.`} onError={() => setFailedReference(referenceUrl)} />
            ) : <PerfumePlaceholder />}
          </div>
          <figcaption>
            <h2>Аромат-референс</h2>
            <p>Изображение оригинального аромата используется только для сравнения.</p>
          </figcaption>
        </figure>
        <figure hidden={slide !== 1} aria-label="Слайд 2 из 2">
          <div className="product-gallery-image">
            {bottleUrl && failedBottle !== bottleUrl ? (
              <img src={bottleUrl} alt={`Флакон La De Parfum, ${volume} мл — товар, который вы получите`} onError={() => setFailedBottle(bottleUrl)} />
            ) : <div className="product-gallery-unavailable"><PerfumePlaceholder /><p>{volume ? 'Фотография флакона временно недоступна.' : 'Нет доступного объёма для показа флакона.'}</p></div>}
          </div>
          <figcaption>
            <h2>Флакон La De Parfum{volume ? ` · ${volume} мл` : ''}</h2>
            <p>Флакон, который вы получите. Объём соответствует выбранному.</p>
          </figcaption>
        </figure>
      </div>
      <div className="product-gallery-navigation">
        <button className="store-button store-button--secondary product-gallery-prev" type="button" aria-label="Предыдущий слайд" onClick={() => setSlide((current) => 1 - current)}><Icon name="arrow" /></button>
        <div className="product-gallery-current">
          <p className="product-gallery-mobile-label" aria-hidden="true">{slideLabels[slide]}</p>
          <div className="product-gallery-dots" role="group" aria-label="Выбор слайда">
            {slideLabels.map((label, index) => (
              <button key={label} type="button" aria-label={label} aria-pressed={slide === index} onClick={() => setSlide(index)}><span /></button>
            ))}
          </div>
        </div>
        <button className="store-button store-button--secondary" type="button" aria-label="Следующий слайд" onClick={() => setSlide((current) => 1 - current)}><Icon name="arrow" /></button>
      </div>
      <p className="product-gallery-position" aria-live="polite">{slide + 1} / 2 · {slideLabels[slide]}</p>
    </section>
  )
}

export default ProductGallery
