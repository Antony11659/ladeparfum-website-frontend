import OrderTrackingGuide from '../components/OrderTrackingGuide.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { getWebsitePaymentStatus, WEBSITE_OZON_PAY_ENABLED } from '../services/websitePaymentsApi.js'
import { hasPaidPaymentReceipt, readPaymentReturnContext, recordPaidPaymentReturn } from '../services/paymentReturnContext.js'

import './PaymentResult.css'

const POLL_INTERVAL_MS = 3000
const POLL_LIMIT_MS = 120000
const retryableStatuses = new Set(['pending', 'processing', 'error'])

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

async function checkPayment(signal) {
  const context = readPaymentReturnContext()
  if (!context) return hasPaidPaymentReceipt() ? 'paid' : 'missing'
  try {
    const status = await getWebsitePaymentStatus(context, { signal })
    if (status === 'paid' && !signal.aborted) recordPaidPaymentReturn(context)
    return status
  } catch (error) {
    return [401, 403].includes(error.status) ? 'authorization' : 'error'
  }
}

export default function PaymentResult() {
  const [status, setStatus] = useState(WEBSITE_OZON_PAY_ENABLED ? 'checking' : 'disabled')
  const [checking, setChecking] = useState(false)
  const recheck = useRef(null)

  useEffect(() => {
    if (!WEBSITE_OZON_PAY_ENABLED) return
    const page = new AbortController()
    const polling = new AbortController()
    const deadline = performance.now() + POLL_LIMIT_MS
    let inFlight = false

    async function check(signal, manual = false) {
      if (inFlight || signal.aborted) return
      inFlight = true
      setChecking(true)
      if (manual) setStatus('checking')
      const result = await checkPayment(signal)
      inFlight = false
      if (page.signal.aborted) return
      setChecking(false)
      if (signal.aborted) {
        setStatus((current) => current === 'checking' ? 'error' : current)
        return
      }
      setStatus(result)
      if (!retryableStatuses.has(result)) stopPolling()
    }

    const interval = setInterval(() => {
      if (performance.now() >= deadline) stopPolling()
      else void check(polling.signal)
    }, POLL_INTERVAL_MS)
    const timeout = setTimeout(stopPolling, POLL_LIMIT_MS)

    function stopPolling() {
      clearInterval(interval)
      clearTimeout(timeout)
      polling.abort()
    }

    recheck.current = () => check(page.signal, true)
    // Let StrictMode dispose of its first effect before starting the request.
    queueMicrotask(() => { void check(polling.signal) })
    return () => {
      page.abort()
      stopPolling()
      recheck.current = null
    }
  }, [])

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
            <button className="store-button payment-result-primary" type="button" disabled={checking || status === 'checking'} onClick={() => recheck.current?.()}>
              Проверить статус оплаты
            </button>
          )}
          <Link className={`store-button ${canRetry ? 'store-button--secondary' : 'payment-result-primary'}`} to="/catalog">
            {status === 'paid' ? 'Продолжить покупки' : 'Перейти в каталог'}
          </Link>
        </div>
      </section>
      {status === 'paid' && <OrderTrackingGuide />}
    </main>
  )
}
