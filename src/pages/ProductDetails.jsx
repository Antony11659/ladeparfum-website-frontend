import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCart } from '../context/cartContext.js'
import FavoriteButton from '../components/FavoriteButton.jsx'
import Icon from '../components/Icon.jsx'
import ProductGallery from '../components/ProductGallery.jsx'
import { fetchPerfumes, fetchPrices } from '../services/perfumeApi.js'
import { bottleImages } from '../config/bottleImages.js'
import './ProductDetails.css'

function ProductDetailsContent({ id }) {
  const { addItem, cartCount, cartItems } = useCart()
  const [cartMessage, setCartMessage] = useState('')
  const [status, setStatus] = useState('loading')
  const [product, setProduct] = useState(null)
  const [prices, setPrices] = useState([])
  const [priceError, setPriceError] = useState(false)
  const [selectedVolume, setSelectedVolume] = useState(null)
  const [request, setRequest] = useState(0)
  const positionedResult = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    async function loadProduct() {
      try {
        const perfumes = await fetchPerfumes({ signal: controller.signal })
        if (controller.signal.aborted) return
        const perfume = perfumes.find((item) => String(item.id) === id)
        if (!perfume) {
          setStatus('not-found')
          return
        }
        setProduct(perfume)
        try {
          const priceList = await fetchPrices({ signal: controller.signal })
          if (controller.signal.aborted) return
          setPrices(priceList)
          setPriceError(false)
        } catch {
          if (controller.signal.aborted) return
          setPriceError(true)
          setPrices([])
        }
        setStatus('success')
      } catch {
        if (!controller.signal.aborted) setStatus('error')
      }
    }
    loadProduct()
    return () => controller.abort()
  }, [id, request])

  useEffect(() => { window.scrollTo(0, 0) }, [id])

  useLayoutEffect(() => {
    if (status === 'loading' || positionedResult.current) return
    // History can restore a scroll offset while the product data is loading.
    window.scrollTo(0, 0)
    positionedResult.current = true
  }, [status])

  function retry() {
    setStatus('loading')
    setRequest((value) => value + 1)
  }

  const volumes = Object.keys(bottleImages).map(Number)
    .filter((volume) => product?.variants?.some((variant) => variant.volume_ml === volume))
  const availableVolumes = volumes.filter((volume) => {
    const variant = product.variants.find((item) => item.volume_ml === volume)
    return Number.isSafeInteger(variant.id) && variant.id > 0 &&
      prices.some((price) => price.volume_ml === volume && Number.isFinite(price.website_price) && price.website_price > 0)
  })
  const volume = availableVolumes.includes(selectedVolume) ? selectedVolume : availableVolumes[0]
  const selectedPrice = prices.find((price) => price.volume_ml === volume && Number.isFinite(price.website_price) && price.website_price > 0)?.website_price

  const selectedVariant = product?.variants?.find((variant) => variant.volume_ml === volume)
  const canAddToCart = Number.isSafeInteger(selectedVariant?.id) && selectedVariant.id > 0 && selectedPrice !== undefined
  const isInCart = canAddToCart && cartItems.some((item) => item.variantId === selectedVariant.id)

  function addToCart() {
    if (!canAddToCart) return
    addItem(selectedVariant.id)
    setCartMessage(`Товар добавлен в корзину. Всего флаконов: ${cartCount + 1}.`)
  }

  return (
    <main className="product-details section-shell" lang="ru">
      <Link className="product-back" to="/catalog">← В каталог</Link>
      <nav className="product-breadcrumb" aria-label="Хлебные крошки">
        <Link to="/">Главная</Link><span aria-hidden="true">/</span>
        <Link to="/catalog">Каталог</Link>
        {status === 'success' && product && <>
          <span aria-hidden="true">/</span><span aria-current="page">{product.name}</span>
        </>}
      </nav>
      {status === 'loading' && <div className="store-panel product-state">
        <p className="store-status store-status--loading" role="status">Загружаем аромат и цены…</p>
      </div>}
      {status === 'error' && <div className="store-panel product-state" role="alert">
        <p className="store-status store-status--error">Не удалось загрузить аромат. Проверьте подключение и попробуйте ещё раз.</p>
        <button className="store-button store-button--secondary" type="button" onClick={retry}>Повторить</button>
      </div>}
      {status === 'not-found' && <div className="store-panel product-state">
        <h1>Аромат не найден</h1><p>Вернитесь в каталог, чтобы выбрать другой аромат.</p>
      </div>}
      {status === 'success' && product && (
        <div className="product-details-layout">
          <div className="product-heading">
            <p className="product-details-brand">{product.brand.name}</p>
            <h1>{product.name}</h1>
            <p className="product-inspiration">Аромат по мотивам {product.brand.name} {product.name}</p>
            <FavoriteButton perfumeId={product.id} className="product-favorite" />
          </div>
          <ProductGallery product={product} volume={volume} />
          <div className="store-panel product-disclaimer">
            <Icon name="info" />
            <p>La De Parfum — самостоятельный продукт, вдохновлённый указанным ароматом. Не является оригинальной продукцией указанного бренда.</p>
          </div>
          <div className="product-purchase">
            {volumes.length > 0 && <fieldset className="product-volumes">
              <legend>
                <span className="product-volumes-desktop-label">Объём флакона La De Parfum</span>
                <span className="product-volumes-mobile-label">Выберите объём</span>
              </legend>
              {volumes.map((item) => <button key={item} className="store-button store-button--secondary" type="button"
                aria-pressed={volume === item} disabled={!availableVolumes.includes(item)}
                onClick={() => setSelectedVolume(item)}>{item} мл</button>)}
            </fieldset>}
            {priceError ? <div className="product-price-error" role="alert">
              <p className="store-status store-status--error">Не удалось загрузить цены. Выбор объёма временно недоступен.</p>
              <button className="store-button store-button--secondary" type="button" onClick={retry}>Повторить загрузку цен</button>
            </div> : availableVolumes.length > 0 ? (
              <p className="product-details-price" aria-live="polite">{selectedPrice.toLocaleString('ru-RU')} ₽</p>
            ) : <p className="store-status store-status--warning">Нет доступных объёмов с актуальной ценой и фотографией флакона.</p>}
            {isInCart ? (
              <Link className="store-button product-cart-button" to="/cart">
                <Icon name="check" /> В корзине
              </Link>
            ) : (
              <button className="store-button product-cart-button" type="button" disabled={!canAddToCart} onClick={addToCart}>
                <Icon name="bag" className="product-cart-bag" /> В корзину
              </button>
            )}
            <p className="product-cart-note" role="status">{cartMessage}</p>
          </div>
          <div className="product-extras">
            <section className="store-panel product-delivery" aria-labelledby="product-delivery-title">
              <Icon name="truck" />
              <div>
                <h2 id="product-delivery-title">Доставка</h2>
                <p>Доступность и стоимость доставки уточняются при оформлении заказа.</p>
              </div>
            </section>
            {product.fragrance_family && <section className="product-characteristics">
              <h2>Характеристики аромата-референса</h2>
              <dl><dt>Семейство ароматов</dt><dd>{product.fragrance_family}</dd></dl>
            </section>}
          </div>
        </div>
      )}
    </main>
  )
}

function ProductDetails() {
  const { id } = useParams()
  return <ProductDetailsContent key={id} id={id} />
}

export default ProductDetails
