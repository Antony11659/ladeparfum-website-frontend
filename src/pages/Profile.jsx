import { Link } from 'react-router-dom'
import { contactsInformation, deliveryInformation, faqInformation } from '../config/customerInformationNavigation.js'
import Icon from '../components/Icon.jsx'
import { useFavorites } from '../context/favoritesContext.js'
import './Profile.css'

const accountItems = [
  { icon: 'package', title: 'Мои заказы', description: 'История и статус заказов' },
  { icon: 'heart', title: 'Избранное', description: 'Ваши любимые ароматы', to: '/favorites' },
  { icon: 'user', title: 'Личные данные', description: 'Управление профилем' },
  { icon: 'location', title: 'Адреса доставки', description: 'Сохранённые адреса' },
]

const returnsItem = { icon: 'package', title: 'Возврат и обмен' }
const supportItem = { icon: 'support', title: 'Служба поддержки' }
const publicSupportItems = [deliveryInformation, faqInformation, returnsItem, { ...supportItem, to: contactsInformation.to }]
const previewSupportItems = [{ icon: 'truck', title: 'Доставка и оплата' }, returnsItem, supportItem]

function ProfileRows({ title, items, favoritesCount }) {
  return (
    <section className="store-panel profile-rows">
      <h2>{title}</h2>
      <ul>
        {items.map(({ icon, title: label, description, to }) => {
          const content = <>
            <Icon name={icon} />
            <span className="profile-row-copy">
              <span>{label}</span>
              {description && <span className="profile-secondary">{description}</span>}
            </span>
          </>
          return (
            <li key={label}>
              {to ? (
                <Link className="profile-row" to={to}>
                  {content}
                  {favoritesCount > 0 && <span className="profile-count" aria-label={`Сохранено ароматов: ${favoritesCount}`}>{favoritesCount > 99 ? '99+' : favoritesCount}</span>}
                  <Icon name="chevron" />
                </Link>
              ) : <div className="profile-row">{content}<span className="profile-soon">Скоро</span></div>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function ProfileAccount({ customer }) {
  const { favoritesCount } = useFavorites()

  return (
    <>
      <section className="store-panel profile-account">
        <span className="profile-icon"><Icon name="user" /></span>
        <div>
          <h2>{customer ? customer.name : 'Войдите в аккаунт'}</h2>
          <p className="profile-secondary">{customer ? customer.maskedPhone : 'Ваши заказы и любимые ароматы'}</p>
        </div>
        {customer
          ? <button className="store-button store-button--secondary" type="button" disabled>Выйти из аккаунта</button>
          : <Link className="store-button profile-primary" to="/profile/login">Войти или зарегистрироваться</Link>}
      </section>
      <ProfileRows title="Аккаунт" items={accountItems} favoritesCount={favoritesCount} />
      <ProfileRows title="Помощь" items={customer ? previewSupportItems : publicSupportItems} />
    </>
  )
}

export function PhoneLogin() {
  return (
    <main className="section-shell profile">
      <Link className="profile-back" to="/profile">← В личный кабинет</Link>
      <section className="store-panel profile-screen">
        <span className="profile-icon"><Icon name="phone" /></span>
        <h1>Вход в личный кабинет</h1>
        <p className="profile-secondary">Когда вход станет доступен, мы отправим код подтверждения по СМС на ваш номер.</p>
        <p className="store-status store-status--warning">Вход пока недоступен.</p>
        <label className="profile-field">
          <span>Номер телефона</span>
          <input className="store-field" type="tel" placeholder="+7 (___) ___-__-__" disabled />
        </label>
        <button className="store-button profile-primary" type="button" disabled>Получить код</button>
        <p className="profile-secondary profile-consent">Информация об обработке персональных данных появится перед запуском входа.</p>
      </section>
    </main>
  )
}

export default function Profile() {
  return (
    <main className="section-shell profile">
      <h1>Личный кабинет</h1>
      <ProfileAccount />
    </main>
  )
}
