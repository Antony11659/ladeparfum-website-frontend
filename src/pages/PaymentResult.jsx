import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { getWebsitePaymentStatus, WEBSITE_OZON_PAY_ENABLED } from '../services/websitePaymentsApi.js'
import { clearPaymentReturnContext, readPaymentReturnContext } from '../services/paymentReturnContext.js'

import './PaymentResult.css'

const presentations = {
  checking: {
    title: 'Проверяем оплату…',
    description: 'Запрашиваем текущий статус платежа.',
    icon: 'clock',
    tone: 'neutral',
  },
  disabled: {
    title: 'Проверка оплаты пока недоступна',
    description: 'Сейчас получить информацию об оплате через сайт невозможно.',
  },
  missing: {
    title: 'Не удалось проверить оплату',
    description: 'Откройте страницу в той же вкладке, где была подготовлена оплата. Срок проверки мог истечь.',
  },
  authorization: {
    title: 'Не удалось проверить оплату',
    description: 'Срок проверки мог истечь. Сейчас получить информацию об оплате в этой вкладке невозможно.',
  },
  error: {
    title: 'Статус оплаты недоступен',
    description: 'Не удалось получить информацию об оплате. Это не означает, что платёж не прошёл.',
  },
  paid: {
    title: 'Заказ оплачен!',
    description: 'Спасибо за покупку в La De Parfum.',
    icon: 'check',
    tone: 'success',
  },
  pending: {
    title: 'Платёж обрабатывается',
    description: 'Ожидаем подтверждение оплаты. Не оплачивайте заказ повторно.',
    icon: 'clock',
    tone: 'warning',
  },
  processing: {
    title: 'Платёж обрабатывается',
    description: 'Подготовка платежа ещё продолжается. Проверьте статус позже.',
    icon: 'clock',
    tone: 'warning',
  },
  recovery_required: {
    title: 'Статус оплаты недоступен',
    description: 'Для проверки платежа нужно больше времени. Проверьте статус позже.',
  },
  unavailable: {
    title: 'Оплата не завершена',
    description: 'Платёж отменён, истёк или был возвращён. Точная причина в статусе не указана.',
    icon: 'info',
    tone: 'error',
  },
  not_started: {
    title: 'Оплата ещё не начата',
    description: 'По данным сервиса, платёж для заказа ещё не был подготовлен.',
  },
}

async function checkPayment() {
  const context = readPaymentReturnContext()
  if (!context) return 'missing'
  try {
    const status = await getWebsitePaymentStatus(context)
    if (status === 'paid') clearPaymentReturnContext(context)
    return status
  } catch (error) {
    return [401, 403].includes(error.status) ? 'authorization' : 'error'
  }
}

export default function PaymentResult() {
  const [status, setStatus] = useState(WEBSITE_OZON_PAY_ENABLED ? 'checking' : 'disabled')
  const [attempt, setAttempt] = useState(0)
  const request = useRef(null)

  useEffect(() => {
    if (!WEBSITE_OZON_PAY_ENABLED) return
    // Reuse the initial request when StrictMode replays the effect.
    request.current ??= checkPayment()
    let active = true
    request.current.then((result) => { if (active) setStatus(result) })
    return () => { active = false }
  }, [attempt])

  function retry() {
    if (!request.current || status === 'checking') return
    request.current = null
    setStatus('checking')
    setAttempt(attempt + 1)
  }

  const canRetry = !['paid', 'disabled', 'missing', 'authorization'].includes(status)
  const { title, description, icon = 'info', tone = 'neutral' } = presentations[status]

  return (
    <main className="payment-result section-shell" lang="ru">
      <section className="store-panel payment-result-card" aria-labelledby="payment-result-title">
        <div className="payment-result-status" role="status">
          <span className={`payment-result-icon payment-result-icon--${tone}`}><Icon name={icon} /></span>
          <h1 id="payment-result-title">{title}</h1>
          <p>{description}</p>
        </div>

        {status === 'paid' && (
          <div className="payment-result-next">
            <h2>Что дальше?</h2>
            <p>Оплата подтверждена. Следующий этап — подготовка заказа к доставке.</p>
          </div>
        )}
        {status === 'unavailable' && (
          <p className="payment-result-next">Если деньги были списаны, не оплачивайте заказ повторно до уточнения статуса.</p>
        )}

        <p className="payment-result-provider"><Icon name="shield" /> {status === 'paid' ? 'Способ оплаты: Ozon Pay' : 'Ozon Pay'}</p>
        <div className="payment-result-actions">
          {canRetry && (
            <button className="store-button payment-result-primary" type="button" disabled={status === 'checking'} onClick={retry}>
              Проверить статус оплаты
            </button>
          )}
          <Link className={`store-button ${canRetry ? 'store-button--secondary' : 'payment-result-primary'}`} to="/catalog">
            {status === 'paid' ? 'Продолжить покупки' : 'Перейти в каталог'}
          </Link>
        </div>
      </section>
    </main>
  )
}
