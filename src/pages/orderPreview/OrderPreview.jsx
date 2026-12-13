import OrderTrackingGuide from '../../components/OrderTrackingGuide.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../../components/Icon.jsx'
import CartItemImage from '../../components/CartItemImage.jsx'
import { useCustomerSession } from '../../context/customerSessionContext.js'
import { formatRubles } from '../../services/cartPricing.js'
import './OrderPreview.css'

const ordersPath = '/profile/orders'
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' })
const paymentStatuses = new Map([
  ['confirmed', ['Оплачено', 'success']],
  ['ready', ['Ожидает оплаты', 'warning']],
  ['reserved', ['Оплата подготавливается', 'progress']],
  ['unknown', ['Статус оплаты уточняется', 'warning']],
  [null, ['Оплата не начата', 'warning']],
])
const orderPagePath = (page) => page === 1 ? ordersPath : `${ordersPath}?page=${page}`
const displayPrice = (amount) => Number.isFinite(amount) ? formatRubles(amount) : '—'

function PaymentStatus({ state }) {
  const [label, tone] = paymentStatuses.get(state) ?? ['Статус оплаты недоступен', 'warning']
  return <span className={`order-preview-status order-preview-status--${tone}`}>{label}</span>
}

function OrderHeading({ order }) {
  const parsedDate = order.createdAt ? new Date(order.createdAt) : null
  return <header className="order-preview-card-top">
    <div>
      <h2>Заказ № {order.orderNumber}</h2>
      {parsedDate && Number.isFinite(parsedDate.getTime()) &&
        <time className="order-preview-muted" dateTime={order.createdAt}>{dateFormat.format(parsedDate)}</time>}
    </div>
    <PaymentStatus state={order.paymentState} />
  </header>
}

function ProductImage({ url, volume }) {
  const [failedUrl, setFailedUrl] = useState(null)
  if (typeof url !== 'string' || !url.startsWith('https://') || failedUrl === url) {
    return <CartItemImage volume={volume} />
  }
  return <div className="cart-item-image">
    <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} />
  </div>
}

function Products({ products }) {
  return <ul className="order-preview-products">
    {products.map((product, index) => (
      <li key={`${product.variantId}-${index}`}>
        <ProductImage url={product.imageUrl} volume={product.volumeMl} />
        <div>
          {product.brand && <p className="order-preview-muted">{product.brand}</p>}
          <p>{product.name || 'Название товара недоступно'}</p>
          <p className="order-preview-muted">
            {product.volumeMl != null && `${product.volumeMl} мл · `}{product.quantity} шт.
            {Number.isFinite(product.unitPrice) && ` · ${displayPrice(product.unitPrice)} за шт.`}
          </p>
        </div>
        <strong>{displayPrice(product.lineTotal)}</strong>
      </li>
    ))}
  </ul>
}

function AccountSidebar() {
  return <nav className="store-panel order-preview-sidebar" aria-label="Личный кабинет">
    <Link to="/profile"><Icon name="user" /> Профиль</Link>
    <Link to={ordersPath} aria-current="location"><Icon name="package" /> Мои заказы</Link>
    <Link to="/favorites"><Icon name="heart" /> Избранное</Link>
    <Link to="/profile/details"><Icon name="user" /> Личные данные</Link>
  </nav>
}

