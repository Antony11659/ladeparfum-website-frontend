import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/cartContext.js'
import Icon from '../components/Icon.jsx'
import CartItem from '../components/CartItem.jsx'
import CartPromo from '../components/CartPromo.jsx'
import ManualOrderPanel from '../components/ManualOrderPanel.jsx'
import { businessContacts } from '../config/businessInformation.js'
import { buildManualOrderMessage } from '../services/manualOrderMessage.js'
import { fetchPerfumes, fetchPrices } from '../services/perfumeApi.js'
import { calculateCartTotals, formatRubles, resolveCartLines } from '../services/cartPricing.js'
import { deliveryConfigured } from '../services/deliveryApi.js'
import { WEBSITE_OZON_PAY_ENABLED } from '../services/websitePaymentsApi.js'
import './Cart.css'

const orderingMethods = {
  ozon: { title: 'Ozon Доставка', description: 'Получение в пункте выдачи', icon: 'package', action: 'Оформить заказ' },
  telegram: { title: 'Telegram', description: 'Заказ через администратора', icon: 'telegram', action: 'Заказать через Telegram', href: businessContacts.telegramSupport.url },
  max: { title: 'MAX', description: 'Заказ через администратора', icon: 'support', action: 'Заказать через MAX', href: businessContacts.maxSupport.url },
  phone: { title: 'По телефону', description: businessContacts.phone.display, icon: 'phone', action: 'Позвонить и заказать', href: `tel:${businessContacts.phone.number}` },
}

