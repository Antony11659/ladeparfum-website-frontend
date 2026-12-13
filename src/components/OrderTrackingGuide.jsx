import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import Icon from './Icon.jsx'
import './OrderTrackingGuide.css'

const steps = [
  'Откройте приложение Ozon и выберите Ozon Доставка',
  'Перейдите в раздел „Заказы“',
  'Выберите вкладку „Получения“ и найдите своё отправление',
]

function TrackingStep({ number, instruction }) {
  const dialog = useRef(null)
  const src = `/tracking/step-${number}.webp`

  return (
    <li>
      <p><span aria-hidden="true">{number}</span>{instruction}</p>
      <button type="button" className="tracking-preview" aria-label={`Увеличить скриншот шага ${number}`}
        aria-haspopup="dialog" onClick={() => dialog.current.showModal()}>
        <img src={src} width="414" height="868" alt="" loading="lazy" />
        <span className="tracking-zoom">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="10" cy="10" r="7" /><path d="M15 15l6 6M10 6v8M6 10h8" />
          </svg>
          Увеличить
        </span>
      </button>
      <dialog ref={dialog} className="tracking-viewer" aria-label={`Шаг ${number}`}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current.close() }}>
        <button type="button" aria-label="Закрыть" onClick={() => dialog.current.close()}>×</button>
        <img src={src} alt={instruction} loading="lazy" />
      </dialog>
    </li>
  )
}

export default function OrderTrackingGuide() {
  const { hash } = useLocation()
  const guide = useRef(null)

  useEffect(() => {
    if (hash === '#tracking') {
      guide.current.focus({ preventScroll: true })
      guide.current.scrollIntoView()
    }
  }, [hash])

  return (
    <section className="tracking-guide" id="tracking" ref={guide} tabIndex={-1} aria-labelledby="tracking-title">
      <h2 id="tracking-title">Как отследить заказ?</h2>
      <p className="tracking-notice">
        <Icon name="info" />
        <span>Ваш заказ находится в разделе <strong>„Ozon Доставка“</strong>, а не в обычных заказах маркетплейса Ozon</span>
      </p>
      <ol>
        {steps.map((instruction, index) => (
          <TrackingStep key={instruction} number={index + 1} instruction={instruction} />
        ))}
      </ol>
    </section>
  )
}
