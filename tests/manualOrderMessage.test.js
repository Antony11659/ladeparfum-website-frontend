import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateCartTotals, formatRubles, resolveCartLines } from '../src/services/cartPricing.js'
import { buildManualOrderMessage } from '../src/services/manualOrderMessage.js'

const products = [
  { id: 80001, name: 'Тестовый янтарь', brand: { name: 'Тестовая марка' }, variants: [{ id: 910001, volume_ml: 3, sku: 'PRIVATE-SKU' }] },
  { id: 80002, name: 'Тестовый ирис', brand: { name: 'Другая марка' }, variants: [{ id: 910002, volume_ml: 10 }] },
]
const prices = [
  { volume_ml: 3, website_price: 1200, discount_price: 900 },
  { volume_ml: 10, website_price: 2000, discount_price: 1600 },
]
const regular = { pricingMode: 'website', activeCode: null, validationStatus: 'idle' }
const items = [{ variantId: 910001, quantity: 1 }, { variantId: 910002, quantity: 2 }]

function messageFor({ cart = items, promo = regular, priceList = prices, priceStatus = 'success' } = {}) {
  const lines = resolveCartLines(cart, products, priceList, promo.pricingMode)
  return buildManualOrderMessage({ priceStatus, lines, totals: calculateCartTotals(lines), promo })
}

test('formats verified merchandise lines and subtotal without leaking internal fields', () => {
  const message = messageFor()
  assert.ok(message.includes(`1. Тестовая марка — Тестовый янтарь\n3 мл × 1 — ${formatRubles(1200)}`))
  assert.ok(message.includes(`2. Другая марка — Тестовый ирис\n10 мл × 2 — ${formatRubles(4000)}`))
  assert.ok(message.includes(`Стоимость товаров: ${formatRubles(5200)}`))
  assert.doesNotMatch(message, /910001|80001|PRIVATE-SKU|Промокод:|Стоимость доставки:/)
})

test('uses existing discounted line prices and totals for a validated promo', () => {
  const promo = { pricingMode: 'discount', activeCode: 'FIXTURE', validationStatus: 'success' }
  const message = messageFor({ promo })
  assert.ok(message.includes(`10 мл × 2 — ${formatRubles(3200)}`))
  assert.ok(message.includes(`Стоимость товаров: ${formatRubles(5200)}\nПромокод: FIXTURE\nСкидка: ${formatRubles(1100)}\nИтого за товары: ${formatRubles(4100)}`))
  assert.match(message, /Применимость промокода к заказу подтвердит администратор/)
})

test('blocks unresolved pricing and promo validation and excludes rejected codes', () => {
  for (const priceStatus of ['loading', 'error']) assert.equal(messageFor({ priceStatus }), null)
  for (const validationStatus of ['loading', 'error', 'success']) {
    assert.equal(messageFor({ promo: { ...regular, validationStatus } }), null)
  }
  assert.equal(messageFor({ promo: { ...regular, validationStatus: 'invalid' } }), messageFor())
  assert.equal(messageFor({ priceList: prices.slice(0, 1) }), null)
  assert.equal(messageFor({ cart: [{ variantId: 999, quantity: 1 }] }), null)
  assert.equal(messageFor({ cart: [] }), null)
})

test('a changed cart produces a new message using the updated quantity and total', () => {
  const message = messageFor({ cart: [{ variantId: 910001, quantity: 3 }] })
  assert.ok(message.includes(`3 мл × 3 — ${formatRubles(3600)}`))
  assert.ok(message.includes(`Стоимость товаров: ${formatRubles(3600)}`))
  assert.doesNotMatch(message, /Тестовый ирис/)
})
