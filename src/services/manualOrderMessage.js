import { formatRubles } from './cartPricing.js'

export function buildManualOrderMessage({ priceStatus, lines, totals, promo }) {
  if (priceStatus !== 'success' || !totals || !lines.length || lines.some((line) => line.error)) return null

  const withPromo = promo.validationStatus === 'success' && promo.pricingMode === 'discount' && Boolean(promo.activeCode)
  const regular = ['idle', 'invalid'].includes(promo.validationStatus) && promo.pricingMode === 'website' && !promo.activeCode
  if (!withPromo && !regular) return null

  const items = lines.map(({ product, variant, quantity, lineTotal }, index) =>
    `${index + 1}. ${product.brand.name} — ${product.name}\n${variant.volume_ml} мл × ${quantity} — ${formatRubles(lineTotal)}`,
  )
  const merchandise = [`Стоимость товаров: ${formatRubles(totals.subtotal)}`]

  if (withPromo) merchandise.push(
    `Промокод: ${promo.activeCode}`,
    `Скидка: ${formatRubles(totals.discount)}`,
    `Итого за товары: ${formatRubles(totals.total)}`,
    'Применимость промокода к заказу подтвердит администратор.',
  )

  return [
    'Здравствуйте! Хочу оформить заказ на сайте La De Parfum.',
    ...items,
    merchandise.join('\n'),
    'Подскажите, пожалуйста, условия оплаты и доставки.',
  ].join('\n\n')
}
