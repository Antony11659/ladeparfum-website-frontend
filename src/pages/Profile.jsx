import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { contactsInformation, deliveryInformation, faqInformation } from '../config/customerInformationNavigation.js'
import Icon from '../components/Icon.jsx'
import { useFavorites } from '../context/favoritesContext.js'
import { useCustomerSession } from '../context/customerSessionContext.js'
import { authErrorMessage } from '../services/websiteAuthApi.js'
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


export function PhoneAuth() {
  const [params] = useSearchParams()
  const register = params.get('mode') === 'register'
  return <PhoneAuthForm key={register ? 'register' : 'login'} register={register} />
}

function PhoneAuthForm({ register }) {
  const { state, pending, authenticate } = useCustomerSession()
  const [error, setError] = useState('')
  const [registered, setRegistered] = useState(false)
  const busy = pending || state === 'checking'

  if (state === 'authenticated') return <Navigate to="/profile" replace />

  async function submit(event) {
    event.preventDefault()
    if (busy || registered) return

    const form = event.currentTarget
    const values = new FormData(form)
    const phone = values.get('phone').trim()
    const pin = values.get('pin')
    if (!/^\+?[0-9 ()-]+$/.test(phone) || !/^7[0-9]{10}$/.test(phone.replace(/[^0-9]/g, ''))) {
      setError('Введите номер телефона в формате +7 и 10 цифр.')
      return
    }
    if (!/^[0-9]{6}$/.test(pin)) {
      setError('Введите PIN-код из шести цифр.')
      return
    }

    setError('')
    form.elements.namedItem('pin').value = ''
    const result = await authenticate({ phone, pin }, register)
    if (result?.error) {
      setRegistered(result.registered)
      setError(authErrorMessage(result.error))
    }
  }

  return (
    <main className="section-shell profile">
      <Link className="profile-back" to="/profile">← В личный кабинет</Link>
      <form className="store-panel profile-screen" onSubmit={submit} aria-busy={busy}>
        <span className="profile-icon"><Icon name="phone" /></span>
        <h1>{register ? 'Создание аккаунта' : 'Вход в личный кабинет'}</h1>
        {error && <p className="store-status store-status--warning" role="alert">
          {registered && 'Запрос на регистрацию принят. Для входа используйте форму входа. '}{error}
        </p>}
        {state === 'checking' && <p className="profile-secondary" role="status">Проверяем сессию…</p>}
        <label className="profile-field">
          <span>Номер телефона</span>
          <input className="store-field" name="phone" type="tel" autoComplete="tel"
            placeholder="+7 (___) ___-__-__" maxLength={32} required disabled={busy || registered}
            onInvalid={(event) => {
              event.preventDefault()
              setError('Введите номер телефона в формате +7 и 10 цифр.')
            }} />
        </label>
        <label className="profile-field">
          <span>Шестизначный PIN-код</span>
          <input className="store-field" name="pin" type="password" inputMode="numeric"
            autoComplete={register ? 'new-password' : 'current-password'}
            minLength={6} maxLength={6} pattern="[0-9]{6}" required disabled={busy || registered}
            onInvalid={(event) => {
              event.preventDefault()
              setError('Введите PIN-код из шести цифр.')
            }} />
        </label>
        <button className="store-button profile-primary" type="submit" disabled={busy || registered}>
          {pending ? 'Подождите…' : register ? 'Создать аккаунт' : 'Войти'}
        </button>
        <div className="profile-auth-links">
          {register
            ? <Link to="/profile/login">Уже есть аккаунт? Войти</Link>
            : <Link to="/profile/login?mode=register">Создать аккаунт</Link>}
          {!register && <Link to={contactsInformation.to}>Забыли PIN-код?</Link>}
        </div>
      </form>
    </main>
  )
}

export default function Profile() {
  const { favoritesCount } = useFavorites()
  const { state, persisted, pending, logout, retrySession } = useCustomerSession()
  const [logoutError, setLogoutError] = useState('')
  const authenticated = state === 'authenticated'

  async function signOut() {
    setLogoutError('')
    try {
      await logout()
    } catch (error) {
      setLogoutError(error.status === 401
        ? 'Не удалось завершить сеанс. Обновите страницу и попробуйте снова.'
        : authErrorMessage(error))
    }
  }

  const accountTitle = {
    authenticated: 'Вы вошли в аккаунт',
    checking: 'Проверяем сессию…',
    unverified: 'Не удалось проверить сессию',
    signedOut: 'Войдите в аккаунт',
  }[state]

  return (
    <main className="section-shell profile">
      <h1>Личный кабинет</h1>
      <section className="store-panel profile-account">
        <span className="profile-icon"><Icon name="user" /></span>
        <div>
          <h2>{accountTitle}</h2>
          {state === 'signedOut' && <p className="profile-secondary">Ваши заказы и любимые ароматы</p>}
          {state === 'unverified' && <p className="profile-secondary">Попробуйте проверить сессию ещё раз.</p>}
        </div>
        {authenticated && (
          <button className="store-button store-button--secondary" type="button" onClick={signOut} disabled={pending}>
            {pending ? 'Выходим…' : 'Выйти из аккаунта'}
          </button>
        )}
        {state === 'unverified' && (
          <button className="store-button profile-primary" type="button" onClick={retrySession} disabled={pending}>
            Проверить снова
          </button>
        )}
        {state === 'signedOut' && <Link className="store-button profile-primary" to="/profile/login">Войти или зарегистрироваться</Link>}
        {authenticated && persisted === false && <p className="profile-account-status store-status store-status--warning" role="status">
          Браузер не сохранил сессию. После закрытия страницы потребуется войти снова.
        </p>}
        {logoutError && <p className="profile-account-status store-status store-status--warning" role="alert">{logoutError}</p>}
      </section>
      <ProfileRows title="Аккаунт" items={accountItems} favoritesCount={favoritesCount} />
      <ProfileRows title="Помощь" items={publicSupportItems} />
    </main>
  )
}
