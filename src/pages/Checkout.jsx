import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/cartContext.js'
import Icon from '../components/Icon.jsx'
import CartItemImage from '../components/CartItemImage.jsx'
import CartPromo from '../components/CartPromo.jsx'
import { businessContacts } from '../config/businessInformation.js'
import { fetchPerfumes, fetchPrices } from '../services/perfumeApi.js'
import { calculateCartTotals, formatRubles, resolveCartLines } from '../services/cartPricing.js'
import { deliveryConfigured, deliveryRequest, normalizeRussianPhone } from '../services/deliveryApi.js'
import { useCustomerSession } from '../context/customerSessionContext.js'
import { createWebsitePayment, WEBSITE_OZON_PAY_ENABLED } from '../services/websitePaymentsApi.js'
import { clearPaidPaymentReceipt, savePaymentReturnContext } from '../services/paymentReturnContext.js'
import { validateOzonPaymentUrl } from '../services/ozonPaymentUrl.js'
import { getPendingCheckoutAttempt, createOrReuseCheckoutAttempt, clearCheckoutAttempt, checkoutAttemptIdentityError } from '../services/checkoutAttempt.js'
import './Cart.css'
import './Checkout.css'

const idle = { status: 'idle' }
const requiresManualOrder = (code) => code === 'WEBSITE_PARCEL_MANUAL_ORDER_REQUIRED'
const dynamicCheckout = import.meta.env.VITE_WEBSITE_DYNAMIC_CHECKOUT_ENABLED === 'true'
const validCoordinates = (value) => typeof value?.latitude === 'number' && Number.isFinite(value.latitude) && Math.abs(value.latitude) <= 90 && typeof value.longitude === 'number' && Number.isFinite(value.longitude) && Math.abs(value.longitude) <= 180
const validPaymentTotal = (total) => Number.isFinite(total) && total >= 0.005 && Number.isSafeInteger(Math.round(total * 100))

async function verifyPickup({ latitude, longitude }, signal) {
  const result = await deliveryRequest('verify-pvz', { latitude, longitude }, signal)
  if (result.found === false) return { status: 'empty' }
  const point = result.point
  if (result.found !== true || !point || !['string', 'number'].includes(typeof point.deliveryPointId) || !String(point.deliveryPointId).trim() || typeof point.name !== 'string' || typeof point.address !== 'string') throw new Error('Не удалось получить данные пункта выдачи. Выберите другой адрес или повторите попытку.')
  return { status: 'success', point }
}

async function estimateDelivery({ phone, deliveryPointId, declaredValue, items, promoCode }, signal) {
  const body = dynamicCheckout ? { phone, deliveryPointId, items, promoCode } : { phone, deliveryPointId, declaredValue }
  const result = await deliveryRequest('checkout', body, signal)
  if (result.available !== true || (dynamicCheckout && result.delivery?.parcelCalculationVersion !== 3)) throw new Error('Доставка недоступна. Попробуйте другой адрес или повторите расчёт.')
  if (typeof result.delivery?.customerDeliveryPrice !== 'number' || !Number.isFinite(result.delivery.customerDeliveryPrice) || result.delivery.customerDeliveryPrice < 0) throw new Error('Стоимость доставки недоступна. Повторите расчёт.')
  return { status: 'success', delivery: result.delivery }
}

function useDeliveryPhase(key, request, delay, operations, generation) {
  const input = useMemo(() => key && JSON.parse(key), [key])
  const [result, setResult] = useState(idle)
  const [attempt, setAttempt] = useState(0)
  const active = useRef(null)

  useEffect(() => {
    if (!input) return
    const controller = new AbortController()
    const version = generation.current
    const entry = { retryRequested: false }
    const controllers = operations.current
    active.current = entry
    controllers.add(controller)
    const isCurrent = () => active.current === entry && !controller.signal.aborted && generation.current === version
    const timer = setTimeout(async () => {
      if (!isCurrent()) return
      try {
        const response = await request(input, controller.signal)
        if (isCurrent()) setResult({ ...response, input, attempt, version })
      } catch (error) {
        if (isCurrent()) setResult({ status: 'error', message: error.message, code: error.code, input, attempt, version })
      } finally {
        controllers.delete(controller)
      }
    }, delay)
    return () => {
      clearTimeout(timer)
      controller.abort()
      controllers.delete(controller)
      active.current = null
    }
  }, [input, request, delay, attempt, operations, generation])

  const state = !input ? idle : result.input === input && result.attempt === attempt ? result : { status: 'loading' }
  function retry() {
    if (state.status !== 'error' || !active.current || active.current.retryRequested) return
    active.current.retryRequested = true
    setAttempt((current) => current + 1)
  }
  return [state, retry]
}