function OrderMessage({ children, tone = 'neutral', action }) {
  return <div className="store-panel order-preview-card">
    <p className={`store-status store-status--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</p>
    {action}
  </div>
}

function OrderHistory({ result }) {
  const { orders, page, hasMore } = result
  return <>
    {orders.length === 0 && <OrderMessage>{page === 1 ? 'У вас пока нет заказов.' : 'На этой странице нет заказов.'}</OrderMessage>}
    {orders.map((order) => (
      <article className="store-panel order-preview-card" key={order.id}>
        <OrderHeading order={order} />
        <Products products={order.items} />
        <div className="order-preview-card-bottom">
          <p>Итого <strong>{displayPrice(order.total)}</strong></p>
          <Link className="store-button store-button--secondary"
            to={`${ordersPath}/${order.id}${page === 1 ? '' : `?page=${page}`}`}
            aria-label={`Подробнее о заказе № ${order.orderNumber}`}>Подробнее</Link>
        </div>
      </article>
    ))}
    {(page > 1 || hasMore) && <nav className="order-preview-pagination" aria-label="Страницы заказов">
      {page > 1 && <Link className="store-button store-button--secondary" to={orderPagePath(page - 1)}>Назад</Link>}
      <span>Страница {page}</span>
      {hasMore && page < 1000 && <Link className="store-button store-button--secondary" to={orderPagePath(page + 1)}>Далее</Link>}
    </nav>}
  </>
}

function NumberCopy({ number }) {
  const [feedback, setFeedback] = useState('')
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(number)
      if (active.current) setFeedback('Номер заказа скопирован.')
    } catch {
      if (active.current) setFeedback('Не удалось скопировать. Выделите номер и скопируйте его вручную.')
    }
  }

  return <div className="order-preview-copy">
    <button className="store-button store-button--secondary" type="button" onClick={copy}>Скопировать номер заказа</button>
    <p className="order-preview-muted" role="status">{feedback}</p>
  </div>
}

function isRegisteredOzonShipment(delivery) {
  return delivery.provider === 'ozon' && delivery.shipmentRegistered === true
}

function DeliveryDetails({ delivery }) {
  const ozon = delivery.provider === 'ozon'
  const registered = isRegisteredOzonShipment(delivery)
  const { pickupPointName, pickupPointAddress } = delivery
  if (!registered && !pickupPointName && !pickupPointAddress) return null

  return <section className="store-panel order-preview-card order-preview-pickup">
    <span className="profile-icon" aria-hidden="true"><Icon name="location" /></span>
    <div className="order-preview-delivery">
      <div className="order-preview-delivery-heading">
        <h2>{ozon ? 'Доставка Ozon' : 'Пункт выдачи'}</h2>
        {registered && <span className="order-preview-status order-preview-status--progress">Отправление оформлено</span>}
      </div>
      {(pickupPointName || pickupPointAddress) && <div>
        {ozon && <p className="order-preview-muted">Пункт выдачи</p>}
        {pickupPointName && <p>{pickupPointName}</p>}
        {pickupPointAddress && <p className="order-preview-muted">{pickupPointAddress}</p>}
      </div>}
      {registered && <p className="order-preview-muted">Штрихкоды для получения доступны в приложении Ozon.</p>}
    </div>
  </section>
}

function OrderDetails({ order }) {
  return <>
    <section className="store-panel order-preview-card">
      <OrderHeading order={order} />
      <NumberCopy number={order.orderNumber} />
    </section>
    {order.deliveries.map((delivery, index) => <DeliveryDetails key={index} delivery={delivery} />)}
    {order.deliveries.some(isRegisteredOzonShipment) && <OrderTrackingGuide />}
    <section className="store-panel order-preview-card">
      <h2>Товары</h2>
      <Products products={order.items} />
      <dl className="order-preview-totals">
        <div><dt>Товары</dt><dd>{displayPrice(order.subtotal)}</dd></div>
        <div><dt>Доставка</dt><dd>{displayPrice(order.deliveryPrice)}</dd></div>
        <div><dt>Итого</dt><dd><strong>{displayPrice(order.total)}</strong></dd></div>
      </dl>
    </section>
  </>
}

function OrderRequest({ page, orderId, loadOrders }) {
  const [request, setRequest] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })
  const invalidOrder = orderId !== undefined && (!Number.isSafeInteger(orderId) || orderId < 1)

  useEffect(() => {
    if (invalidOrder) return
    const controller = new AbortController()
    loadOrders({ page, orderId }, controller.signal).then((value) => {
      if (!controller.signal.aborted) setResult({ status: 'success', value })
    }).catch((error) => {
      if (!controller.signal.aborted) setResult({ status: error.status === 404 ? 'notFound' : 'error' })
    })
    return () => controller.abort()
  }, [invalidOrder, loadOrders, orderId, page, request])

  if (invalidOrder || result.status === 'notFound') return <OrderMessage tone="error">Информация о заказе недоступна.</OrderMessage>
  if (result.status === 'loading') return <OrderMessage tone="loading">{orderId === undefined ? 'Загружаем заказы…' : 'Загружаем заказ…'}</OrderMessage>
  if (result.status === 'error') return <OrderMessage tone="error" action={
    <button className="store-button store-button--secondary" type="button" onClick={() => {
      setResult({ status: 'loading' })
      setRequest((current) => current + 1)
    }}>Попробовать снова</button>
  }>{orderId === undefined ? 'Не удалось загрузить заказы.' : 'Не удалось загрузить заказ.'}</OrderMessage>
  return orderId === undefined
    ? <OrderHistory result={result.value} />
    : <OrderDetails order={result.value.order} />
}

export default function OrderPreview() {
  const { state, customer, pending, loadOrders, watchOrderSession, retrySession } = useCustomerSession()
  const { orderId } = useParams()
  const [params] = useSearchParams()
  const candidatePage = Number(params.get('page'))
  const page = Number.isInteger(candidatePage) && candidatePage >= 1 && candidatePage <= 1000 ? candidatePage : 1
  const numericId = orderId === undefined ? undefined : (/^[1-9]\d*$/.test(orderId) ? Number(orderId) : NaN)
  const signedIn = state === 'authenticated' && typeof customer?.id === 'string' && Boolean(customer.id)

  useEffect(watchOrderSession, [watchOrderSession])

  return <main className="section-shell order-preview">
    {signedIn && <AccountSidebar />}
    <div className="order-preview-content">
      <Link to={orderId === undefined ? '/profile' : orderPagePath(page)}>
        {orderId === undefined ? '← В личный кабинет' : '← Мои заказы'}
      </Link>
      <h1>{orderId === undefined ? 'Мои заказы' : 'Информация о заказе'}</h1>
      {state === 'checking' || pending ? <OrderMessage tone="loading">Проверяем сессию…</OrderMessage>
        : state === 'unverified' ? <OrderMessage tone="error" action={
          <button className="store-button store-button--secondary" type="button" onClick={retrySession}>Проверить снова</button>
        }>Не удалось проверить сессию.</OrderMessage>
        : !signedIn ? <OrderMessage action={<Link className="store-button" to="/profile/login">Войти</Link>}>
          Войдите в аккаунт, чтобы посмотреть заказы.
        </OrderMessage>
        : <OrderRequest key={`${customer.id}:${orderId ?? ''}:${page}`} orderId={numericId} page={page} loadOrders={loadOrders} />}
    </div>
  </main>
}
