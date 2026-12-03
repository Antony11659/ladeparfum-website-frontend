import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { env } from 'node:process'
import { test } from 'node:test'
import { bottleImages } from '../src/config/bottleImages.js'
import { validateOzonPaymentUrl } from '../src/services/ozonPaymentUrl.js'
import { formatRubles } from '../src/services/cartPricing.js'

// Load the actual frontend adapter with only Vite's configuration replaced.
const source = await readFile(new URL('../src/services/websiteOrdersApi.js', import.meta.url), 'utf8')
const base = 'https://orders.fixture.test/website'
const code = source.replace('import.meta.env.VITE_ORDERS_API_BASE_URL', JSON.stringify(base))
const { createWebsiteOrder } = await import(`data:text/javascript,${encodeURIComponent(code)}`)

test('checkout keeps the order and token together for initial 201, replay and tokenless 201', async (t) => {
  const order = {
    id: 12, orderNumber: 'WEB-FIXTURE', pricingMode: 'website',
    subtotal: 1900, deliveryPrice: 70, total: 1970, status: 'new',
  }
  const input = {
    payload: {
      customer: { name: 'Fixture', phone: '+79991234567', city: 'City', address: 'Address' },
      delivery: { provider: 'ozon', deliveryPointId: '123' },
      items: [{ variantId: 1, quantity: 2 }],
    },
    idempotencyKey: '12345678-1234-4123-8123-123456789abc',
  }
  // These are distinct opaque placeholders. The adapter does not verify tokens.
  const replies = [
    { success: true, order, paymentAccessToken: 'fixture-first-token' },
    { success: true, order, paymentAccessToken: 'fixture-replayed-token' },
    { success: true, order },
  ]
  const fetch = t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, `${base}/orders`)
    assert.equal(request.method, 'POST')
    assert.deepEqual(request.headers, {
      'Content-Type': 'application/json',
      'Idempotency-Key': input.idempotencyKey,
    })
    assert.equal(request.body, JSON.stringify(input.payload))
    assert.ok(replies.length, 'Unexpected extra request')
    return Response.json(replies.shift(), { status: 201 })
  })

  for (const paymentAccessToken of ['fixture-first-token', 'fixture-replayed-token', null]) {
    assert.deepEqual(await createWebsiteOrder(input), { order, paymentAccessToken })
  }
  assert.equal(fetch.mock.callCount(), 3)
  assert.equal(replies.length, 0)
})

const token = 'fixture-payment-token'
const payment = {
  orderId: 12, orderNumber: 'WEB-FIXTURE', amount: 1970, ozonPayOrderId: 'fixture-ozon-id',
  ozonPayStatus: 'Created', payLink: 'https://checkout.ozon.ru/fixture-only/%2f?session=fictional%2Bvalue&b=2&a=1', isTestMode: true,
}
test('payment URL requires the exact verified HTTPS authority and preserves the original string', () => {
  assert.equal(validateOzonPaymentUrl(payment.payLink), payment.payLink)
  const opaque = 'HTTPS://CHECKOUT.OZON.RU/fixture/%2f?b=%2b&a=%20'
  assert.equal(validateOzonPaymentUrl(opaque), opaque)
  for (const link of [
    null, '', ' ', 'http://checkout.ozon.ru/', 'https://checkout.ozon.ru.example.com/',
    'https://evil-checkout.ozon.ru/', 'https://sub.checkout.ozon.ru/', 'https://payapi.ozon.ru/',
    'https://checkout.ozon.ru@evil.example/', 'https://a:b@checkout.ozon.ru/',
    'https://@checkout.ozon.ru/', 'https://checkout.ozon.ru:444/', 'https://checkout.ozon.ru:443/',
    'javascript:alert(1)', 'data:text/html,example', '/fixture', '//checkout.ozon.ru/fixture',
    'https:checkout.ozon.ru/fixture', 'https:///checkout.ozon.ru/fixture',
    'https://%63heckout.ozon.ru/', 'https://checkout.ozon.ru./', 'https://checkout.ozon.ru/invalid%xx',
    'https://checkout.ozon.ru/line\nbreak', 'https://checkout.ozon.ru/space here',
    'https://checkout.ozon.ru/\\backslash',
  ]) assert.equal(validateOzonPaymentUrl(link), null)
})

const paymentSource = await readFile(new URL('../src/services/websitePaymentsApi.js', import.meta.url), 'utf8')
function loadPaymentApi(flag) {
  const code = paymentSource.replace('import.meta.env.VITE_ORDERS_API_BASE_URL', JSON.stringify(base))
    .replace('import.meta.env.VITE_WEBSITE_OZON_PAY_ENABLED', String(JSON.stringify(flag)))
  return import(`data:text/javascript,${encodeURIComponent(code)}`)
}