function recoverAttempt() {
  try { return { status: 'ready', attempt: getPendingCheckoutAttempt() } } catch {
    return { status: 'error' }
  }
}

function orderErrorMessage(error) {
  if (requiresManualOrder(error.code)) return 'Для корзины свыше 1350 мл оформите заказ по телефону.'
  if (error.code === 'unknown_checkout_identity') return 'Не удалось определить, кто оформлял заказ. Обратитесь в поддержку, чтобы проверить, был ли заказ создан.'
  if (error.code === 'changed_checkout_identity') return 'Для повтора войдите в исходный аккаунт или выйдите из аккаунта, если оформляли заказ как гость.'
  if (error.code === 'changed_checkout_data') return 'Данные изменились. Незавершённый запрос сохранён. Можно повторить только исходный запрос.'
  if (error.status === 401) return 'Сессия истекла. Войдите снова и повторите исходный запрос.'
  if (error.status === 400) return error.message
  if (error.status === 409) return error.code === 'ORDER_IN_PROGRESS' || error.code === 'IDEMPOTENCY_IN_PROGRESS'
    ? 'Заказ ещё обрабатывается. Повторите исходный запрос позже.'
    : 'Конфликт запроса. Исходные данные сохранены. Не создавайте новый заказ до проверки результата.'
  if (error.outcomeUnknown || error.status === 503) return 'Результат создания заказа неизвестен: заказ мог быть создан. Повторите только исходный запрос, чтобы проверить результат.'
  return 'Не удалось отправить заказ. Исходный запрос не заменён. Проверьте доступность локального хранилища и сервиса заказов.'
}

