import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../../components/Icon.jsx'
import CartItemImage from '../../components/CartItemImage.jsx'
import { formatRubles } from '../../services/cartPricing.js'
import { deliveryStages, detailExamples, orderStatuses, previewOrders } from './fixtures.js'
import './OrderPreview.css'

const preview = '/profile/preview'
const history = `${preview}/orders`
const details = `${preview}/order-details`
const filters = { all: 'Все', active: 'Активные', completed: 'Завершённые' }
const emptyMessages = { all: 'У вас пока нет заказов.', active: 'У вас пока нет активных заказов.', completed: 'У вас пока нет завершённых заказов.' }

function OrderStatus({ status }) {
  const { label, tone } = orderStatuses[status]
  return <span className={`order-preview-status order-preview-status--${tone}`}>{label}</span>
}

function Products({ products }) {
  return <ul className="order-preview-products">
    {products.map((product) => (
      <li key={`${product.name}-${product.volume}`}>
        <CartItemImage volume={product.volume} />
        <div>
          <p className="order-preview-muted">{product.brand}</p>
          <p>{product.name}</p>
          <p className="order-preview-muted">{product.volume} мл · {product.quantity} шт.</p>
        </div>
        <strong>{formatRubles(product.total)}</strong>
      </li>
    ))}
  </ul>
}

function AccountSidebar() {
  return <nav className="store-panel order-preview-sidebar" aria-label="Личный кабинет">
    <Link to="/profile"><Icon name="user" /> Профиль</Link>
    <Link to={history} aria-current="location"><Icon name="package" /> Мои заказы</Link>
    <Link to="/favorites"><Icon name="heart" /> Избранное</Link>
    <Link to={`${preview}/personal`}><Icon name="user" /> Личные данные</Link>
    <Link to={`${preview}/addresses`}><Icon name="location" /> Адреса доставки</Link>
  </nav>
}