test('disabled flags and invalid inputs produce zero payment requests', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { assert.fail('Unexpected request') })
  for (const flag of [undefined, 'false', 'TRUE', true]) {
    const api = await loadPaymentApi(flag)
    assert.equal(api.WEBSITE_OZON_PAY_ENABLED, false)
    await assert.rejects(api.createWebsitePayment({ orderId: 12, paymentAccessToken: token }), { kind: 'configuration' })
  }
  const api = await loadPaymentApi('true')
  for (const input of [{ orderId: 0, paymentAccessToken: token }, { orderId: 12, paymentAccessToken: ' ' }]) {
    await assert.rejects(api.createWebsitePayment(input), { kind: 'validation' })
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('payment uses only the order-specific POST and token header, with no retries or leaked errors', async (t) => {
  const { createWebsitePayment } = await loadPaymentApi('true')
  const input = { orderId: 12, paymentAccessToken: token }
  let reply = () => Response.json({ success: true, payment })
  const fetch = t.mock.method(globalThis, 'fetch', async (...args) => reply(...args))
  const errorLog = t.mock.method(console, 'error')
  const warnLog = t.mock.method(console, 'warn')
  const infoLog = t.mock.method(console, 'log')
  assert.deepEqual(await createWebsitePayment(input), payment)
  for (const status of [401, 403, 409, 503]) {
    reply = () => Response.json({ message: token }, { status })
    await assert.rejects(createWebsitePayment(input), { kind: 'http', status })
  }
  reply = () => { throw new Error(token) }
  await assert.rejects(createWebsitePayment(input), (error) => {
    assert.equal(error.kind, 'network')
    assert.match(error.message, /результат подготовки оплаты неизвестен/i)
    assert.equal(error.cause, undefined)
    return true
  })
  reply = () => Response.json({ success: true, payment: { ...payment, orderId: 13 } })
  await assert.rejects(createWebsitePayment(input), { kind: 'invalid_response' })
  assert.equal(fetch.mock.callCount(), 7)
  for (const { arguments: [url, request] } of fetch.mock.calls) {
    assert.equal(url, `${base}/orders/12/payment`)
    assert.equal(request.method, 'POST')
    assert.equal(request.redirect, 'error')
    assert.deepEqual(request.headers, { 'X-Website-Payment-Token': token })
    assert.equal(request.body, undefined)
  }
  assert.equal(errorLog.mock.callCount() + warnLog.mock.callCount() + infoLog.mock.callCount(), 0)
})

test('payment timeout leaves the outcome unknown and sends once', async (t) => {
  const { createWebsitePayment } = await loadPaymentApi('true')
  const controller = new AbortController()
  t.mock.method(AbortSignal, 'timeout', (ms) => {
    assert.equal(ms, 30000)
    return controller.signal
  })
  const fetch = t.mock.method(globalThis, 'fetch', async (_url, { signal }) => {
    controller.abort(new DOMException('Fixture timeout', 'TimeoutError'))
    signal.throwIfAborted()
  })
  await assert.rejects(createWebsitePayment({ orderId: 12, paymentAccessToken: token }), {
    message: 'Результат подготовки оплаты неизвестен.',
  })
  assert.equal(fetch.mock.callCount(), 1)
})

test('status adapter sends only GET and rejects mismatched IDs, unknown statuses and private errors', async (t) => {
  const api = await loadPaymentApi('true')
  const disabled = await loadPaymentApi(undefined)
  const replies = [
    { success: true, orderId: 12, paymentStatus: 'paid' },
    { success: true, orderId: 13, paymentStatus: 'paid' },
    { success: true, orderId: 12, paymentStatus: 'unknown' },
  ].map((value) => Response.json(value))
  for (const status of [401, 403, 409, 503]) {
    replies.push(Response.json({ message: token, payLink: payment.payLink }, { status }))
  }
  const fetch = t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, `${base}/orders/12/payment-status`)
    assert.equal(request.method, 'GET')
    assert.deepEqual(request.headers, { 'X-Website-Payment-Token': token })
    assert.equal(request.body, undefined)
    assert.ok(request.signal instanceof AbortSignal)
    if (!replies.length) throw new Error(token)
    return replies.shift()
  })
  const input = { orderId: 12, paymentAccessToken: token }
  await assert.rejects(disabled.getWebsitePaymentStatus(input))
  await assert.rejects(api.getWebsitePaymentStatus({ ...input, orderId: 0 }))
  await assert.rejects(api.getWebsitePaymentStatus({ ...input, paymentAccessToken: '' }))
  assert.equal(fetch.mock.callCount(), 0)
  assert.equal(await api.getWebsitePaymentStatus(input), 'paid')
  for (const status of [200, 200, 401, 403, 409, 503, null]) {
    await assert.rejects(api.getWebsitePaymentStatus(input), { message: 'Не удалось проверить оплату', status })
  }
  assert.equal(fetch.mock.callCount(), 8)
})