function Cart() {
  const { cartItems, cartCount, storageError } = useCart()
  const [data, setData] = useState({ status: 'loading', perfumes: [], prices: [] })
  const [request, setRequest] = useState(0)
  const [promo, setPromo] = useState({ pricingMode: 'website', activeCode: null, validationStatus: 'loading' })
  const [orderingMethod, setOrderingMethod] = useState('ozon')
  const [messageOpen, setMessageOpen] = useState(false)
  const promoTransition = useRef(false)
  const manualAction = useRef(null)
  const handlePromoChange = useCallback((_mode, details) => {
    promoTransition.current = false
    setPromo(details)
  }, [])

  function markPromoTransition() {
    promoTransition.current = true
    setPromo((current) => ({ ...current, validationStatus: 'loading' }))
    setMessageOpen(false)
  }

  function closeMessage() {
    setMessageOpen(false)
    manualAction.current?.focus()
  }
  const hasItems = cartItems.length > 0

  useEffect(() => {
    if (!hasItems) return
    const controller = new AbortController()
    Promise.all([fetchPerfumes({ signal: controller.signal }), fetchPrices({ signal: controller.signal })])
      .then(([perfumes, prices]) => {
        if (!controller.signal.aborted) setData({ status: 'success', perfumes, prices })
      })
      .catch(() => {
        if (!controller.signal.aborted) setData({ status: 'error', perfumes: [], prices: [] })
      })
    return () => controller.abort()
  }, [hasItems, request])

  useEffect(() => { window.scrollTo(0, 0) }, [])

  const lines = data.status === 'success' ? resolveCartLines(cartItems, data.perfumes, data.prices, promo.pricingMode) : []
  const totals = calculateCartTotals(lines)
  const canContinue = data.status === 'success' && Boolean(totals)
  const isOzon = orderingMethod === 'ozon'
  const method = orderingMethods[orderingMethod]
  const message = isOzon ? null : buildManualOrderMessage({ priceStatus: data.status, lines, totals, promo })

  function retry() {
    setData({ status: 'loading', perfumes: [], prices: [] })
    setRequest((current) => current + 1)
  }

  return (
    <main className="cart-page section-shell" lang="ru">
      <nav className="cart-breadcrumb" aria-label="Хлебные крошки">
        <Link to="/">Главная</Link><span aria-hidden="true">/</span><span aria-current="page">Корзина</span>
      </nav>
      <div className="cart-heading">
        <h1>Корзина</h1>
        <p role="status">Товары: {cartCount} шт.</p>
      </div>
      {storageError && <p className="cart-error" role="alert">Не удалось сохранить корзину в браузере. После обновления страницы изменения могут быть потеряны.</p>}
      {!hasItems ? <section className="store-panel cart-empty">
        <Icon name="bag" />
        <h2>Ваша корзина пуста</h2>
        <p>Найдите любимые ароматы в нашем каталоге.</p>
        <Link className="store-button cart-primary" to="/catalog">Перейти в каталог</Link>
      </section> : <>
        <p className="cart-intro">В корзине — флаконы La De Parfum. Ароматы вдохновлены указанными референсами и не являются оригинальной продукцией этих брендов.</p>
        <div className="cart-layout">
          <div className="cart-left">
            <section className="cart-items" aria-labelledby="cart-items-title" aria-busy={data.status === 'loading'}>
              <h2 id="cart-items-title">Ваши товары</h2>
              {data.status === 'loading' && <div className="store-panel"><p className="store-status store-status--loading" role="status">Загружаем товары и актуальные цены…</p></div>}
              {data.status === 'error' && <div className="cart-error" role="alert"><p>Не удалось загрузить товары и цены. Сумма заказа недоступна.</p><button className="store-button store-button--secondary" type="button" onClick={retry}>Повторить</button></div>}
              {data.status === 'success' && lines.map((item) => <CartItem key={item.variantId} item={item} />)}
              {data.status === 'error' && cartItems.map((item) => <CartItem key={item.variantId} item={{ ...item, error: 'Данные товара временно недоступны.' }} />)}
            </section>
            <fieldset className="cart-checkout-methods">
              <legend>Способ оформления заказа</legend>
              {Object.entries(orderingMethods).map(([value, option]) => (
                <label className="cart-checkout-method" key={value}>
                  <Icon name={option.icon} />
                  <span><strong>{option.title}</strong><span className="cart-method-details">{option.description}</span></span>
                  <input type="radio" name="checkout-method" value={value} checked={orderingMethod === value} onChange={() => {
                    setOrderingMethod(value)
                    setMessageOpen(false)
                  }} />
                </label>
              ))}
            </fieldset>
          </div>
          <section className="store-panel cart-summary cart-order-summary" aria-labelledby="cart-summary-title">
            <h2 id="cart-summary-title">Ваш заказ</h2>
            <dl aria-live="polite">
              <div><dt>Товары ({cartCount} шт.)</dt><dd>{totals ? formatRubles(totals.subtotal) : 'Недоступно'}</dd></div>
              <div><dt>Скидка</dt><dd>{totals ? formatRubles(totals.discount === 0 ? 0 : -totals.discount) : 'Недоступно'}</dd></div>
            </dl>
            <CartPromo onPricingModeChange={handlePromoChange} onPricingTransition={markPromoTransition} inline />
            <dl className="cart-merchandise-total" aria-live="polite">
              <div><dt>Итого</dt><dd>{totals ? formatRubles(totals.total) : 'Недоступно'}</dd></div>
            </dl>
            {data.status === 'success' && !totals && <p className="cart-error" role="alert">Не удалось рассчитать сумму. Проверьте недоступные товары или цены.</p>}
            {isOzon ? <>
              <p className="cart-summary-note">
                {deliveryConfigured
                  ? 'Доступность и стоимость доставки уточняются при оформлении заказа.'
                  : 'Проверка доступности и стоимости доставки пока недоступна.'}
              </p>
              {canContinue ? <Link className="store-button cart-primary cart-checkout" to="/checkout">{method.action}</Link>
                : <button className="store-button cart-primary cart-checkout" type="button" disabled>{method.action}</button>}
              <p className="cart-summary-note cart-payment-note">
                <Icon name="shield" />
                {WEBSITE_OZON_PAY_ENABLED
                  ? (deliveryConfigured ? 'Оплата через Ozon Pay после проверки доставки.' : 'Оплата через Ozon Pay требует проверки доставки.')
                  : 'Онлайн-оплата отключена.'}
              </p>
            </> : <>
              <p className="cart-summary-note">Условия оплаты и доставки уточнит администратор.</p>
              {orderingMethod === 'phone' && message ? (
                <a className="store-button cart-primary cart-checkout" href={method.href}
                  onClick={(event) => { if (promoTransition.current) event.preventDefault() }}>{method.action}</a>
              ) : (
                <button className="store-button cart-primary cart-checkout" type="button" ref={manualAction} disabled={!message}
                  aria-expanded={orderingMethod !== 'phone' ? Boolean(message && messageOpen) : undefined}
                  onClick={() => { if (!promoTransition.current) setMessageOpen(true) }}>{method.action}</button>
              )}
              {!message && ['loading', 'error'].includes(promo.validationStatus) && (
                <p className="cart-summary-note">Дождитесь проверки промокода или удалите его.</p>
              )}
              {orderingMethod !== 'phone' && messageOpen && message && (
                <ManualOrderPanel message={message} method={method} onClose={closeMessage}
                  isPromoTransitioning={() => promoTransition.current} />
              )}
            </>}
          </section>
        </div>
      </>}
    </main>
  )
}

export default Cart
