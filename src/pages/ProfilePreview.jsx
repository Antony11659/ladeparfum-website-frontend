import { Link, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { ProfileAccount } from './Profile.jsx'
import OrderPreview from './orderPreview/OrderPreview.jsx'

const previewLinks = [
  { path: '/profile/login', title: 'Вход по телефону' },
  { path: '/profile/preview/sms', title: 'Код из СМС' },
  { path: '/profile/preview/personal', title: 'Личные данные' },
  { path: '/profile/preview/orders', title: 'Мои заказы' },
  { path: '/profile/preview/orders?filter=active', title: 'Активные заказы' },
  { path: '/profile/preview/orders?filter=completed', title: 'Завершённые заказы' },
  { path: '/profile/preview/orders?state=empty', title: 'Пустая история заказов' },
  { path: '/profile/preview/orders?state=loading', title: 'Загрузка заказов' },
  { path: '/profile/preview/orders?state=error', title: 'Ошибка загрузки заказов' },
  { path: '/profile/preview/order-details', title: 'Заказ в доставке' },
  { path: '/profile/preview/order-details?order=2', title: 'Несколько товаров · Готов к выдаче' },
  { path: '/profile/preview/order-details?order=3', title: 'Заказ получен' },
  { path: '/profile/preview/order-details?state=paid', title: 'Заказ оплачен' },
  { path: '/profile/preview/order-details?state=prepared', title: 'Заказ подготовлен' },
  { path: '/profile/preview/order-details?state=pending', title: 'Ожидает оплаты' },
  { path: '/profile/preview/order-details?state=cancelled', title: 'Заказ отменён' },
  { path: '/profile/preview/order-details?state=deliveryError', title: 'Проблема с доставкой' },
  { path: '/profile/preview/order-details?state=unknown', title: 'Статус доставки уточняется' },
  { path: '/profile/preview/order-details?state=error', title: 'Заказ недоступен' },
  { path: '/profile/preview/addresses', title: 'Адреса доставки' },
  { path: '/profile/preview/account', title: 'Профиль после входа' },
]

const codeStates = {
  invalid: { label: 'Неверный код', message: 'Неверный код. Проверьте цифры.', tone: 'error' },
  expired: { label: 'Код просрочен', message: 'Срок действия кода истёк.', tone: 'warning' },
  pending: { label: 'Проверка', message: 'Проверяем код…', tone: 'loading' },
}

function SmsPreview() {
  const [params] = useSearchParams()
  const state = params.get('state')
  const feedback = Object.hasOwn(codeStates, state) ? codeStates[state] : null

  return (
    <section className="store-panel profile-screen">
      <span className="profile-icon"><Icon name="phone" /></span>
      <h1>Введите код из СМС</h1>
      <p className="profile-secondary">Так будет выглядеть ввод кода для номера +7 ••• •••-••-••.</p>
      <fieldset className="profile-code">
        <legend>Код подтверждения</legend>
        <div>
          {Array.from({ length: 6 }, (_, index) => (
            <input key={index} className="store-field" type="text" inputMode="numeric" placeholder="–"
              aria-label={`Цифра ${index + 1} из 6`} aria-invalid={state === 'invalid' || undefined} disabled />
          ))}
        </div>
      </fieldset>
      {feedback && <p className={`store-status store-status--${feedback.tone}`} role="status">{feedback.message}</p>}
      <button className="store-button profile-primary" type="button" disabled>Подтвердить</button>
      <div className="profile-preview-actions">
        <button className="store-button store-button--secondary" type="button" disabled>Отправить код повторно</button>
        <Link to="/profile/login">Изменить номер телефона</Link>
      </div>
      <nav className="profile-preview-actions" aria-label="Состояния макета">
        <Link to="/profile/preview/sms" aria-current={!feedback ? 'page' : undefined}>Исходное</Link>
        {Object.entries(codeStates).map(([key, { label }]) => (
          <Link key={key} to={`?state=${key}`} aria-current={state === key ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
    </section>
  )
}

function PersonalPreview() {
  return (
    <section className="store-panel profile-screen">
      <h1>Личные данные</h1>
      <p className="profile-secondary">Редактирование профиля станет доступно после запуска входа.</p>
      <div className="profile-fields">
        {[
          ['Имя', 'text', 'Имя'],
          ['Фамилия', 'text', 'Фамилия'],
          ['Номер телефона', 'tel', '+7 (___) ___-__-__'],
          ['Электронная почта', 'email', 'name@example.ru'],
        ].map(([label, type, placeholder]) => (
          <label key={label} className="profile-field">
            <span>{label}</span>
            <input className="store-field" type={type} placeholder={placeholder} disabled />
          </label>
        ))}
      </div>
      <button className="store-button profile-primary" type="button" disabled>Сохранить изменения</button>
    </section>
  )
}

function GuestPreview({ icon, title, message }) {
  return (
    <section className="store-panel profile-screen">
      <span className="profile-icon"><Icon name={icon} /></span>
      <h1>{title}</h1>
      <p className="profile-secondary">{message}</p>
    </section>
  )
}

const screens = {
  sms: <SmsPreview />,
  personal: <PersonalPreview />,
  addresses: <GuestPreview icon="location" title="Адреса доставки" message="Сохранённые адреса станут доступны после запуска входа в аккаунт." />,
  account: <><h1>Личный кабинет</h1><ProfileAccount customer={{ name: 'Анна Иванова', maskedPhone: '+7 ••• •••-12-34' }} /></>,
}

export default function ProfilePreview() {
  const { screen } = useParams()
  if (screen === 'orders' || screen === 'order-details') return <OrderPreview showDetails={screen === 'order-details'} />
  const content = Object.hasOwn(screens, screen) ? screens[screen] : null

  return (
    <main className="section-shell profile">
      <Link className="profile-back" to={content ? '/profile/preview' : '/profile'}>← {content ? 'К списку макетов' : 'В личный кабинет'}</Link>
      <p className="store-status store-status--warning">Макет для просмотра. Вход и сохранение данных недоступны.</p>
      {content || <section className="store-panel profile-screen">
        <h1>Макеты личного кабинета</h1>
        <nav className="profile-preview-index" aria-label="Макеты">
          {previewLinks.map(({ path, title }) => <Link key={path} to={path}>{title}</Link>)}
        </nav>
      </section>}
    </main>
  )
}