const returnKey = 'ladeparfum_payment_return_v1'
const receiptKey = 'ladeparfum_paid_receipt_v1'

test('return context stores only the capability, uses a one-hour age limit and replaces matching context with a scoped receipt', async (t) => {
  const { savePaymentReturnContext, readPaymentReturnContext, recordPaidPaymentReturn, hasPaidPaymentReceipt, clearPaidPaymentReceipt } =
    await import('../src/services/paymentReturnContext.js')
  const entries = new Map()
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key) => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
      removeItem: (key) => entries.delete(key),
    },
  })
  Object.defineProperty(globalThis, 'history', {
    configurable: true,
    value: { state: { idx: 1 }, replaceState(state) { this.state = state } },
  })
  t.after(() => {
    delete globalThis.sessionStorage
    delete globalThis.history
  })
  const now = Date.now()
  const clock = t.mock.method(Date, 'now', () => now)
  assert.equal(savePaymentReturnContext({ orderId: 12, paymentAccessToken: token, ...{ payLink: payment.payLink } }), true)
  const saved = readPaymentReturnContext()
  assert.deepEqual(saved, { orderId: 12, paymentAccessToken: token, createdAt: now })
  recordPaidPaymentReturn({ ...saved, paymentAccessToken: 'different' })
  assert.deepEqual(readPaymentReturnContext(), saved)
  assert.equal(entries.has(receiptKey), false)
  recordPaidPaymentReturn(saved)
  assert.equal(entries.has(returnKey), false)
  assert.equal(hasPaidPaymentReceipt(), true)
  const paidEntry = history.state
  assert.equal(paidEntry.idx, 1)
  assert.deepEqual(JSON.parse(entries.get(receiptKey)), { receiptId: paidEntry.paymentReceiptId, confirmedAt: now })
  history.state = { idx: 2 }
  assert.equal(hasPaidPaymentReceipt(), false)
  history.state = paidEntry
  clock.mock.mockImplementation(() => now + 15 * 60 * 1000)
  assert.equal(hasPaidPaymentReceipt(), false)
  clock.mock.mockImplementation(() => now)
  clearPaidPaymentReceipt()
  assert.equal(hasPaidPaymentReceipt(), false)
  assert.equal(entries.has(receiptKey), false)
  assert.equal(savePaymentReturnContext({ orderId: -1, paymentAccessToken: token }), false)
  assert.equal(savePaymentReturnContext({ orderId: 12, paymentAccessToken: '' }), false)
  for (const invalid of ['{', JSON.stringify({ ...saved, customer: 'private' }), JSON.stringify({ ...saved, createdAt: now + 1 })]) {
    entries.set(returnKey, invalid)
    assert.equal(readPaymentReturnContext(), null)
    assert.equal(entries.has(returnKey), false)
  }
  entries.set(returnKey, JSON.stringify(saved))
  clock.mock.mockImplementation(() => now + 60 * 60 * 1000)
  assert.equal(readPaymentReturnContext(), null)
  assert.equal(entries.has(returnKey), false)
})

let chromium
try { ({ chromium } = createRequire(import.meta.url)('playwright')) } catch { /* Optional browser coverage. */ }
// Supply fixture builds made with the flag set to true and false, respectively.
const enabledDist = env.PAYMENT_TEST_ENABLED_DIST
const disabledDist = env.PAYMENT_TEST_DISABLED_DIST

