import { useState } from 'react'
import { Link } from 'react-router-dom'
import FavoriteButton from './FavoriteButton.jsx'
import Icon from './Icon.jsx'
import PerfumePlaceholder from './PerfumePlaceholder.jsx'

function ProductCard({ id, brand, name, price, variant, presentation, imageUrl }) {
  const [failedImage, setFailedImage] = useState(null)
  const isCatalog = presentation === 'catalog'
  const isPopular = presentation === 'popular'
  const showImage = (isCatalog || isPopular) && imageUrl && failedImage !== imageUrl

  if (isPopular) {
    return (
      <article className="product-card product-card--popular">
        <Link className="product-card-link" to={`/product/${id}`}>
          <div className="product-image">
            {showImage
              ? <img src={imageUrl} alt="" loading="lazy" onError={() => setFailedImage(imageUrl)} />
              : <span>Фото недоступно</span>}
          </div>
          <div className="product-info">
            <p className="product-brand">{brand}</p>
            <h3>{name}</h3>
          </div>
        </Link>
        <FavoriteButton perfumeId={id} className="card-favorite-toggle" />
      </article>
    )
  }

  const content = (
    <>
      <div className="product-image">
        {showImage ? <img src={imageUrl} alt={`${brand} ${name}`} loading="lazy" onError={() => setFailedImage(imageUrl)} /> : <PerfumePlaceholder variant={variant} />}
        {!isCatalog && <FavoriteButton perfumeId={id} className="card-favorite-toggle" />}
        {!isCatalog && <span className="mock-label">МАКЕТ</span>}
      </div>
      <div className="product-info">
        <p className="product-brand">{brand}</p>
        <h3>{name}</h3>
        {!isCatalog && <>
        <p className="product-price">от {price} ₽</p>
        <button className="button product-button" type="button" aria-label={`Подробнее об аромате ${brand} ${name}`}>ПОДРОБНЕЕ <Icon name="arrow" /></button>
        </>}
      </div>
    </>
  )
  return (
    <article className={`product-card${isCatalog ? ' product-card--catalog' : ''}`}>
      {isCatalog ? <Link className="product-card-link" to={`/product/${id}`}>{content}</Link> : content}
      {isCatalog && <FavoriteButton perfumeId={id} className="card-favorite-toggle" />}
    </article>
  )
}

export default ProductCard