function PreviewMessage({ children, tone = 'neutral' }) {
  return <div className="store-panel">
    <p className={`store-status store-status--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</p>
  </div>
}

function OrderHistory({ orders, params }) {
  const requested = params.get('filter')
  const filter = Object.hasOwn(filters, requested) ? requested : 'all'
  const state = params.get('state')
  const visible = orders.filter((order) => filter === 'all' || Boolean(order.completed) === (filter === 'completed'))
  function filterPath(key) {
    const search = new URLSearchParams(params)
    search.set('filter', key)
    return `${history}?${search}`
  }

  return <>
    <Link to="/profile">← В личный кабинет</Link>
    <h1>Мои заказы</h1>
    <nav className="order-preview-filters" aria-label="Фильтры заказов">
      {Object.entries(filters).map(([key, title]) => (
        <Link key={key} className="store-button store-button--secondary" to={filterPath(key)} aria-current={filter === key ? 'page' : undefined}>{title}</Link>
      ))}
    </nav>
    {state === 'loading' ? <PreviewMessage tone="loading">Загружаем заказы…</PreviewMessage>
      : state === 'error' ? <PreviewMessage tone="error">Не удалось загрузить заказы.</PreviewMessage>
        : visible.length === 0 ? <PreviewMessage>{emptyMessages[filter]}</PreviewMessage>
          : visible.map((order) => (
            <article className="store-panel order-preview-card" key={order.number}>
              <header className="order-preview-card-top">
                <div><h2>Заказ № {order.number}</h2><p className="order-preview-muted">{order.date}</p></div>
                <OrderStatus status={order.status} />
              </header>
              <Products products={order.products} />
              <div className="order-preview-card-bottom">
                <p>Итого <strong>{formatRubles(order.total)}</strong></p>
                <Link className="store-button store-button--secondary" to={`${details}?order=${previewOrders.indexOf(order) + 1}&filter=${filter}`} aria-label={`Подробнее о заказе № ${order.number}`}>Подробнее</Link>
              </div>
            </article>
          ))}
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

function DeliveryTimeline({ order }) {
  const { note } = orderStatuses[order.status]
  return <section className="store-panel order-preview-card">
    <h2>Отслеживание доставки</h2>
    {note && <p className="order-preview-muted">{note}</p>}
    {order.stage !== null && <ol className="order-preview-timeline">
      {deliveryStages.map((stage, index) => {
        const step = index === order.stage ? 'current' : index < order.stage ? 'complete' : 'future'
        return <li key={stage} data-step={step} aria-current={step === 'current' ? 'step' : undefined}>
          <span className="order-preview-marker">{step === 'complete' ? <Icon name="check" /> : index + 1}</span>
          <div>
            <span>{orderStatuses[stage].label}</span>
            {step === 'current' && <p className="order-preview-current">Текущий статус</p>}
          </div>
        </li>
      })}
    </ol>}
  </section>
}

function OrderDetails({ order, backTo }) {
  let pickupDate = 'Дата доставки не подтверждена.'
  if (order?.status === 'received') pickupDate = 'Заказ получен в пункте выдачи.'
  else if (order?.status === 'ready') pickupDate = 'Заказ можно забрать в пункте выдачи.'
  else if (order && deliveryStages.includes(order.status)) pickupDate = `Дата доставки: ${order.pickup.date}.`

  return <>
    <Link to={backTo}>← Мои заказы</Link>
    <h1>Информация о заказе</h1>
    {!order ? <PreviewMessage tone="error">Информация о заказе недоступна.</PreviewMessage> : <>
      <section className="store-panel order-preview-card">
        <header className="order-preview-card-top">
          <div><h2>Заказ № {order.number}</h2><p className="order-preview-muted">{order.date}</p></div>
          <OrderStatus status={order.status} />
        </header>
        <NumberCopy key={order.number} number={order.number} />
      </section>
      <DeliveryTimeline order={order} />
      <section className="store-panel order-preview-card order-preview-pickup">
        <span className="profile-icon"><Icon name="location" /></span>
        <div><h2>Пункт выдачи Ozon</h2><p>{order.pickup.city}, {order.pickup.address}</p>
          <p className="order-preview-muted">{pickupDate}</p></div>
      </section>
      <section className="store-panel order-preview-card">
        <h2>Товары</h2>
        <Products products={order.products} />
        <dl className="order-preview-totals">
          <div><dt>Товары</dt><dd>{formatRubles(order.subtotal)}</dd></div>
          <div><dt>Скидка</dt><dd>{formatRubles(order.discount ? -order.discount : 0)}</dd></div>
          <div><dt>Доставка</dt><dd>{formatRubles(order.delivery)}</dd></div>
          <div><dt>Итого</dt><dd><strong>{formatRubles(order.total)}</strong></dd></div>
          <div><dt>Статус оплаты</dt><dd>{order.paid === null ? 'Уточняется' : order.paid ? 'Оплачено' : 'Ожидает оплаты'}</dd></div>
          <div><dt>Способ оплаты</dt><dd>Ozon Pay</dd></div>
        </dl>
      </section>
      <section className="store-panel order-preview-card">
        <h2>Помощь с заказом</h2>
        <p className="order-preview-muted">Связь с поддержкой появится позже.</p>
      </section>
    </>}
  </>
}

export default function OrderPreview({ showDetails }) {
  const [params] = useSearchParams()
  const state = params.get('state')
  const filter = params.get('filter')
  const orderIndex = params.get('order') ?? '1'
  const base = /^[1-3]$/.test(orderIndex) ? previewOrders[Number(orderIndex) - 1] : undefined
  const stage = deliveryStages.indexOf(state)
  const example = Object.hasOwn(detailExamples, state) ? detailExamples[state]
    : stage >= 0 ? { status: state, stage } : {}
  const order = base && state !== 'error' ? { ...base, ...example } : null

  return <main className="section-shell order-preview">
    <AccountSidebar />
    <div className="order-preview-content">
      <p className="store-status store-status--warning">Макет заказа. Данные и этапы доставки демонстрационные.</p>
      {showDetails
        ? <OrderDetails order={order} backTo={Object.hasOwn(filters, filter) ? `${history}?filter=${filter}` : history} />
        : <OrderHistory orders={state === 'empty' ? [] : previewOrders} params={params} />}
    </div>
  </main>
}
