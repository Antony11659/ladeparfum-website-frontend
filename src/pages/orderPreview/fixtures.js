const pickup = { city: 'Москва', address: 'Макетный переулок, 12', date: '5 декабря, ориентировочно' }
const amber = { brand: 'La De Parfum', name: 'Тёплый янтарь', volume: 10, quantity: 1, total: 1800 }
const iris = { brand: 'La De Parfum', name: 'Ирис после дождя', volume: 30, quantity: 2, total: 5400 }
const woods = { brand: 'La De Parfum', name: 'Вечер в кедровом саду — лимитированная коллекция', volume: 50, quantity: 1, total: 4100 }

export const previewOrders = [
  { number: 'DEMO-LDP-2026-000001', date: '26 ноября 2026', status: 'transit', stage: 2, pickup, products: [amber], subtotal: 1800, discount: 0, delivery: 150, total: 1950, paid: true },
  { number: 'DEMO-LDP-2026-000002-EXTENDED-000000000034', date: '24 ноября 2026', status: 'ready', stage: 3, pickup, products: [iris, woods], subtotal: 9500, discount: 500, delivery: 150, total: 9150, paid: true },
  { number: 'DEMO-LDP-2026-000003', date: '18 ноября 2026', status: 'received', stage: 4, pickup, products: [amber], subtotal: 1800, discount: 0, delivery: 150, total: 1950, paid: true, completed: true },
]

export const orderStatuses = {
  paid: { label: 'Заказ оплачен', tone: 'progress' },
  prepared: { label: 'Заказ подготовлен', tone: 'progress' },
  transit: { label: 'Передан в доставку', tone: 'progress' },
  ready: { label: 'Готов к выдаче', tone: 'success' },
  received: { label: 'Заказ получен', tone: 'success' },
  pending: { label: 'Ожидает оплаты', tone: 'warning', note: 'Отслеживание доставки пока недоступно.' },
  cancelled: { label: 'Заказ отменён', tone: 'error', note: 'Для отменённого заказа этапы доставки скрыты.' },
  deliveryError: { label: 'Проблема с доставкой', tone: 'error', note: 'Доставка требует уточнения. Последний показанный этап может измениться.' },
  unknown: { label: 'Статус доставки уточняется', tone: 'neutral', note: 'Сейчас нет актуальных данных о доставке. Это не означает, что заказ отменён.' },
}

export const deliveryStages = ['paid', 'prepared', 'transit', 'ready', 'received']

export const detailExamples = {
  pending: { status: 'pending', stage: null, paid: false },
  cancelled: { status: 'cancelled', stage: null, paid: null },
  deliveryError: { status: 'deliveryError' },
  unknown: { status: 'unknown', stage: null },
}
