import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import process from 'node:process'
import { test } from 'node:test'
import { bottleImages } from '../src/config/bottleImages.js'

// Optional browser dependency: npm run build, then run with Playwright available
// through the normal Node resolution path (including NODE_PATH).
let chromium
try { ({ chromium } = createRequire(import.meta.url)('playwright')) } catch { /* Node-only environments skip browser tests. */ }
const dist = process.env.LEGACY_CHECKOUT_DIST ? pathToFileURL(process.env.LEGACY_CHECKOUT_DIST + '/') : new URL('../dist/', import.meta.url)
const dynamicDist = process.env.DYNAMIC_CHECKOUT_DIST ? pathToFileURL(process.env.DYNAMIC_CHECKOUT_DIST + '/') : null
const storageKey = 'ladeparfum_checkout_attempt_v1'
const cartKey = 'ladeparfum_cart_v1'
const key = '12345678-1234-4123-8123-123456789abc'
const payload = {
  customer: { name: 'Fixture', phone: '+79991234567', city: 'Fixture city', address: 'Fixture address', comment: 'Comment' },
  delivery: { provider: 'ozon', deliveryPointId: '123' },
  items: [{ variantId: 1, quantity: 2 }], promoCode: null,
}
const accountId = '22345678-1234-4123-8123-123456789abc'
const otherAccountId = '32345678-1234-4123-8123-123456789abc'
const savedAttempt = (customerId = null) => ({ version: 1, customerId, idempotencyKey: key, payload: structuredClone(payload), createdAt: '2026-11-17T10:00:00.000Z' })
const success = { success: true, order: { id: 12, orderNumber: 'WEB-FIXTURE', pricingMode: 'website', subtotal: 1900, deliveryPrice: 70, total: 1970, status: 'new' } }