function Checkout() {
  const { checkoutSessionReady, checkoutCustomerId, submitCheckout, customer } = useCustomerSession()
  const { cartItems, cartCount, storageError, clearCart } = useCart()
  const [data, setData] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [promo, setPromo] = useState({ pricingMode: 'website', activeCode: null, validationStatus: 'idle', revision: 0 })
  const pricingMode = promo.pricingMode
  const contactCustomerId = customer?.id ?? null
  const [contact, setContact] = useState({ customerId: contactCustomerId })
  const contactMatches = contact.customerId === contactCustomerId
  const name = (contactMatches ? contact.name : undefined) ?? (contactCustomerId ? customer.name ?? '' : '')
  const phone = (contactMatches ? contact.phone : undefined) ?? (contactCustomerId ? customer.phone : '')
  const [comment, setComment] = useState('')
  const [contactTouched, setContactTouched] = useState({})
  const [client, setClient] = useState(idle)
  const [clientAttempt, setClientAttempt] = useState(0)
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [selected, setSelected] = useState(null)
  const [suggestions, setSuggestions] = useState(idle)
  if (!contactMatches) {
    setContact({ customerId: contactCustomerId })
    setContactTouched({})
    setClient(idle)
    setSuggestions(idle)
  }
  const [addressAttempt, setAddressAttempt] = useState(0)
  const [deliveryRevision, setDeliveryRevision] = useState(0)
  const [pending, setPending] = useState(recoverAttempt)
  const recoveryIdentityError = pending.attempt && (checkoutSessionReady || pending.attempt.customerId === undefined)
    ? checkoutAttemptIdentityError(pending.attempt, checkoutCustomerId) : null
  const [orderState, setOrderState] = useState(idle)
  const [paymentState, setPaymentState] = useState(idle)
  const paymentLock = useRef(false)
  const submissionLock = useRef(false)
  const orderController = useRef(null)
  const checkoutLifetime = useRef(null)
  const promoTransition = useRef(false)
  const generation = useRef(0)
  const operations = useRef(new Set())
  const contactName = name.trim()
  const phoneValue = normalizeRussianPhone(phone)
  const hasItems = cartItems.length > 0
  const lines = data.status === 'success' ? resolveCartLines(cartItems, data.perfumes, data.prices, pricingMode) : []
  const totals = calculateCartTotals(lines)
  const eligible = client.status === 'success' && client.phone === phoneValue && client.name === contactName
  const submitting = orderState.status === 'loading'
  const promoReady = (promo.validationStatus === 'success' && Boolean(promo.activeCode) && pricingMode === 'discount')
    || (['idle', 'invalid'].includes(promo.validationStatus) && !promo.activeCode && pricingMode === 'website')
  const cityValue = city.trim()
  const pickupKey = hasItems && eligible && cityValue && validCoordinates(selected)
    ? JSON.stringify({ latitude: selected.latitude, longitude: selected.longitude, revision: deliveryRevision })
    : null
  const [pickup, retryPickup] = useDeliveryPhase(pickupKey, verifyPickup, 300, operations, generation)
  const deliveryPointId = pickup.point?.deliveryPointId
  const declaredValue = totals?.total
  const estimateKey = pickupKey && deliveryPointId != null && declaredValue !== undefined && promoReady
    ? JSON.stringify({
        phone: phoneValue, deliveryPointId, declaredValue, pickupKey,
        ...(dynamicCheckout && { items: cartItems.map(({ variantId, quantity }) => ({ variantId, quantity })), promoCode: promo.activeCode }),
        pricing: [cartItems, pricingMode, promo.activeCode, promo.validationStatus, promo.revision],
      })
    : null
  const [estimate, retryEstimate] = useDeliveryPhase(estimateKey, estimateDelivery, 0, operations, generation)
  const delivery = estimate.status === 'success' ? estimate.delivery : null
  const preliminaryTotal = totals && delivery ? totals.total + delivery.customerDeliveryPrice : null
  const payableTotal = validPaymentTotal(preliminaryTotal)
  const checkoutReady = Boolean(checkoutSessionReady && hasItems && data.status === 'success' && totals && lines.length === cartItems.length
    && cartItems.every((item) => Number.isSafeInteger(item.variantId) && item.variantId > 0 && Number.isSafeInteger(item.quantity) && item.quantity > 0)
    && eligible && cityValue && address.trim() && selected && pickup.status === 'success' && delivery
    && promoReady && suggestions.status !== 'loading' && pending.status === 'ready' && !submitting)

  const handlePromoChange = useCallback((mode, details) => {
    promoTransition.current = false
    setPromo((current) => {
      if (current.pricingMode === mode && current.activeCode === details.activeCode && current.validationStatus === details.validationStatus) return current
      // A revision also rejects an in-flight estimate if the promo changes and
      // later returns to its previous value, even when prices are identical.
      return { ...details, revision: current.revision + 1 }
    })
  }, [])

  function markPromoTransition(event) {
    const button = event.target.closest('button')
    if (event.type === 'click' && button?.type !== 'submit' && !button?.hasAttribute('data-promo-transition')) return
    if ((event.type === 'submit' || button?.type === 'submit') && !event.currentTarget.querySelector('input')?.value.trim()) return
    if (promoTransition.current) return
    // CartPromo reports status in an effect. Block submission synchronously
    // during that gap, including Enter, retry and removal of a promo.
    promoTransition.current = true
    setPromo((current) => ({ pricingMode: 'website', activeCode: null, validationStatus: 'loading', revision: current.revision + 1 }))
  }

  useLayoutEffect(() => {
    const lifetime = new AbortController()
    checkoutLifetime.current = lifetime
    const active = operations.current
    return () => {
      lifetime.abort()
      active.forEach((controller) => controller.abort())
      orderController.current?.abort()
    }
  }, [])

  useEffect(() => { window.scrollTo(0, 0) }, [])

  useEffect(() => {
    if (!hasItems) return
    const controller = new AbortController()
    const timeout = AbortSignal.timeout(12000)
    Promise.all([fetchPerfumes({ signal: AbortSignal.any([controller.signal, timeout]) }), fetchPrices({ signal: AbortSignal.any([controller.signal, timeout]) })])
      .then(([perfumes, prices]) => { if (!controller.signal.aborted) setData({ status: 'success', perfumes, prices }) })
      .catch(() => { if (!controller.signal.aborted) setData({ status: 'error' }) })
    return () => controller.abort()
  }, [hasItems, attempt])

  useEffect(() => {
    if (!hasItems || !contactName || !phoneValue || !deliveryConfigured) return
    const version = generation.current
    const active = operations.current
    const controller = new AbortController()
    active.add(controller)
    const isCurrent = () => !controller.signal.aborted && version === generation.current
    const timer = setTimeout(async () => {
      if (!isCurrent()) return
      setClient({ status: 'loading' })
      try {
        const result = await deliveryRequest('check-client', { phone: phoneValue }, controller.signal)
        if (isCurrent()) {
          setClient(result.canBeDelivered === true
            ? { status: 'success', phone: phoneValue, name: contactName }
            : { status: 'ineligible' })
        }
      } catch (error) {
        if (isCurrent()) setClient({ status: 'error', message: error.message })
      } finally {
        active.delete(controller)
      }
    }, 400)
    return () => {
      clearTimeout(timer)
      controller.abort()
      active.delete(controller)
    }
  }, [hasItems, contactCustomerId, contactName, phoneValue, clientAttempt])

  useEffect(() => {
    if (!eligible || selected || address.trim().length < 2 || !deliveryConfigured) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setSuggestions({ status: 'loading' })
      deliveryRequest(`address-suggestions?query=${encodeURIComponent(address.trim())}`, null, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return
          if (!Array.isArray(result.suggestions)) throw new Error('Некорректный ответ сервиса адресов.')
          setSuggestions({ status: 'success', items: result.suggestions.filter((item) => typeof item?.address === 'string' && validCoordinates(item)) })
        })
        .catch((error) => { if (!controller.signal.aborted) setSuggestions({ status: 'error', message: error.message }) })
    }, 300)
    return () => { clearTimeout(timer); controller.abort() }
  }, [address, selected, eligible, addressAttempt])

  function invalidate() {
    generation.current += 1
    operations.current.forEach((controller) => controller.abort())
    setDeliveryRevision((current) => current + 1)
  }

  function resetCustomerVerification() {
    invalidate()
    setClient(idle)
    setSuggestions(idle)
    setClientAttempt((value) => value + 1)
  }

  function normalizePhoneOnBlur() {
    setContactTouched((current) => ({ ...current, phone: true }))
    if (phoneValue && phoneValue !== phone) setContact((current) => ({ ...current, phone: phoneValue }))
  }

  async function submitOrder(recoverOriginal = false) {
    // React state updates alone do not prevent two clicks in the same tick.
    if (!checkoutSessionReady || submissionLock.current || orderState.status === 'success') return
    if (!recoverOriginal && (!checkoutReady || promoTransition.current || estimate.version !== generation.current
      || (WEBSITE_OZON_PAY_ENABLED && !payableTotal))) return
    if (pending.status !== 'ready') return
    const lifetime = checkoutLifetime.current
    if (!lifetime || lifetime.signal.aborted) return
    const approvedAmount = !recoverOriginal && WEBSITE_OZON_PAY_ENABLED ? formatRubles(preliminaryTotal) : null
    submissionLock.current = true
    let confirmation
    let amountChanged
    try {
      let saved
      if (recoverOriginal) {
        // Recovery deliberately ignores the current form/cart. Never create a
        // replacement key if the saved attempt disappeared or changed.
        saved = getPendingCheckoutAttempt()
        if (!saved || saved.idempotencyKey !== pending.attempt?.idempotencyKey) throw new Error('Attempt changed')
      } else {
        const payload = {
          customer: { name: name.trim(), phone: phoneValue, city: city.trim(), address: address.trim(), comment: comment.trim() || null },
          delivery: {
            provider: 'ozon', deliveryPointId: String(pickup.point.deliveryPointId),
            ...(dynamicCheckout && { quoteMode: 'snapshot' }),
          },
          items: cartItems.map(({ variantId, quantity }) => ({ variantId, quantity })),
          promoCode: promo.validationStatus === 'success' ? promo.activeCode : null,
        }
        saved = createOrReuseCheckoutAttempt(payload, checkoutCustomerId).attempt
      }
      setPending({ status: 'ready', attempt: saved })
      setOrderState({ status: 'loading' })
      const controller = new AbortController()
      orderController.current = controller
      // The helper has persisted the exact payload and UUID before this call.
      confirmation = await submitCheckout(saved, controller.signal)
      if (controller.signal.aborted || lifetime.signal.aborted) return
      amountChanged = approvedAmount !== null && formatRubles(confirmation.order.total) !== approvedAmount
      let cleanupWarning = false
      try {
        if (!clearCheckoutAttempt(saved.idempotencyKey)) cleanupWarning = true
      } catch { cleanupWarning = true }
      clearCart()
      setPending({ status: 'ready', attempt: null })
      setOrderState({ status: 'success', ...confirmation, cleanupWarning, amountChanged })
      // Keep the synchronous lock after success, including cart clearing.
    } catch (error) {
      if (lifetime.signal.aborted) return
      setPending(recoverAttempt())
      setOrderState({ status: 'error', message: orderErrorMessage(error), code: error.code, retryAfter: error.retryAfter })
      submissionLock.current = false
      return
    } finally { orderController.current = null }
    if (approvedAmount !== null && !amountChanged) await initializePayment(confirmation)
  }

  const canPay = WEBSITE_OZON_PAY_ENABLED && orderState.status === 'success'
    && Boolean(orderState.paymentAccessToken) && validPaymentTotal(orderState.order.total)

  async function initializePayment({ order, paymentAccessToken }) {
    const lifetime = checkoutLifetime.current
    if (!WEBSITE_OZON_PAY_ENABLED || !paymentAccessToken || !validPaymentTotal(order.total)
      || !lifetime || lifetime.signal.aborted || paymentLock.current) return
    paymentLock.current = true
    clearPaidPaymentReceipt()
    setPaymentState({ status: 'loading' })
    const context = {
      orderId: order.id,
      paymentAccessToken,
    }
    let payment
    try {
      payment = await createWebsitePayment(context)
    } catch (error) {
      if (lifetime.signal.aborted) return
      const initialized = error.kind === 'invalid_response' && error.status === 200
      if (!initialized) paymentLock.current = false
      setPaymentState({ status: initialized ? 'blocked' : 'error', message: error.message })
      return
    }

    if (lifetime.signal.aborted) return
    // A payment was initialized. Do not send another initialization request
    // if validation, storage or navigation fails afterward.
    const destination = validateOzonPaymentUrl(payment.payLink)
    if (!destination) {
      setPaymentState({ status: 'blocked', message: 'Не удалось открыть страницу оплаты: получена недействительная ссылка.' })
      return
    }
    if (!savePaymentReturnContext(context)) {
      setPaymentState({ status: 'blocked', message: 'Не удалось сохранить разрешение на проверку оплаты в этой вкладке.' })
      return
    }
    try {
      window.location.assign(destination)
      setPaymentState({ status: 'success' })
    } catch {
      setPaymentState({ status: 'blocked', canCheck: true, message: 'Не удалось открыть страницу оплаты.' })
    }
  }

  const stateMessage = (state) => state.status === 'error' ? <p className="cart-error" role="alert">{state.message}</p> : state.status === 'loading' ? <p className="store-status store-status--loading checkout-feedback" role="status">Проверяем…</p> : null

  return <main className="checkout-page checkout-redesign section-shell" lang="ru">
    <Link className="checkout-back" to="/cart">Вернуться в корзину</Link>
    <nav className="checkout-breadcrumb" aria-label="Хлебные крошки">
      <Link to="/">Главная</Link><span aria-hidden="true">/</span>
      <Link to="/cart" aria-label="Вернуться в корзину">Корзина</Link><span aria-hidden="true">/</span><span aria-current="page">Оформление заказа</span>
    </nav>
    <h1>Оформление заказа</h1>
    {orderState.status === 'success' ? <section className="store-panel checkout-order-success" role="status">
      <h2>Заказ № {orderState.order.orderNumber} создан</h2>
      <p>Итого: {formatRubles(orderState.order.total)}</p>
      <p>Заказ ещё не оплачен.</p>
      {canPay && <>
        {orderState.amountChanged && paymentState.status === 'idle' && <p className="store-status store-status--warning">Итоговая сумма изменилась. Подтвердите оплату по новой сумме.</p>}
        <button type="button" className="store-button checkout-primary" disabled={['loading', 'success', 'blocked'].includes(paymentState.status)} onClick={() => initializePayment(orderState)}>Оплатить {formatRubles(orderState.order.total)}</button>
        {paymentState.status === 'loading' && <p className="store-status store-status--loading" role="status">Подготавливаем оплату…</p>}
        {paymentState.status === 'success' && <p>Оплата подготовлена.</p>}
        {(paymentState.status === 'success' || paymentState.canCheck)
          && <Link className="store-button checkout-primary" to="/payment-success">Проверить статус оплаты</Link>}
        {['error', 'blocked'].includes(paymentState.status) && <p className="cart-error" role="alert">{paymentState.message}</p>}
      </>}
      {(orderState.cleanupWarning || storageError) && <p className="cart-error">Заказ создан, но не удалось полностью очистить локальные данные. Не оформляйте его повторно.</p>}
      <Link className="store-button checkout-primary" to="/catalog">ПЕРЕЙТИ В КАТАЛОГ</Link>
    </section> : <>
    {pending.status === 'error' && <section className="store-panel" role="alert"><p>Не удалось восстановить незавершённый запрос: хранилище недоступно или данные повреждены. Новый заказ заблокирован, чтобы избежать дубликата.</p><button type="button" className="store-button checkout-primary" onClick={() => setPending(recoverAttempt())}>ПОВТОРИТЬ ПРОВЕРКУ ХРАНИЛИЩА</button></section>}
    {pending.attempt && <section className="store-panel checkout-recovery">
      <h2>НЕЗАВЕРШЁННЫЙ ЗАПРОС</h2>
      <p>Сохранён исходный запрос. Повторная отправка использует те же данные и ключ, даже если форма или корзина изменились.</p>
      <p className="checkout-note">Имя, телефон и адрес хранятся в этом браузере для восстановления запроса. На общем устройстве они доступны другим пользователям и скриптам сайта.</p>
      {recoveryIdentityError && <p className="cart-error" role="alert">{orderErrorMessage({ code: recoveryIdentityError })}</p>}
      <button type="button" className="store-button checkout-primary" disabled={submitting || !checkoutSessionReady || Boolean(recoveryIdentityError)} onClick={() => submitOrder(true)}>ПОВТОРИТЬ ИСХОДНЫЙ ЗАПРОС</button>
    </section>}
    {submitting && <p className="store-status store-status--loading checkout-feedback" role="status">Создаём заказ… Не закрывайте страницу.</p>}
    {orderState.status === 'error' && <div className="cart-error" role="alert"><p>{orderState.message}</p>{requiresManualOrder(orderState.code) && <a className="cart-text-button" href={`tel:${businessContacts.phone.number}`}>Позвонить и заказать</a>}{orderState.retryAfter && <p>Подождите немного перед повторной попыткой.</p>}</div>}
    {!hasItems ? <div className="cart-empty"><h2>Ваша корзина пуста</h2><p>Добавьте ароматы, чтобы перейти к оформлению.</p><Link className="store-button checkout-primary" to="/catalog">ПЕРЕЙТИ В КАТАЛОГ</Link></div> : <>
      {storageError && <p className="cart-error" role="alert">Не удалось сохранить корзину в браузере.</p>}
      <fieldset className="checkout-layout checkout-fields" disabled={submitting}><div className="checkout-details">
        <section className="store-panel"><h2 className="checkout-step"><span aria-hidden="true">1</span> Контактные данные</h2>
          <form onSubmit={(event) => event.preventDefault()} noValidate>
            <label htmlFor="checkout-name">Ваше имя</label><input className="store-field" id="checkout-name" autoComplete="given-name" required maxLength={100} value={name} aria-invalid={Boolean(contactTouched.name && !contactName)} onBlur={() => setContactTouched((current) => ({ ...current, name: true }))} onChange={(event) => {
              const value = event.target.value
              setContact((current) => ({ ...current, name: value }))
              if (value.trim() !== contactName) resetCustomerVerification()
            }} />
            {contactTouched.name && !contactName && <p className="checkout-field-error" role="alert">Введите ваше имя.</p>}
            <label htmlFor="checkout-phone">Телефон</label><input className="store-field" id="checkout-phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+7 (999) 123-45-67" required maxLength={24} value={phone} aria-invalid={Boolean(contactTouched.phone && !phoneValue)} onBlur={normalizePhoneOnBlur} onChange={(event) => {
              const value = event.target.value
              setContact((current) => ({ ...current, phone: value }))
              if (normalizeRussianPhone(value) !== phoneValue) resetCustomerVerification()
            }} />
            {contactTouched.phone && !phoneValue && <p className="checkout-field-error" role="alert">Введите российский номер: +7 или 8 и ещё 10 цифр.</p>}
            <label htmlFor="checkout-comment">Комментарий к заказу (необязательно)</label><textarea className="store-field" id="checkout-comment" maxLength={2000} rows={3} value={comment} onChange={(event) => setComment(event.target.value)} />
          </form>
          {client.status === 'loading' && <p className="store-status store-status--loading checkout-feedback" role="status">Проверяем доступность доставки Ozon…</p>}
          {eligible && <p className="store-status store-status--success checkout-feedback" role="status">Доставка Ozon доступна.</p>}
          {client.status === 'ineligible' && <p className="cart-error" role="alert">Доставка Ozon для этого номера недоступна. Проверьте номер или попробуйте позже.</p>}
          {client.status === 'error' && <>
            {stateMessage(client)}
            <button type="button" className="cart-text-button" onClick={resetCustomerVerification}>Повторить проверку</button>
          </>}
          {!deliveryConfigured && <p className="cart-error" role="alert">Сервис доставки пока не настроен. Проверка адреса и стоимости временно недоступна.</p>}
        </section>
        <section className="store-panel"><h2 className="checkout-step"><span aria-hidden="true">2</span> Пункт выдачи Ozon</h2>
          {!eligible && <p className="checkout-note" id="checkout-eligibility-help">Поиск пункта выдачи доступен после проверки имени и телефона.</p>}
          <fieldset className="checkout-fields" aria-label="Пункт выдачи Ozon" aria-describedby={!eligible ? 'checkout-eligibility-help' : undefined} disabled={!eligible}>
            <label htmlFor="checkout-address">Адрес для поиска пункта выдачи</label>
            <input className="store-field" id="checkout-address" autoComplete="off" value={address} onChange={(event) => { invalidate(); setSelected(null); setSuggestions(idle); setAddress(event.target.value) }} aria-describedby="checkout-address-help" />
            <p id="checkout-address-help" className="checkout-note">Введите не менее двух символов и выберите адрес из списка.</p>
            {stateMessage(suggestions)}
            {suggestions.status === 'error' && <button className="cart-text-button" onClick={() => setAddressAttempt((value) => value + 1)}>Повторить поиск</button>}
            {suggestions.status === 'success' && !selected && (suggestions.items.length ? <ul className="checkout-suggestions" aria-label="Варианты адреса">{suggestions.items.map((item, index) => <li key={`${item.address}-${index}`}><button type="button" onClick={() => { invalidate(); setSelected(item); setAddress(item.address); setCity(typeof item.city === 'string' ? item.city.trim() : ''); setSuggestions(idle) }}>{item.address}</button></li>)}</ul> : <p role="status">Адреса не найдены. Уточните запрос.</p>)}
            <label htmlFor="checkout-city">Город или населённый пункт</label>
            <input className="store-field" id="checkout-city" name="city" autoComplete="address-level2" required maxLength={200} value={city} aria-invalid={Boolean(selected && !cityValue)} aria-describedby={selected && !cityValue ? 'checkout-city-help checkout-city-error' : 'checkout-city-help'} onChange={(event) => {
              const value = event.target.value
              setCity(value)
              if (value.trim() !== cityValue) invalidate()
            }} />
            <p id="checkout-city-help" className="checkout-note">Проверьте город из выбранного адреса. Если он не указан, введите его вручную.</p>
            {selected && !cityValue && <p id="checkout-city-error" className="checkout-field-error" role="alert">Введите город или населённый пункт.</p>}
            {pickup.status === 'loading' && <p className="checkout-note" role="status">Ищем пункт выдачи Ozon…</p>}
            {pickup.status === 'empty' && <p className="checkout-note" role="status">Рядом с выбранным адресом пункт выдачи Ozon не найден. Попробуйте другой адрес.</p>}
            {pickup.status === 'error' && <>
              {stateMessage(pickup)}
              <button type="button" className="cart-text-button" onClick={retryPickup}>Повторить поиск пункта выдачи</button>
            </>}
            {pickup.status === 'success' && <div className="checkout-pickup"><h3>{pickup.point.name}</h3><p>{pickup.point.address}</p>
              {Number.isFinite(pickup.point.distanceMeters) && <p>Расстояние: {Math.round(pickup.point.distanceMeters)} м</p>}
              {Number.isFinite(pickup.point.storagePeriodDays) && <p>Срок хранения: {pickup.point.storagePeriodDays} дн.</p>}
              <p role="status">Пункт выдачи подтверждён.</p>
            </div>}
            {estimate.status === 'loading' && <p className="checkout-note" role="status">Рассчитываем стоимость доставки…</p>}
            {estimate.status === 'error' && <>
              {stateMessage(estimate)}
              {requiresManualOrder(estimate.code)
                ? <a className="cart-text-button" href={`tel:${businessContacts.phone.number}`}>Позвонить и заказать</a>
                : <button type="button" className="cart-text-button" onClick={retryEstimate}>Повторить расчёт доставки</button>}
            </>}
            {delivery && <div className="checkout-delivery" role="status"><p>Доставка доступна</p>{Number.isFinite(delivery.estimatedDeliveryDays) && <p>Ориентировочный срок: {delivery.estimatedDeliveryDays} дн.</p>}<p>Стоимость доставки: {formatRubles(delivery.customerDeliveryPrice)}</p></div>}
          </fieldset>
        </section>
        <section className="store-panel">
          <h2 className="checkout-step"><span aria-hidden="true">3</span> Оплата</h2>
          {WEBSITE_OZON_PAY_ENABLED ? (
            <div className="checkout-payment-method">
              <Icon name="shield" />
              <div><strong>Ozon Pay</strong><p>Онлайн-оплата заказа</p></div>
              <span className="checkout-payment-selected" aria-label="Выбранный способ оплаты"><Icon name="check" /></span>
            </div>
          ) : <p className="checkout-note">Онлайн-оплата отключена. Подтверждение создаёт неоплаченный заказ.</p>}
        </section>
      </div><aside className="checkout-sidebar">
        <section className="store-panel cart-summary checkout-summary">
          <h2>Ваш заказ</h2>
          <p className="checkout-note">Товары ({cartCount} шт.)</p>
          {lines.length > 0 && <ul className="checkout-products">
            {lines.map((line) => <li key={line.variantId}>
              <CartItemImage volume={line.variant?.volume_ml} />
              <div>
                <p>{line.product?.name ?? 'Товар недоступен'}</p>
                <p className="checkout-product-meta">{line.variant && `${line.variant.volume_ml} мл · `}{line.quantity} шт.</p>
                {line.error && <p className="checkout-field-error">{line.error}</p>}
              </div>
              {!line.error && <strong>{formatRubles(line.lineTotal)}</strong>}
            </li>)}
          </ul>}
          {data.status === 'loading' && <p role="status">Загружаем актуальные цены…</p>}
          {(data.status === 'error' || (data.status === 'success' && !totals)) && <div className="cart-error" role="alert"><p>Не удалось рассчитать стоимость товаров. Проверьте корзину или повторите загрузку.</p><button type="button" className="cart-text-button" onClick={() => { setData({ status: 'loading' }); setAttempt((value) => value + 1) }}>Повторить</button></div>}
          <dl aria-live="polite">
            <div><dt>Товары</dt><dd>{totals ? formatRubles(totals.subtotal) : 'Недоступно'}</dd></div>
            <div><dt>Скидка</dt><dd>{totals ? formatRubles(totals.discount === 0 ? 0 : -totals.discount) : 'Недоступно'}</dd></div>
            <div><dt>Доставка</dt><dd>{delivery ? formatRubles(delivery.customerDeliveryPrice) : 'Не рассчитана'}</dd></div>
          </dl>
          <div onClickCapture={markPromoTransition} onSubmitCapture={markPromoTransition}>
            <CartPromo onPricingModeChange={handlePromoChange} checkout />
          </div>
          <dl className="checkout-total" aria-live="polite">
            <div><dt>{WEBSITE_OZON_PAY_ENABLED ? 'К оплате' : 'Итого'}</dt><dd>{checkoutReady && (!WEBSITE_OZON_PAY_ENABLED || payableTotal) ? formatRubles(preliminaryTotal) : 'Не рассчитано'}</dd></div>
          </dl>
          <button className="store-button checkout-primary" type="button" disabled={!checkoutReady || (WEBSITE_OZON_PAY_ENABLED && !payableTotal)} onClick={() => submitOrder()}>
            {WEBSITE_OZON_PAY_ENABLED ? (checkoutReady && payableTotal ? `Оплатить ${formatRubles(preliminaryTotal)}` : 'Оплатить') : 'ПОДТВЕРДИТЬ ЗАКАЗ'}
          </button>
          <p className="checkout-note">Окончательная сумма подтверждается при оформлении заказа.</p>
          <p className="checkout-note">{WEBSITE_OZON_PAY_ENABLED ? 'После подтверждения суммы откроется страница оплаты Ozon.' : 'Заказ оформляется без онлайн-оплаты.'}</p>
        </section>
      </aside></fieldset>
    </>}
    </>}
  </main>
}
export default Checkout