test('checkout payment UI with all browser requests intercepted', {
  skip: !chromium ? 'Playwright unavailable' : (!enabledDist || !disabledDist) && 'Fixture builds unavailable',
}, async (t) => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  t.after(() => browser.close())
  const checkoutUrl = 'https://checkout.fixture.test/checkout'
  const storageKey = 'ladeparfum_checkout_attempt_v1'
  const order = {
    id: 12, orderNumber: 'WEB-FIXTURE', pricingMode: 'website',
    subtotal: 1900, deliveryPrice: 70, total: 1970, status: 'new',
  }
  const attempt = {
    version: 1, idempotencyKey: '12345678-1234-4123-8123-123456789abc',
    customerId: null,
    createdAt: '2026-11-17T10:00:00.000Z',
    payload: {
      customer: { name: 'Fixture', phone: '+79991234567', city: 'City', address: 'Address' },
      delivery: { provider: 'ozon', deliveryPointId: '123' },
      items: [{ variantId: 1, quantity: 2 }],
    },
  }

  async function scenario(subtest, {
    dist = enabledDist, hasToken = true, outcome = 200, verify = null, statusReplies = [], paymentOverride = {},
    storageFailure = null, fresh = false, total = fresh ? 2050 : order.total, retryPayment = false, orderFailure = false,
    leaveDuring = null, zeroTotal = false, checkLayout = false,
  } = {}) {
    const context = await browser.newContext({ serviceWorkers: 'block' })
    subtest.after(() => context.close())
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const logs = []
    const requests = []
    const unexpected = []
    const orders = []
    const payments = []
    const statusChecks = []
    const fixturePayment = { ...payment, amount: total, ...paymentOverride }
    let releasePayment
    const holdPayment = new Promise((resolvePayment) => { releasePayment = resolvePayment })
    subtest.after(releasePayment)
    let releaseOrder
    const holdOrder = new Promise((resolveOrder) => { releaseOrder = resolveOrder })
    subtest.after(releaseOrder)
    page.on('console', (message) => logs.push(message.text()))
    page.on('pageerror', (error) => logs.push(error.message))
    page.on('request', (request) => requests.push(request.url()))
    await page.addInitScript(({ storageKey, attempt, returnKey, storageFailure, fresh, leaveDuring, base }) => {
      if (fresh) localStorage.setItem('ladeparfum_cart_v1', JSON.stringify(attempt.payload.items))
      else localStorage.setItem(storageKey, JSON.stringify(attempt))
      if (leaveDuring === 'order') {
        const fetchRequest = window.fetch.bind(window)
        window.fetch = (url, init) => {
          if (url !== `${base}/orders`) return fetchRequest(url, init)
          const { signal, ...options } = init
          signal.addEventListener('abort', () => { window.fixtureOrderAborted = true }, { once: true })
          return fetchRequest(url, options)
        }
      }
      window.fixturePaymentNavigations = []
      window.navigation.addEventListener('navigate', (event) => {
        if (new URL(event.destination.url).hostname !== 'checkout.ozon.ru') return
        event.preventDefault()
        window.fixturePaymentNavigations.push({
          url: event.destination.url,
          cancelled: event.defaultPrevented,
          context: JSON.parse(sessionStorage.getItem(returnKey)),
        })
      })
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (this === sessionStorage && key === returnKey && storageFailure) {
          if (storageFailure === 'throw') throw Error('fixture private storage error')
          return
        }
        return setItem.call(this, key, value)
      }
    }, { storageKey, attempt, returnKey, storageFailure, fresh, leaveDuring, base })
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin === 'https://checkout.fixture.test' && (['/checkout', '/payment-success', '/payment-failed'].includes(url.pathname) || url.pathname.startsWith('/assets/') || url.pathname === '/favicon.svg')) {
        const file = request.isNavigationRequest() ? 'index.html' : url.pathname.slice(1)
        return route.fulfill({
          body: await readFile(resolve(dist, file)),
          contentType: file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.svg') ? 'image/svg+xml' : 'text/html',
        })
      }
      if (request.url() === `${base}/orders`) {
        orders.push(request)
        if (orderFailure && orders.length === 1) return route.fulfill({ status: 503, json: { success: false } })
        if (leaveDuring === 'order') await holdOrder
        return route.fulfill({ status: 201, json: { success: true, order: { ...order, total }, ...(hasToken && { paymentAccessToken: token }) } })
      }
      if (request.url() === `${base}/orders/12/payment`) {
        assert.equal(await page.evaluate((key) => sessionStorage.getItem(key), receiptKey), null)
        payments.push(request)
        await holdPayment
        const status = retryPayment && payments.length > 1 ? 200 : outcome
        if (status === 'network') return route.abort('failed')
        return route.fulfill({ status, json: status === 200 ? { success: true, payment: fixturePayment } : { success: false, message: token } })
      }
      if (request.url() === `${base}/orders/12/payment-status`) {
        statusChecks.push(request)
        if (statusReplies.length === 0) {
          unexpected.push('unexpected status check')
          return route.abort()
        }
        const reply = statusReplies.shift()
        if (typeof reply === 'function') return reply(route)
        if (reply === 'network') return route.abort('failed')
        return typeof reply === 'number'
          ? route.fulfill({ status: reply, json: { success: false, message: token } })
          : route.fulfill({ json: { success: true, orderId: 12, paymentStatus: reply } })
      }
      if (url.pathname === '/perfumes/') return route.fulfill({ json: fresh ? [{ id: 1, name: 'Fixture', gender: 'U', brand: { name: 'Fixture' }, images: [], variants: [{ id: 1, volume_ml: 10 }] }] : [] })
      if (url.pathname === '/prices/') return route.fulfill({ json: fresh ? [{ volume_ml: 10, website_price: zeroTotal ? 0 : 1000, discount_price: 800 }] : [] })
      if (request.resourceType() === 'image' && url.href === bottleImages[10]) {
        return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' })
      }
      if (url.pathname.endsWith('/check-client')) return route.fulfill({ json: { success: true, canBeDelivered: true } })
      if (url.pathname.endsWith('/address-suggestions')) return route.fulfill({ json: { success: true, suggestions: [{ address: 'Address', city: 'City', latitude: 55.7, longitude: 37.6 }] } })
      if (url.pathname.endsWith('/verify-pvz')) return route.fulfill({ json: { success: true, found: true, point: { deliveryPointId: 123, name: 'Fixture PVZ', address: 'Pickup' } } })
      if (url.pathname.endsWith('/delivery/checkout')) return route.fulfill({ json: { success: true, available: true, delivery: { customerDeliveryPrice: zeroTotal ? 0 : 50 } } })
      unexpected.push(url.pathname)
      return route.abort()
    })

    await page.goto(checkoutUrl)
    await page.evaluate((key) => sessionStorage.setItem(key, JSON.stringify({
      receiptId: 'old-fixture-receipt', confirmedAt: Date.now(),
    })), receiptKey)
    const recovery = page.getByRole('button', { name: 'ПОВТОРИТЬ ИСХОДНЫЙ ЗАПРОС' })
    const automatic = fresh && dist === enabledDist && hasToken && !orderFailure && formatRubles(total) === formatRubles(2050)
    const paymentSent = () => page.waitForRequest(`${base}/orders/12/payment`)
    let firstPayment
    if (fresh) {
      const pendingPay = page.getByRole('button', { name: 'Оплатить', exact: true })
      if (dist === enabledDist) assert.equal(await pendingPay.isDisabled(), true)
      await page.getByLabel('Ваше имя', { exact: true }).fill('Fixture')
      await page.getByLabel('Телефон', { exact: true }).fill('89991234567')
      await page.getByLabel('Адрес для поиска пункта выдачи').fill('Ad')
      await page.getByRole('button', { name: 'Address', exact: true }).click()
      await page.getByText('Доставка доступна', { exact: true }).waitFor()
      if (zeroTotal) {
        assert.equal(await pendingPay.isDisabled(), true)
        assert.equal(await page.getByRole('button', { name: /^Оплатить .+₽$/ }).count(), 0)
        assert.equal(orders.length, 0)
        assert.equal(payments.length, 0)
        return
      }
      const action = page.getByRole('button', { name: dist === enabledDist ? `Оплатить ${formatRubles(2050)}` : 'ПОДТВЕРДИТЬ ЗАКАЗ', exact: true })
      if (checkLayout) {
        for (const width of [320, 1440]) {
          await page.setViewportSize({ width, height: 760 })
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
          const box = await action.boundingBox()
          assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.height >= 48)
        }
      }
      if (automatic && leaveDuring !== 'order') firstPayment = paymentSent()
      const orderSent = page.waitForRequest(`${base}/orders`)
      await action.evaluate((button) => { button.click(); button.click() })
      await orderSent
      if (leaveDuring) {
        if (leaveDuring === 'payment') await firstPayment
        const pendingUrl = `${base}/orders${leaveDuring === 'payment' ? '/12/payment' : ''}`
        const response = page.waitForResponse(pendingUrl)
        await page.getByRole('banner').getByRole('link', { name: /^Корзина/ }).click()
        await page.waitForURL('**/cart')
        await page.locator('.cart-page').waitFor()
        if (leaveDuring === 'order') {
          assert.equal(await page.evaluate(() => window.fixtureOrderAborted), true)
          assert.ok(await page.evaluate((key) => localStorage.getItem(key), storageKey))
          releaseOrder()
        } else releasePayment()
        await (await response).finished()
        assert.equal(await page.evaluate((key) => sessionStorage.getItem(key), returnKey), null)
        assert.deepEqual(await page.evaluate(() => window.fixturePaymentNavigations), [])
        assert.equal(orders.length, 1)
        assert.equal(payments.length, leaveDuring === 'payment' ? 1 : 0)
        assert.deepEqual(unexpected, [])
        return
      }
      if (orderFailure) {
        await page.getByText('Результат создания заказа неизвестен:', { exact: false }).waitFor()
        assert.equal(payments.length, 0)
        const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey)
        assert.equal(saved.idempotencyKey, orders[0].headers()['idempotency-key'])
        assert.equal(JSON.stringify(saved.payload), orders[0].postData())
        await recovery.click()
      }
    } else {
      await recovery.click()
    }
    const confirmation = page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' })
    await confirmation.waitFor()
    const pay = page.getByRole('button', { name: `Оплатить ${formatRubles(total)}`, exact: true })
    const canPay = dist === enabledDist && hasToken
    const wrongOrder = fixturePayment.orderId !== order.id
    const invalidLink = !validateOzonPaymentUrl(fixturePayment.payLink)
    const shouldNavigate = canPay && (outcome === 200 || retryPayment) && !wrongOrder && !invalidLink && !storageFailure
    if (canPay) {
      if (!firstPayment) {
        assert.equal(payments.length, 0)
        if (fresh && !orderFailure) await page.getByText('Итоговая сумма изменилась. Подтвердите оплату по новой сумме.').waitFor()
        firstPayment = paymentSent()
        await pay.evaluate((button) => { button.click(); button.click() })
      }
      const sent = await firstPayment
      assert.equal(sent.method(), 'POST')
      assert.equal(sent.headers()['x-website-payment-token'], token)
      assert.equal(sent.headers()['idempotency-key'], undefined)
      assert.equal(sent.postData(), null)
      assert.equal(await pay.isDisabled(), true)
      releasePayment()
      const message = {
        200: wrongOrder ? 'Результат подготовки оплаты неизвестен.'
          : invalidLink ? 'Не удалось открыть страницу оплаты: получена недействительная ссылка.'
            : storageFailure ? 'Не удалось сохранить разрешение на проверку оплаты в этой вкладке.'
              : 'Оплата подготовлена.',
        401: 'Разрешение на оплату отсутствует, недействительно или истекло.',
        403: 'Разрешение на оплату не подходит для этого заказа.',
        409: 'Оплата уже зарезервирована или недоступна.',
        503: 'Сервис оплаты временно недоступен. Результат подготовки оплаты неизвестен.',
        network: 'Результат подготовки оплаты неизвестен.',
      }[outcome]
      await page.getByText(message, { exact: true }).waitFor()
      if (retryPayment) {
        assert.equal(await confirmation.isVisible(), true)
        await pay.click()
        await page.getByText('Оплата подготовлена.', { exact: true }).waitFor()
      }
      if (outcome === 200) {
        assert.equal(await pay.isDisabled(), true)
        await pay.evaluate((button) => button.click())
      }
    } else {
      assert.equal(await pay.count(), 0)
    }
    const orderCount = orderFailure ? 2 : 1
    const paymentCount = canPay ? (retryPayment ? 2 : 1) : 0
    assert.equal(payments.length, paymentCount)
    assert.equal(orders.length, orderCount)
    if (!fresh) {
      assert.equal(orders[0].headers()['idempotency-key'], attempt.idempotencyKey)
      assert.equal(orders[0].postData(), JSON.stringify(attempt.payload))
    }
    if (orderFailure) {
      assert.equal(orders[1].headers()['idempotency-key'], orders[0].headers()['idempotency-key'])
      assert.equal(orders[1].postData(), orders[0].postData())
    }
    assert.equal(await confirmation.isVisible(), true)
    assert.equal(await page.getByText('Заказ ещё не оплачен.').isVisible(), true)
    assert.equal(page.url(), checkoutUrl)
    assert.equal(context.pages().length, 1)
    assert.equal(await page.evaluate(() => JSON.stringify([localStorage, document.cookie])).then((storage) => storage.includes(token)), false)
    const stored = await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key)), returnKey)
    const navigations = await page.evaluate(() => window.fixturePaymentNavigations)
    assert.equal(navigations.length, shouldNavigate ? 1 : 0)
    if (shouldNavigate) {
      assert.deepEqual(stored, { orderId: 12, paymentAccessToken: token, createdAt: stored.createdAt })
      assert.ok(Number.isSafeInteger(stored.createdAt))
      assert.deepEqual(navigations[0], {
        url: fixturePayment.payLink, cancelled: true, context: stored,
      })
    } else {
      assert.equal(stored, null)
    }
    if (verify) await verify({ page, statusChecks })
    assert.equal(statusReplies.length, 0)
    assert.equal(orders.length, orderCount)
    assert.equal(payments.length, paymentCount)
    for (const request of statusChecks) {
      assert.equal(request.method(), 'GET')
      assert.equal(request.headers()['x-website-payment-token'], token)
      assert.equal(request.postData(), null)
    }
    const output = [await page.locator('body').innerText(), ...logs, ...requests].join('\n')
    assert.equal(output.includes(token), false)
    assert.equal(output.includes(payment.payLink), false)
    assert.equal(output.includes(fixturePayment.payLink), false)
    assert.deepEqual(unexpected, [])
  }

  await t.test('disabled flag with a token', (subtest) => scenario(subtest, { dist: disabledDist }))
  await t.test('enabled flag without a token', (subtest) => scenario(subtest, { hasToken: false }))
  for (const [name, options] of [
    ['one click creates and pays once, with the displayed total at mobile and desktop widths', { checkLayout: true, total: 2050.0000000001 }],
    ['a one-kopeck change requires new approval for the same order', { total: 2050.01 }],
    ['disabled payment keeps order-only submission', { dist: disabledDist }],
    ['an order without a payment token stays unpaid', { hasToken: false }],
    ['a zero total does not expose a payable amount', { zeroTotal: true }],
    ['uncertain order creation preserves explicit recovery and does not start payment', { orderFailure: true }],
    ['failed payment can be retried for the existing unpaid order', { outcome: 503, retryPayment: true }],
    ['an invalid Ozon URL blocks navigation', { paymentOverride: { payLink: 'https://checkout.ozon.ru.example.com/private-fixture' } }],
    ['return context failure blocks navigation', { storageFailure: 'throw' }],
    ['leaving during order creation prevents a late payment handoff', { leaveDuring: 'order' }],
    ['leaving during payment initialization prevents a late redirect', { leaveDuring: 'payment' }],
  ]) {
    await t.test(name, (subtest) => scenario(subtest, { fresh: true, ...options }))
  }
  for (const outcome of [200, 401, 403, 409, 503, 'network']) {
    await t.test(`payment outcome ${outcome}`, (subtest) => scenario(subtest, { outcome }))
  }

  for (const [name, options] of [
    ['wrong host', { paymentOverride: { payLink: 'https://checkout.ozon.ru.example.com/private-fixture' } }],
    ['wrong order ID', { paymentOverride: { orderId: 999 } }],
    ['blocked storage write', { storageFailure: 'throw' }],
    ['ignored storage write', { storageFailure: 'ignore' }],
  ]) {
    await t.test(`${name} blocks navigation and repeat initialization`, (subtest) => scenario(subtest, options))
  }

  const resultUrl = (path) => `https://checkout.fixture.test${path}`
  const storedContext = (page) => page.evaluate((key) => sessionStorage.getItem(key), returnKey)
  const heading = (page, text) => page.getByRole('heading', { name: text, exact: true })
  async function pauseClock(page) {
    const now = Date.now()
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 1000)
  }

  await t.test('result polls pending and processing every three seconds, including after a network error', (subtest) => scenario(subtest, {
    statusReplies: ['pending', 'network', 'processing', 'paid'],
    async verify({ page, statusChecks }) {
      await pauseClock(page)
      await page.goto(resultUrl('/payment-success'))
      await heading(page, 'Платёж обрабатывается').waitFor()
      assert.equal(statusChecks.length, 1)
      await page.clock.runFor(2999)
      assert.equal(statusChecks.length, 1)
      await page.clock.runFor(1)
      await heading(page, 'Статус оплаты недоступен').waitFor()
      assert.equal(statusChecks.length, 2)
      assert.ok(await storedContext(page))
      await page.clock.runFor(3000)
      await heading(page, 'Платёж обрабатывается').waitFor()
      assert.equal(statusChecks.length, 3)
      await page.clock.runFor(3000)
      await heading(page, 'Заказ оплачен!').waitFor()
      assert.equal(await storedContext(page), null)
      await page.clock.runFor(6000)
      assert.equal(statusChecks.length, 4)
    },
  }))

  for (const exit of ['deadline', 'navigation']) {
    await t.test(`result stops polling and aborts a pending request on ${exit}`, (subtest) => {
      let release
      const held = new Promise((resolve) => { release = resolve })
      subtest.after(release)
      return scenario(subtest, {
        statusReplies: ['pending', async (route) => {
          await held
          await route.abort().catch(() => {})
        }, ...(exit === 'deadline' ? ['paid'] : [])],
        async verify({ page, statusChecks }) {
          await page.addInitScript((url) => {
            const fetchRequest = window.fetch.bind(window)
            window.fixtureStatusSignals = []
            window.fetch = (input, init) => {
              if (input === url) window.fixtureStatusSignals.push(init.signal)
              return fetchRequest(input, init)
            }
          }, `${base}/orders/12/payment-status`)
          await pauseClock(page)
          await page.goto(resultUrl('/payment-success'))
          await heading(page, 'Платёж обрабатывается').waitFor()
          const nextRequest = page.waitForRequest(`${base}/orders/12/payment-status`)
          await page.clock.fastForward(exit === 'deadline' ? 117000 : 3000)
          await nextRequest
          const retry = page.getByRole('button', { name: 'Проверить статус оплаты' })
          assert.equal(await retry.isDisabled(), true)
          await retry.evaluate((button) => button.click())
          if (exit === 'deadline') {
            await page.clock.runFor(2999)
            assert.equal(await page.evaluate(() => window.fixtureStatusSignals[1].aborted), false)
            await page.clock.runFor(1)
          } else {
            await page.clock.runFor(9000)
            await page.evaluate(() => {
              window.fixtureStatusSignals[1].addEventListener('abort', () => {
                console.info('fixture status request aborted')
              }, { once: true })
            })
            const aborted = page.waitForEvent('console', (message) => message.text() === 'fixture status request aborted')
            await page.getByRole('main').getByRole('link', { name: 'Перейти в каталог' }).click()
            await heading(page, 'Каталог ароматов').waitFor()
            await aborted
          }
          assert.equal(await page.evaluate(() => window.fixtureStatusSignals[1].aborted), true)
          await page.clock.runFor(9000)
          assert.equal(await page.evaluate(() => window.fixtureStatusSignals.length), 2)
          assert.equal(statusChecks.length, 2)
          assert.ok(await storedContext(page))
          if (exit === 'deadline') {
            await retry.click()
            await heading(page, 'Заказ оплачен!').waitFor()
            assert.equal(statusChecks.length, 3)
          }
        },
      })
    })
  }

  await t.test('success route verifies pending on load and refresh, then retries using GET only', (subtest) => scenario(subtest, {
    statusReplies: ['pending', 'pending', 503, 'network', 409, 'paid'],
    async verify({ page, statusChecks }) {
      await pauseClock(page)
      await page.getByRole('link', { name: 'Проверить статус оплаты' }).click()
      assert.equal(new URL(page.url()).pathname, '/payment-success')
      await heading(page, 'Платёж обрабатывается').waitFor()
      assert.equal(statusChecks.length, 1)
      assert.equal(await heading(page, 'Заказ оплачен!').count(), 0)
      await page.reload()
      await heading(page, 'Платёж обрабатывается').waitFor()
      assert.equal(statusChecks.length, 2)
      const retry = page.getByRole('button', { name: 'Проверить статус оплаты' })
      for (let count = 3; count <= 5; count++) {
        await retry.evaluate((button) => { button.click(); button.click() })
        await heading(page, 'Статус оплаты недоступен').waitFor()
        assert.equal(statusChecks.length, count)
        assert.ok(await storedContext(page))
        assert.equal(await heading(page, 'Заказ оплачен!').count(), 0)
      }
      await retry.click()
      await heading(page, 'Заказ оплачен!').waitFor()
      assert.equal(statusChecks.length, 6)
      assert.equal(await storedContext(page), null)
      assert.equal(await page.getByText(/Номер заказа|WEB-FIXTURE/).count(), 0)
      await page.reload()
      await heading(page, 'Заказ оплачен!').waitFor()
      assert.equal(statusChecks.length, 6)
      const receipt = await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key)), receiptKey)
      assert.deepEqual(Object.keys(receipt).sort(), ['confirmedAt', 'receiptId'])
      await page.goto(resultUrl('/payment-success?status=paid'))
      await heading(page, 'Не удалось проверить оплату').waitFor()
      assert.equal(statusChecks.length, 6)
    },
  }))

  for (const [reply, text] of [
    ['paid', 'Заказ оплачен!'],
    [401, 'Не удалось проверить оплату'],
    [403, 'Не удалось проверить оплату'],
    ['processing', 'Платёж обрабатывается'],
    ['unavailable', 'Оплата не завершена'],
    ['recovery_required', 'Статус оплаты недоступен'],
    ['not_started', 'Оплата ещё не начата'],
  ]) {
    await t.test(`failure route renders authoritative outcome ${reply}`, (subtest) => scenario(subtest, {
      statusReplies: [reply],
      async verify({ page, statusChecks }) {
        await pauseClock(page)
        await page.goto(resultUrl('/payment-failed'))
        await heading(page, text).waitFor()
        if (reply !== 'processing') await page.clock.runFor(6000)
        assert.equal(statusChecks.length, 1)
        assert.equal(Boolean(await storedContext(page)), reply !== 'paid')
      },
    }))
  }

  for (const expired of [false, true]) {
    await t.test(`result with ${expired ? 'expired' : 'missing'} context makes no status request`, (subtest) => scenario(subtest, {
      hasToken: false,
      async verify({ page, statusChecks }) {
        if (expired) await page.evaluate(({ key, token }) => {
          sessionStorage.setItem(key, JSON.stringify({ orderId: 12, paymentAccessToken: token, createdAt: Date.now() - 3600001 }))
        }, { key: returnKey, token })
        await page.goto(resultUrl('/payment-success?status=paid&orderNumber=FORGED&amount=12345'))
        await heading(page, 'Не удалось проверить оплату').waitFor()
        assert.equal(statusChecks.length, 0)
        assert.equal(await storedContext(page), null)
        assert.equal(await heading(page, 'Заказ оплачен!').count(), 0)
        assert.equal(await page.getByRole('button', { name: 'Проверить статус оплаты' }).count(), 0)
        assert.equal(await page.getByText(/FORGED|12345/).count(), 0)
      },
    }))
  }

  await t.test('disabled result route ignores valid context', (subtest) => scenario(subtest, {
    dist: disabledDist,
    async verify({ page, statusChecks }) {
      await page.evaluate(({ key, token }) => {
        sessionStorage.setItem(key, JSON.stringify({ orderId: 12, paymentAccessToken: token, createdAt: Date.now() }))
      }, { key: returnKey, token })
      await page.goto(resultUrl('/payment-failed'))
      await heading(page, 'Проверка оплаты пока недоступна').waitFor()
      assert.equal(statusChecks.length, 0)
    },
  }))

})