test('checkout submission (all browser requests intercepted)', { skip: !chromium }, async (t) => {
  await access(new URL('index.html', dist))
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  t.after(() => browser.close())

  async function fixture(options = {}) {
    const context = await browser.newContext()
    t.after(() => context.close())
    const page = await context.newPage()
    if (options.dist) await page.addInitScript(() => {
      const originalFetch = window.fetch.bind(window)
      window.fetch = (url, init) => {
        if (!String(url).endsWith('/delivery/checkout')) return originalFetch(url, init)
        return originalFetch(url, { ...init, signal: undefined })
      }
    })
    page.setDefaultTimeout(5000)
    if (options.timeout) await page.addInitScript(() => {
      const timeout = AbortSignal.timeout.bind(AbortSignal)
      AbortSignal.timeout = (ms) => timeout(ms === 30000 ? 100 : ms)
    })
    if (options.clientTimeout) await page.addInitScript(() => {
      const timeout = AbortSignal.timeout.bind(AbortSignal)
      AbortSignal.timeout = (ms) => timeout(ms === 12000 ? 400 : ms)
    })
    if (options.ignoreClientAbort) await page.addInitScript(() => {
      const fetchWithSignal = window.fetch.bind(window)
      window.clientAborts = 0
      window.fetch = (url, init) => {
        if (!String(url).endsWith('/check-client')) return fetchWithSignal(url, init)
        const { signal, ...request } = init
        signal.addEventListener('abort', () => { window.clientAborts += 1 }, { once: true })
        return fetchWithSignal(url, request)
      }
    })
    if (options.changeCart) await page.addInitScript(() => {
      // Checkout has no quantity control. Find the mounted cart provider to
      // exercise a cart update without navigating away from checkout.
      window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        supportsFiber: true,
        inject: () => 1,
        onCommitFiberRoot(_id, root) {
          function findCart(fiber) {
            for (let node = fiber; node; node = node.sibling) {
              const value = node.memoizedProps?.value
              if (value?.updateQuantity && value.cartItems) return value
              const child = findCart(node.child)
              if (child) return child
            }
          }
          window.updateFixtureCart = findCart(root.current)?.updateQuantity
        },
      }
    })
    if (options.ignorePickupAbort) await page.addInitScript(() => {
      const fetchWithSignal = window.fetch.bind(window)
      window.pickupAborts = 0
      window.fetch = (url, init) => {
        if (!String(url).endsWith('/verify-pvz')) return fetchWithSignal(url, init)
        const { signal, ...request } = init
        signal.addEventListener('abort', () => { window.pickupAborts += 1 }, { once: true })
        return fetchWithSignal(url, request)
      }
    })
    const orders = []
    const unexpected = []
    const errors = []
    const clientChecks = []
    const pickupChecks = []
    const estimates = []
    const pickupResult = (name = 'Fixture PVZ') => ({ success: true, found: true, point: { deliveryPointId: 123, name, address: 'Fixture pickup' } })
    let orderReply = (route) => route.fulfill({ status: 201, json: success })
    let promoReply = (route) => route.fulfill({ json: { success: true, pricingMode: 'discount' } })
    let clientReply = (route) => route.fulfill({ json: { success: true, canBeDelivered: true } })
    let pickupReply = (route) => route.fulfill({ json: pickupResult() })
    let estimateReply = (route) => route.fulfill({ json: { success: true, available: true, delivery: { customerDeliveryPrice: 50 } } })
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('**/*', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.hostname === 'checkout.fixture.test') {
        const file = request.isNavigationRequest() ? 'index.html' : url.pathname.slice(1)
        try {
          return await route.fulfill({ body: await readFile(new URL(file, options.dist ?? dist)), contentType: file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html' })
        } catch { return route.fulfill({ status: 404, body: '' }) }
      }
      if (url.pathname === '/perfumes/') return route.fulfill({ json: [{ id: 1, name: 'Fixture', gender: 'U', brand: { name: 'Fixture' }, images: [], variants: [{ id: 1, volume_ml: 10 }] }] })
      if (url.pathname === '/prices/') return route.fulfill({ json: [{ volume_ml: 10, website_price: 1000, discount_price: 800 }] })
      if (request.resourceType() === 'image' && url.href === bottleImages[10]) {
        return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' })
      }
      if (url.pathname === '/promo/activate') return promoReply(route)
      if (url.pathname.endsWith('/check-client')) {
        clientChecks.push(request.postDataJSON())
        return clientReply(route)
      }
      if (url.pathname.endsWith('/address-suggestions')) return route.fulfill({ json: { success: true, suggestions: [
        { address: 'Fixture address', city: options.missingCity ? null : 'Fixture city', latitude: 55.7, longitude: 37.6 },
        { address: 'Invalid coordinates', city: 'Fixture city', latitude: null, longitude: null },
      ] } })
      if (url.pathname.endsWith('/verify-pvz')) {
        pickupChecks.push(request.postDataJSON())
        return pickupReply(route)
      }
      if (url.pathname.endsWith('/checkout')) {
        estimates.push(request.postDataJSON())
        return estimateReply(route)
      }
      if (options.signedIn && url.pathname === '/website/auth/session') {
        return route.fulfill({ json: { authenticated: true, customer: { id: options.accountId ?? accountId, name: null, phone: '+79990007990' } } })
      }
      if (url.pathname === '/website/orders') {
        const stored = await page.evaluate((key) => localStorage.getItem(key), storageKey)
        // Assert persistence precedes HTTP, including serialization and key.
        const attempt = JSON.parse(stored)
        assert.equal(request.headers().authorization, options.signedIn ? `Bearer ${options.token ?? 'fixture-session'}` : undefined)
        assert.equal(attempt.customerId, options.signedIn ? options.accountId ?? accountId : null)
        assert.ok(!stored.includes('fixture-session'))
        assert.equal(request.postData(), JSON.stringify(attempt.payload))
        assert.equal(request.headers()['idempotency-key'], attempt.idempotencyKey)
        orders.push({ body: request.postData(), key: request.headers()['idempotency-key'] })
        return orderReply(route)
      }
      unexpected.push(url.pathname)
      return route.fulfill({ status: 404, body: '' })
    })
    await page.goto('https://checkout.fixture.test/checkout')
    await page.evaluate(({ cartKey, storageKey, options }) => {
      localStorage.setItem(cartKey, JSON.stringify(options.cart ?? [{ variantId: 1, quantity: 2 }]))
      if (options.signedIn) localStorage.setItem('ladeparfum_customer_session_v1', options.token ?? 'fixture-session')
      if (options.pending !== undefined) localStorage.setItem(storageKey, typeof options.pending === 'string' ? options.pending : JSON.stringify(options.pending))
    }, { cartKey, storageKey, options: { cart: options.cart, pending: options.pending, signedIn: options.signedIn, token: options.token } })
    await page.reload()
    const button = page.getByRole('button', { name: 'ПОДТВЕРДИТЬ ЗАКАЗ', exact: true })
    const recovery = page.getByRole('button', { name: 'ПОВТОРИТЬ ИСХОДНЫЙ ЗАПРОС', exact: true })
    async function fillContacts() {
      await page.getByLabel('Ваше имя', { exact: true }).fill('Fixture')
      await page.getByLabel('Телефон', { exact: true }).fill('89991234567')
      await page.getByLabel('Комментарий к заказу (необязательно)', { exact: true }).fill('Comment')
    }
    async function selectAddress() {
      await page.getByLabel('Адрес для поиска пункта выдачи').fill('Fi')
      await page.getByRole('button', { name: 'Fixture address', exact: true }).click()
    }
    async function ready() {
      await fillContacts()
      await selectAddress()
      await page.getByText('Доставка доступна', { exact: true }).waitFor()
    }
    async function preserved() {
      assert.ok(await page.evaluate((key) => localStorage.getItem(key), storageKey))
      assert.notEqual(await page.evaluate((key) => localStorage.getItem(key), cartKey), '[]')
    }
    t.after(() => { assert.deepEqual(errors, []); assert.deepEqual(unexpected, []) })
    return {
      page, orders, button, recovery, ready, fillContacts, selectAddress, preserved, clientChecks, pickupChecks, estimates, pickupResult,
      clientReply: (fn) => { clientReply = fn }, reply: (fn) => { orderReply = fn }, promoReply: (fn) => { promoReply = fn },
      pickupReply: (fn) => { pickupReply = fn }, estimateReply: (fn) => { estimateReply = fn },
    }
  }

  for (const [mode, build] of [['legacy', dist], ['snapshot', dynamicDist]]) {
    await t.test(`signed-in ${mode} recovery uses the provider session and original attempt`, { skip: !build }, async () => {
      const pending = savedAttempt(accountId)
      if (mode === 'snapshot') pending.payload.delivery.quoteMode = 'snapshot'
      const f = await fixture({ signedIn: true, pending, dist: build })
      await f.recovery.click()
      await f.page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' }).waitFor()
      assert.deepEqual(f.orders, [{ body: JSON.stringify(pending.payload), key }])
    })
  }

  await t.test('cart phone ordering links to the official number without submitting an order', async () => {
    const { page, orders } = await fixture()
    await page.goto('https://checkout.fixture.test/cart')
    await page.getByRole('radio', { name: /По телефону/ }).check()
    const call = page.getByRole('link', { name: 'Позвонить и заказать' })
    await call.waitFor()
    assert.equal(await call.getAttribute('href'), 'tel:+79771558524')
    assert.match(await page.locator('.cart-page').innerText(), /\+7 \(977\) 155-85-24/)
    assert.equal(orders.length, 0)
  })

  await t.test('success uses trusted backend total, clears matching attempt/cart, remains visible', async () => {
    const f = await fixture()
    assert.equal(await f.button.isDisabled(), true)
    await f.ready()
    await f.button.click()
    await f.page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' }).waitFor()
    assert.equal(f.orders.length, 1)
    assert.deepEqual(JSON.parse(f.orders[0].body), payload)
    await f.page.getByText('Заказ ещё не оплачен.', { exact: true }).waitFor()
    assert.match(await f.page.locator('.checkout-order-success').innerText(), /1\s*970/)
    assert.equal(await f.page.evaluate((key) => localStorage.getItem(key), storageKey), null)
    await f.page.waitForFunction((key) => localStorage.getItem(key) === '[]', cartKey)
    assert.equal(await f.page.getByRole('heading', { name: 'Ваша корзина пуста' }).count(), 0)
  })

  await t.test('same-tick duplicate clicks send once and disable controls', async () => {
    const f = await fixture()
    const held = new Promise((resolve) => f.reply(resolve))
    await f.ready()
    await f.button.evaluate((button) => { button.click(); button.click() })
    await f.page.getByText('Создаём заказ… Не закрывайте страницу.', { exact: true }).waitFor()
    const route = await held
    assert.equal(f.orders.length, 1)
    assert.equal(await f.page.getByLabel('Ваше имя', { exact: true }).isDisabled(), true)
    assert.equal(await f.recovery.isDisabled(), true)
    await route.fulfill({ status: 201, json: success })
    await f.page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' }).waitFor()
    assert.equal(f.orders.length, 1)
  })

  await t.test('reload recovers original request with empty/different cart and form', async () => {
    const f = await fixture({ pending: savedAttempt(), cart: [] })
    assert.equal(f.orders.length, 0)
    await f.page.reload()
    await f.recovery.click()
    await f.page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' }).waitFor()
    assert.deepEqual(f.orders, [{ key, body: JSON.stringify(payload) }])
  })

  await t.test('same account recovers original checkout with replacement Bearer', async () => {
    const f = await fixture({ pending: savedAttempt(accountId), signedIn: true, token: 'fixture-renewed', cart: [] })
    await f.recovery.click()
    await f.page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' }).waitFor()
    assert.deepEqual(f.orders, [{ key, body: JSON.stringify(payload) }])
  })

  await t.test('recovery blocks identity changes and unbound legacy attempts before POST', async () => {
    const legacy = savedAttempt()
    delete legacy.customerId
    for (const options of [
      { pending: savedAttempt(), signedIn: true },
      { pending: savedAttempt(accountId) },
      { pending: savedAttempt(accountId), signedIn: true, accountId: otherAccountId },
      { pending: legacy },
      { pending: legacy, signedIn: true },
    ]) {
      const f = await fixture(options)
      await f.ready()
      const message = options.pending === legacy ? 'Не удалось определить, кто оформлял заказ.' : 'Для повтора войдите в исходный аккаунт'
      await f.page.getByText(message, { exact: false }).waitFor()
      assert.equal(await f.recovery.isDisabled(), true)
      await f.button.click()
      assert.deepEqual(f.orders, [])
      assert.deepEqual(await f.page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey), options.pending)
    }
  })

  await t.test('changed form cannot replace pending attempt; explicit recovery uses original', async () => {
    const f = await fixture({ pending: savedAttempt() })
    await f.ready()
    await f.page.getByLabel('Комментарий к заказу (необязательно)', { exact: true }).fill('Changed')
    await f.button.click()
    await f.page.getByText('Данные изменились.', { exact: false }).waitFor()
    assert.equal(f.orders.length, 0)
    assert.deepEqual(await f.page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey), savedAttempt())
    await f.recovery.click()
    await f.page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' }).waitFor()
    assert.deepEqual(f.orders, [{ key, body: JSON.stringify(payload) }])
  })

  for (const [status, code, message] of [
    [400, 'VALIDATION_ERROR', 'Fixture validation error'],
    [409, 'IDEMPOTENCY_KEY_CONFLICT', 'Conflict'],
    [409, 'ORDER_IN_PROGRESS', 'In progress'],
    [503, 'ORDER_PERSISTENCE_UNAVAILABLE', 'Unavailable'],
    [500, 'INTERNAL_ERROR', 'Failure'],
  ]) await t.test(`HTTP ${status} ${code}: preserve cart/key/body; manual retry only`, async () => {
    const f = await fixture({ pending: savedAttempt() })
    f.reply((route) => route.fulfill({ status, json: { success: false, code, message }, headers: { 'Retry-After': '5' } }))
    await f.recovery.click()
    await f.page.getByRole('alert').filter({ hasText: status === 400 ? message : status === 409 ? code === 'ORDER_IN_PROGRESS' ? 'ещё обрабатывается' : 'Конфликт' : 'Результат создания заказа неизвестен' }).waitFor()
    await f.preserved()
    assert.equal(f.orders.length, 1)
    assert.deepEqual(await f.page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey), savedAttempt())
    f.reply((route) => route.fulfill({ status: 201, json: success }))
    await f.recovery.click()
    await f.page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' }).waitFor()
    assert.deepEqual(f.orders, [{ key, body: JSON.stringify(payload) }, { key, body: JSON.stringify(payload) }])
  })

  await t.test('network failure and malformed 201 preserve attempt and report uncertainty', async () => {
    const f = await fixture({ pending: savedAttempt() })
    f.reply((route) => route.abort('failed'))
    await f.recovery.click()
    await f.page.getByText('Результат создания заказа неизвестен:', { exact: false }).waitFor()
    await f.preserved()
    assert.equal(f.orders.length, 1)
    f.reply((route) => route.fulfill({ status: 201, body: 'not JSON' }))
    await f.recovery.click()
    await f.page.waitForFunction(() => !document.querySelector('.checkout-recovery button').disabled)
    await f.preserved()
    assert.equal(f.orders.length, 2)
    assert.equal(f.orders[0].body, f.orders[1].body)
    assert.equal(f.orders[0].key, f.orders[1].key)
  })

  await t.test('timeout keeps original UUID/body, reports unknown outcome and does not retry', async () => {
    const f = await fixture({ pending: savedAttempt(), timeout: true })
    f.reply(() => {}) // Hold the mocked request until the adapter's signal aborts.
    await f.recovery.click()
    await f.page.getByText('Результат создания заказа неизвестен:', { exact: false }).waitFor()
    await f.preserved()
    assert.deepEqual(f.orders, [{ key, body: JSON.stringify(payload) }])
  })

  await t.test('failed persistence blocks HTTP; cleanup failure after 201 keeps success', async () => {
    const f = await fixture()
    await f.ready()
    await f.page.evaluate((key) => {
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (name, value) {
        if (name === key) throw new Error('Storage denied')
        return set.call(this, name, value)
      }
    }, storageKey)
    await f.button.click()
    await f.page.getByText('Не удалось отправить заказ.', { exact: false }).waitFor()
    assert.equal(f.orders.length, 0)
    assert.equal(await f.page.evaluate((key) => localStorage.getItem(key), storageKey), null)
    assert.notEqual(await f.page.evaluate((key) => localStorage.getItem(key), cartKey), '[]')
    const recovery = await fixture({ pending: savedAttempt() })
    await recovery.page.evaluate(() => { Storage.prototype.removeItem = () => { throw new Error('Storage denied') } })
    await recovery.recovery.click()
    await recovery.page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' }).waitFor()
    await recovery.page.getByText('Заказ создан, но не удалось полностью очистить локальные данные.', { exact: false }).waitFor()
    assert.ok(await recovery.page.evaluate((key) => localStorage.getItem(key), storageKey))
    await recovery.page.waitForFunction((key) => localStorage.getItem(key) === '[]', cartKey)
  })

  await t.test('readiness rejects stale city/phone/PVZ/estimate and pending/failed promo', async () => {
    const f = await fixture()
    await f.ready()
    assert.equal(await f.button.isEnabled(), true)
    await f.page.getByLabel('Город или населённый пункт', { exact: true }).fill('Other city')
    assert.equal(await f.button.isDisabled(), true)
    await f.page.getByText('Доставка доступна', { exact: true }).waitFor()
    let promoRoute
    f.promoReply((route) => { promoRoute = route })
    await f.page.getByLabel('Введите промокод', { exact: true }).waitFor()
    assert.equal(await f.button.isEnabled(), true)
    await f.page.getByLabel('Введите промокод', { exact: true }).fill('CODE')
    // Dispatch promo validation and order confirmation in one JavaScript turn.
    await f.page.evaluate(() => {
      document.querySelector('.cart-promo form').requestSubmit()
      ;[...document.querySelectorAll('button')].find((button) => button.textContent === 'ПОДТВЕРДИТЬ ЗАКАЗ').click()
    })
    await f.page.getByText('Проверяем промокод.', { exact: false }).waitFor()
    await f.page.waitForFunction(() => [...document.querySelectorAll('button')].find((button) => button.textContent === 'ПОДТВЕРДИТЬ ЗАКАЗ')?.disabled)
    assert.equal(await f.button.isDisabled(), true)
    assert.equal(f.orders.length, 0)
    await promoRoute.fulfill({ status: 503, json: {} })
    await f.page.getByRole('button', { name: 'Повторить проверку', exact: true }).waitFor()
    assert.equal(await f.button.isDisabled(), true)
    // Success exposes only validated CODE, and requires a fresh estimate.
    f.promoReply((route) => route.fulfill({ json: { success: true, pricingMode: 'discount' } }))
    await f.page.getByRole('button', { name: 'Повторить проверку', exact: true }).click()
    await f.page.getByText('Промокод применён', { exact: true }).waitFor()
    assert.equal(await f.page.getByLabel('Введите промокод', { exact: true }).count(), 0)
    await f.page.getByText('Доставка доступна', { exact: true }).waitFor()
    assert.equal(f.pickupChecks.length, 2)
    assert.deepEqual(f.estimates.map(({ declaredValue }) => declaredValue), [2000, 2000, 1600])
    assert.equal(await f.page.getByRole('button', { name: /Изменить|Удалить промокод/ }).count(), 0)
    assert.equal(await f.button.isEnabled(), true)
    await f.button.click()
    await f.page.getByRole('heading', { name: 'Заказ № WEB-FIXTURE создан' }).waitFor()
    assert.equal(JSON.parse(f.orders[0].body).promoCode, 'CODE')
  })

  await t.test('visible cart promo input preserves validated discounts across cart and checkout', async () => {
    const f = await fixture()
    const input = f.page.getByLabel('Введите промокод', { exact: true })
    const apply = f.page.getByRole('button', { name: 'Применить', exact: true })
    const applied = f.page.getByText('Промокод применён', { exact: true })
    const promoKey = 'ladeparfum_promo_v1'
    const readCode = () => f.page.evaluate((key) => localStorage.getItem(key), promoKey)

    await f.page.getByRole('link', { name: 'Вернуться в корзину' }).click()
    await f.page.waitForURL('**/cart')
    await f.page.locator('.cart-page').waitFor()
    await input.waitFor()
    assert.equal(await f.page.getByRole('button', { name: 'Есть промокод?' }).count(), 0)
    f.promoReply((route) => route.fulfill({ status: 400, json: {} }))
    await input.fill('INVALID')
    await apply.click()
    await f.page.getByText('Промокод недействителен. Проверьте код и попробуйте снова.').waitFor()
    assert.equal(await input.inputValue(), 'INVALID')
    assert.equal(await readCode(), null)

    f.promoReply((route) => route.fulfill({ json: { success: true, pricingMode: 'discount' } }))
    await input.fill('valid')
    await apply.click()
    await applied.waitFor()
    assert.equal(await input.count(), 0)
    assert.equal(await readCode(), 'VALID')
    const discount = f.page.locator('dl > div').filter({ hasText: /Скидка/ }).locator('dd')
    await discount.filter({ hasText: /^-400\s*₽$/ }).waitFor()
    await f.page.getByRole('link', { name: 'Оформить заказ', exact: true }).click()
    await f.page.waitForURL('**/checkout')
    await f.page.getByRole('heading', { name: 'Оформление заказа', exact: true }).waitFor()
    await input.waitFor({ state: 'detached' })
    await applied.waitFor()
    await discount.filter({ hasText: /^-400\s*₽$/ }).waitFor()
    await f.page.getByRole('link', { name: 'Вернуться в корзину' }).click()
    await applied.waitFor()
    assert.equal(await readCode(), 'VALID')
    await f.page.getByRole('button', { name: 'Удалить промокод' }).click()
    await input.waitFor()
    assert.equal(await input.inputValue(), '')
    assert.equal(await readCode(), null)
    await discount.filter({ hasText: /^0\s*₽$/ }).waitFor()
    await f.page.getByRole('link', { name: 'Оформить заказ', exact: true }).click()
    await f.page.waitForURL('**/checkout')
    await f.page.getByRole('heading', { name: 'Оформление заказа', exact: true }).waitFor()
    await input.waitFor()
    assert.equal(await applied.count(), 0)
    await input.fill('valid')
    await apply.click()
    await applied.waitFor()
    assert.equal(await input.count(), 0)
    f.promoReply((route) => route.fulfill({ status: 400, json: {} }))
    await f.page.reload()
    await f.page.getByText(/Промокод недействителен/).waitFor()
    await input.waitFor()
    assert.equal(await applied.count(), 0)
    assert.equal(await readCode(), null)
    await discount.filter({ hasText: /^0\s*₽$/ }).waitFor()
  })

  await t.test('corrupted storage blocks submission and remains untouched', async () => {
    const f = await fixture({ pending: '{broken' })
    await f.ready()
    assert.equal(await f.button.isDisabled(), true)
    assert.equal(await f.recovery.count(), 0)
    assert.equal(f.orders.length, 0)
    assert.equal(await f.page.evaluate((key) => localStorage.getItem(key), storageKey), '{broken')
  })

  await t.test('automatic verification ignores invalid input, debounces typing and ignores formatting blur', async () => {
    const f = await fixture()
    const name = f.page.getByLabel('Ваше имя', { exact: true })
    const phone = f.page.getByLabel('Телефон', { exact: true })
    const address = f.page.getByLabel('Адрес для поиска пункта выдачи')
    for (const width of [320, 1440]) {
      await f.page.setViewportSize({ width, height: 760 })
      assert.equal(await address.isVisible(), true)
      assert.equal(await address.isDisabled(), true)
      assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth), width)
    }
    assert.equal(await f.page.getByRole('button', { name: 'ПЕРЕЙТИ К ДОСТАВКЕ' }).count(), 0)
    await phone.fill('89991234567')
    await f.page.waitForTimeout(450)
    await name.fill('Fixture')
    await phone.fill('8999')
    await f.page.waitForTimeout(450)
    assert.deepEqual(f.clientChecks, [])
    await phone.pressSequentially('1234567')
    const verified = f.page.getByText('Доставка Ozon доступна.')
    await verified.waitFor()
    assert.deepEqual(f.clientChecks, [{ phone: '+79991234567' }])
    await phone.blur()
    assert.equal(await phone.inputValue(), '+79991234567')
    await f.page.waitForTimeout(450)
    assert.equal(f.clientChecks.length, 1)
    assert.equal(await address.isEnabled(), true)
    assert.equal(await f.button.isDisabled(), true)
  })

  await t.test('obsolete verification is canceled and a late response cannot verify a number changed away and back', async () => {
    const f = await fixture({ ignoreClientAbort: true })
    const phone = f.page.getByLabel('Телефон', { exact: true })
    const address = f.page.getByLabel('Адрес для поиска пункта выдачи')
    const loading = f.page.getByText('Проверяем доступность доставки Ozon…', { exact: true })
    const pending = []
    f.clientReply((route) => { pending.push(route) })
    await f.page.getByLabel('Ваше имя', { exact: true }).fill('Fixture')
    const nextCheck = () => f.page.waitForRequest((request) => request.url().endsWith('/check-client'))
    await Promise.all([nextCheck(), phone.fill('89991234567')])
    await loading.waitFor()
    await phone.fill('89991234568')
    await Promise.all([nextCheck(), phone.fill('89991234567')])
    await loading.waitFor()
    assert.equal(await f.page.evaluate(() => window.clientAborts), 1)
    const late = f.page.waitForResponse((response) => response.url().endsWith('/check-client'))
    await pending[0].fulfill({ json: { success: true, canBeDelivered: true } })
    await (await late).finished()
    assert.equal(await address.isDisabled(), true)
    await pending[1].fulfill({ json: { success: true, canBeDelivered: false } })
    await f.page.getByText('Доставка Ozon для этого номера недоступна.', { exact: false }).waitFor()
    assert.equal(await address.isDisabled(), true)
    assert.equal(await f.button.isDisabled(), true)
    await Promise.all([nextCheck(), phone.fill('89991234568')])
    await loading.waitFor()
    await f.page.getByRole('link', { name: 'Вернуться в корзину' }).click()
    await f.page.waitForURL('**/cart')
    await f.page.waitForFunction(() => window.clientAborts >= 2)
    await pending[2].fulfill({ json: { success: true, canBeDelivered: true } })
    assert.equal(f.orders.length, 0)
  })

  await t.test('verification timeout allows manual retry of the same contact details', async () => {
    const f = await fixture({ clientTimeout: true })
    let held
    f.clientReply((route) => { held = route })
    await f.page.getByLabel('Ваше имя', { exact: true }).fill('Fixture')
    await f.page.getByLabel('Телефон', { exact: true }).fill('89991234567')
    await f.page.getByText('Время ожидания истекло. Повторите попытку.').waitFor()
    assert.equal(await f.page.getByLabel('Адрес для поиска пункта выдачи').isDisabled(), true)
    await held.abort()
    f.clientReply((route) => route.fulfill({ json: { success: true, canBeDelivered: true } }))
    await f.page.getByRole('button', { name: 'Повторить проверку', exact: true }).click()
    await f.page.getByText('Доставка Ozon доступна.').waitFor()
    assert.deepEqual(f.clientChecks, [{ phone: '+79991234567' }, { phone: '+79991234567' }])
  })

  await t.test('pickup and estimate wait for a valid selected address and city', async () => {
    const f = await fixture({ missingCity: true })
    await f.fillContacts()
    const address = f.page.getByLabel('Адрес для поиска пункта выдачи')
    await address.fill('Fi')
    await f.page.getByRole('button', { name: 'Fixture address', exact: true }).waitFor()
    assert.equal(await f.page.getByRole('button', { name: 'Invalid coordinates' }).count(), 0)
    assert.equal(f.pickupChecks.length, 0)
    await f.page.getByRole('button', { name: 'Fixture address', exact: true }).click()
    await f.page.getByText('Введите город или населённый пункт.', { exact: true }).waitFor()
    await f.page.waitForTimeout(350)
    assert.equal(f.pickupChecks.length, 0)
    assert.equal(f.estimates.length, 0)
    const city = f.page.getByLabel('Город или населённый пункт')
    await city.pressSequentially('Fixture city')
    await f.page.getByText('Доставка доступна', { exact: true }).waitFor()
    assert.deepEqual(f.pickupChecks, [{ latitude: 55.7, longitude: 37.6 }])
    assert.deepEqual(f.estimates, [{ phone: '+79991234567', deliveryPointId: 123, declaredValue: 2000 }])
    assert.equal(await f.page.getByRole('button', { name: /^(НАЙТИ ПУНКТ ВЫДАЧИ|ПОДТВЕРДИТЬ ПУНКТ|ПОВТОРИТЬ РАСЧЁТ)$/ }).count(), 0)
    for (const width of [320, 1440]) {
      await f.page.setViewportSize({ width, height: 760 })
      assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth), width)
      assert.equal(await f.page.getByRole('heading', { name: 'Fixture PVZ' }).isVisible(), true)
      assert.equal(await f.page.getByText('Fixture pickup', { exact: true }).isVisible(), true)
    }
  })

  await t.test('late pickup responses cannot enable estimates after city edits or reselecting the same address', async () => {
    const f = await fixture({ ignorePickupAbort: true })
    const pending = []
    f.pickupReply((route) => { pending.push(route) })
    await f.fillContacts()
    await f.selectAddress()
    const search = f.page.getByText('Ищем пункт выдачи Ozon…', { exact: true })
    await search.waitFor()
    await f.page.waitForRequest((request) => request.url().endsWith('/verify-pvz'))
    const city = f.page.getByLabel('Город или населённый пункт')
    await city.fill('Other city')
    await city.fill('Fixture city')
    await f.selectAddress()
    await f.page.waitForRequest((request) => request.url().endsWith('/verify-pvz'))
    await f.page.waitForFunction(() => window.pickupAborts === 1)
    const late = f.page.waitForResponse((response) => response.url().endsWith('/verify-pvz'))
    await pending[0].fulfill({ json: f.pickupResult('Obsolete PVZ') })
    await (await late).finished()
    await search.waitFor()
    assert.equal(await f.page.getByText('Obsolete PVZ').count(), 0)
    assert.equal(f.estimates.length, 0)
    assert.equal(await f.button.isDisabled(), true)
    await pending[1].fulfill({ json: f.pickupResult() })
    await f.page.getByText('Доставка доступна', { exact: true }).waitFor()
    assert.equal(f.pickupChecks.length, 2)
    assert.equal(f.estimates.length, 1)
  })

  await t.test('failed pickup and estimate each retry once, even on same-turn clicks', async () => {
    const f = await fixture()
    f.pickupReply((route) => route.fulfill({ status: 503, json: {} }))
    f.estimateReply((route) => route.fulfill({ status: 503, json: {} }))
    await f.fillContacts()
    await f.selectAddress()
    const retryPickup = f.page.getByRole('button', { name: 'Повторить поиск пункта выдачи' })
    const retryEstimate = f.page.getByRole('button', { name: 'Повторить расчёт доставки' })
    await retryPickup.waitFor()
    assert.equal(await f.button.isDisabled(), true)
    assert.equal(await retryEstimate.count(), 0)
    f.pickupReply((route) => route.fulfill({ json: f.pickupResult() }))
    await retryPickup.evaluate((button) => { button.click(); button.click() })
    await retryEstimate.waitFor()
    assert.equal(f.pickupChecks.length, 2)
    assert.equal(f.estimates.length, 1)
    assert.equal(await retryPickup.count(), 0)
    assert.equal(await f.button.isDisabled(), true)
    f.estimateReply((route) => route.fulfill({ json: { success: true, available: true, delivery: { customerDeliveryPrice: 75 } } }))
    await retryEstimate.evaluate((button) => { button.click(); button.click() })
    await f.page.getByText('Доставка доступна', { exact: true }).waitFor()
    assert.equal(f.estimates.length, 2)
    assert.equal(f.pickupChecks.length, 2)
    assert.equal(await f.button.isEnabled(), true)
  })

  await t.test('dynamic checkout sends the basket and promo, discards stale estimates and preserves the snapshot order mode', {
    skip: !dynamicDist,
  }, async () => {
    const f = await fixture({ changeCart: true, dist: dynamicDist })
    const quote = (customerDeliveryPrice = 0) => ({
      success: true, available: true, delivery: { parcelCalculationVersion: 3, customerDeliveryPrice },
    })
    await f.fillContacts()
    const firstEstimate = new Promise((resolve) => f.estimateReply(resolve))
    await f.selectAddress()
    const firstRoute = await firstEstimate
    const nextEstimate = new Promise((resolve) => f.estimateReply(resolve))
    await f.page.evaluate(() => window.updateFixtureCart(1, 3))
    const nextRoute = await nextEstimate
    assert.deepEqual(f.estimates.slice(0, 2), [
      { phone: '+79991234567', deliveryPointId: 123, items: [{ variantId: 1, quantity: 2 }], promoCode: null },
      { phone: '+79991234567', deliveryPointId: 123, items: [{ variantId: 1, quantity: 3 }], promoCode: null },
    ])
    await nextRoute.fulfill({ json: quote() })
    await f.page.getByText('Доставка доступна', { exact: true }).waitFor()
    const staleResponse = f.page.waitForResponse((response) => response.url().endsWith('/delivery/checkout'))
    await firstRoute.fulfill({ json: quote(999) })
    await (await staleResponse).finished()
    assert.doesNotMatch(await f.page.locator('.checkout-delivery').innerText(), /999/)
    const promoEstimate = new Promise((resolve) => f.estimateReply(resolve))
    await f.page.getByLabel('Введите промокод', { exact: true }).fill('PROMO')
    await f.page.getByRole('button', { name: 'Применить', exact: true }).click()
    const promoRoute = await promoEstimate
    assert.equal(f.estimates.at(-1).promoCode, 'PROMO')
    assert.equal(await f.button.isDisabled(), true)
    await promoRoute.fulfill({ json: quote() })
    await f.page.getByText('Доставка доступна', { exact: true }).waitFor()
    const submitted = f.page.waitForResponse((response) => new URL(response.url()).pathname === '/website/orders')
    await f.button.click()
    await submitted
    assert.equal(JSON.parse(f.orders[0].body).delivery.quoteMode, 'snapshot')
    assert.equal(JSON.parse(f.orders[0].body).promoCode, 'PROMO')
  })

  await t.test('oversized dynamic baskets offer manual phone ordering without submitting', { skip: !dynamicDist }, async () => {
    const f = await fixture({ dist: dynamicDist })
    f.estimateReply((route) => route.fulfill({ status: 400, json: {
      success: false, code: 'WEBSITE_PARCEL_MANUAL_ORDER_REQUIRED',
    } }))
    await f.fillContacts()
    await f.selectAddress()
    const manual = f.page.getByRole('link', { name: 'Позвонить и заказать' })
    await manual.waitFor()
    assert.equal(await manual.getAttribute('href'), 'tel:+79771558524')
    assert.equal(await f.button.isDisabled(), true)
    assert.equal(f.orders.length, 0)
  })

  await t.test('a cart change refreshes only the estimate while checkout stays mounted', async () => {
    const f = await fixture({ changeCart: true })
    await f.ready()
    let held
    f.estimateReply((route) => { held = route })
    const nextEstimate = f.page.waitForRequest((request) => new URL(request.url()).pathname.endsWith('/delivery/checkout'))
    await f.page.evaluate(() => window.updateFixtureCart(1, 3))
    await nextEstimate
    await f.page.getByText('Рассчитываем стоимость доставки…', { exact: true }).waitFor()
    assert.equal(await f.button.isDisabled(), true)
    assert.equal(await f.page.getByText('Доставка доступна', { exact: true }).count(), 0)
    await held.fulfill({ json: { success: true, available: true, delivery: { customerDeliveryPrice: 75 } } })
    await f.page.getByText('Доставка доступна', { exact: true }).waitFor()
    assert.deepEqual(f.estimates.map(({ declaredValue }) => declaredValue), [2000, 3000])
    assert.equal(f.pickupChecks.length, 1)
    assert.equal(await f.button.isEnabled(), true)
  })

  await t.test('phone/address changes invalidate readiness and unresolved cart cannot submit', async () => {
    const f = await fixture()
    await f.ready()
    await f.page.getByLabel('Телефон', { exact: true }).fill('79991234568')
    assert.equal(await f.button.isDisabled(), true)
    assert.equal(await f.page.getByText('Доставка доступна', { exact: true }).count(), 0)
    await f.ready()
    await f.page.getByLabel('Адрес для поиска пункта выдачи').fill('Changed address')
    assert.equal(await f.button.isDisabled(), true)
    assert.equal(await f.page.getByText('Fixture PVZ', { exact: true }).count(), 0)
    assert.equal(f.orders.length, 0)
    const invalid = await fixture({ cart: [{ variantId: 999, quantity: 1 }] })
    await invalid.page.getByText('Не удалось рассчитать стоимость товаров.', { exact: false }).waitFor()
    assert.equal(await invalid.button.isDisabled(), true)
    assert.equal(invalid.orders.length, 0)
  })
})
