import { useEffect, useRef, useState } from 'react'

export default function ManualOrderPanel({ message, method, onClose, isPromoTransitioning }) {
  const [copyResult, setCopyResult] = useState(null)
  const heading = useRef(null)

  useEffect(() => { heading.current?.focus() }, [])

  async function copy() {
    if (isPromoTransitioning()) return
    try {
      await navigator.clipboard.writeText(message)
      setCopyResult({ message, text: 'Заказ скопирован' })
    } catch {
      setCopyResult({ message, text: 'Не удалось скопировать автоматически. Выделите и скопируйте текст заказа вручную.' })
    }
  }

  return (
    <section className="cart-manual-panel" aria-labelledby="cart-manual-title">
      <h3 id="cart-manual-title" tabIndex={-1} ref={heading}>Ваш заказ готов к отправке</h3>
      <p>Скопируйте состав заказа и отправьте его администратору.</p>
      <pre className="cart-manual-message" tabIndex={0} aria-label="Состав заказа">{message}</pre>
      <div className="cart-manual-actions">
        <button className="store-button store-button--secondary" type="button" onClick={copy}>Скопировать заказ</button>
        <a className="store-button store-button--secondary" href={method.href} target="_blank" rel="noopener noreferrer"
          onClick={(event) => { if (isPromoTransitioning()) event.preventDefault() }}>
          Открыть {method.title}
        </a>
        <button className="cart-text-button" type="button" onClick={onClose}>Закрыть</button>
      </div>
      <p role="status">{copyResult?.message === message ? copyResult.text : ''}</p>
    </section>
  )
}
