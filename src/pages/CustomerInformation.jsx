import OrderTrackingGuide from '../components/OrderTrackingGuide.jsx'
import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import {
  customerInformationNavigation, deliveryInformation, faqInformation,
} from '../config/customerInformationNavigation.js'
import './CustomerInformation.css'

export function CustomerInformationLayout({ title, intro, children }) {
  return (
    <main className="section-shell customer-info">
      <nav className="customer-info-breadcrumb" aria-label="Хлебные крошки">
        <Link to="/">Главная</Link><span aria-hidden="true">/</span><span aria-current="page">{title}</span>
      </nav>
      <nav className="store-panel customer-info-nav" aria-label="Покупателям">
        <h2>Покупателям</h2>
        <ul>
          {customerInformationNavigation.map(({ to, title: label, icon }) => (
            <li key={to}>
              <NavLink to={to} end><Icon name={icon} /><span>{label}</span></NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="customer-info-content">
        <header className="customer-info-heading">
          <h1>{title}</h1>
          {intro && <p>{intro}</p>}
        </header>
        {children}
      </div>
    </main>
  )
}

export function InformationCard({ title, icon, children }) {
  return (
    <section className="store-panel customer-info-card">
      <h2><Icon name={icon} />{title}</h2>
      {children}
    </section>
  )
}

export function DeliveryAndPayment() {
  return (
    <CustomerInformationLayout title={deliveryInformation.title} intro="Всё, что нужно знать об оформлении и получении заказа.">
      <InformationCard title="Доставка Ozon" icon="truck">
        <p>Получение заказов в доступных пунктах выдачи Ozon.</p>
        <p>Доступность доставки проверяется при оформлении заказа.</p>
      </InformationCard>
      <OrderTrackingGuide />
      <InformationCard title="Стоимость доставки" icon="location">
        <p>Стоимость доставки рассчитывается индивидуально при оформлении заказа и отображается перед оплатой.</p>
      </InformationCard>
      <InformationCard title="Как оформить заказ" icon="bag">
        <ol className="customer-info-steps">
          <li>Выберите аромат и объём флакона.</li>
          <li>Добавьте товары в корзину.</li>
          <li>Укажите контактные данные и пункт выдачи Ozon.</li>
          <li>Проверьте итоговую стоимость и оплатите заказ при доступности онлайн-оплаты.</li>
        </ol>
      </InformationCard>
      <InformationCard title="Оплата заказа" icon="shield">
        <p>Если онлайн-оплата доступна, вы будете перенаправлены на страницу Ozon Pay.</p>
        <p>В сумму к оплате входят стоимость товаров с учётом применённых скидок и рассчитанная стоимость доставки.</p>
      </InformationCard>
    </CustomerInformationLayout>
  )
}

const questions = [
  ['Как оформить заказ?', 'Выберите аромат и объём флакона, добавьте товар в корзину и перейдите к оформлению заказа.'],
  ['Нужно ли регистрироваться?', 'Нет. Вы можете оформить заказ без регистрации.'],
  ['Как узнать стоимость доставки?', 'Доступность и стоимость доставки рассчитываются при оформлении заказа.'],
  ['Как оплатить заказ?', 'При доступности онлайн-оплаты вы будете перенаправлены на страницу Ozon Pay.'],
  ['Как применить промокод?', 'Введите промокод в корзине или при оформлении заказа. Если промокод действителен, скидка будет учтена при расчёте стоимости заказа.'],
  ['Это оригинальная парфюмерия?', 'La De Parfum — самостоятельный продукт, вдохновлённый известными ароматами. Не является оригинальной продукцией указанных брендов.'],
  ['Какой объём флакона можно выбрать?', 'Доступные объёмы указаны на странице каждого аромата.'],
  ['Можно ли сохранить понравившийся аромат?', 'Да. Нажмите на значок сердца, чтобы добавить аромат в избранное. Избранное доступно без регистрации и сохраняется в вашем браузере.'],
  ['Что делать, если статус оплаты неизвестен?', 'Не оплачивайте заказ повторно до уточнения статуса предыдущего платежа. Если на странице результата доступна проверка статуса, воспользуйтесь ею.'],
]

function FaqItem({ question, answer, id }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="store-panel customer-faq-item">
      <h2>
        <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded((open) => !open)}>
          <span>{question}</span><Icon name={expanded ? 'minus' : 'plus'} />
        </button>
      </h2>
      <p id={id} hidden={!expanded}>{answer}</p>
    </div>
  )
}

export function Faq() {
  return (
    <CustomerInformationLayout title={faqInformation.title} intro="Ответы на популярные вопросы покупателей La De Parfum.">
      <div className="customer-faq">
        {questions.map(([question, answer], index) => (
          <FaqItem key={question} question={question} answer={answer} id={`faq-answer-${index + 1}`} />
        ))}
      </div>
    </CustomerInformationLayout>
  )
}
