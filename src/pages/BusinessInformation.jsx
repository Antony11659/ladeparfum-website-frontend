import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PhysicalStore from '../components/PhysicalStore.jsx'
import { businessContacts, productDeclaration } from '../config/businessInformation.js'
import { aboutInformation, contactsInformation } from '../config/customerInformationNavigation.js'
import { CustomerInformationLayout, InformationCard } from './CustomerInformation.jsx'
import './BusinessInformation.css'

const declarationConfirmed = import.meta.env.VITE_PRODUCT_DECLARATION_CONFIRMED === 'true'

function CommunityPanel() {
  const { url, username } = businessContacts.telegramCommunity
  return (
    <section className="store-panel customer-info-card business-community">
      <h2><Icon name="gift" />Розыгрыши каждую неделю</h2>
      <p>Присоединяйтесь к нашему сообществу в Telegram. Новинки, специальные предложения и еженедельные розыгрыши парфюмерии!</p>
      <p className="business-contact-detail"><a href={url} target="_blank" rel="noopener noreferrer">{username}</a></p>
      <a className="store-button business-primary" href={url} target="_blank" rel="noopener noreferrer">Присоединиться к нам</a>
    </section>
  )
}

const contactCards = [
  { title: 'Telegram', icon: 'telegram', description: 'Оформление заказа и консультации', detail: businessContacts.telegramSupport.username, href: businessContacts.telegramSupport.url, external: true },
  { title: 'MAX', icon: 'support', description: 'Оформление заказа и консультации', detail: 'Написать администратору', href: businessContacts.maxSupport.url, external: true },
  { title: 'Телефон', icon: 'phone', description: 'Позвонить нам', detail: businessContacts.phone.display, href: `tel:${businessContacts.phone.number}` },
]

export function Contacts() {
  return (
    <CustomerInformationLayout title={contactsInformation.title} intro="Поможем подобрать аромат, оформить заказ и ответим на ваши вопросы.">
      <div className="business-contact-grid">
        {contactCards.map(({ title, icon, description, detail, href, external }) => (
          <a className="store-panel customer-info-card business-contact" key={title} href={href}
            target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}>
            <h2><Icon name={icon} />{title}</h2>
            <p>{description}</p>
            <span className="business-contact-detail">{detail}</span>
          </a>
        ))}
      </div>
      <PhysicalStore />
      <CommunityPanel />
      <InformationCard title="Уже оформили заказ?" icon="package">
        <p>Укажите номер заказа при обращении к администратору, если он у вас есть.</p>
      </InformationCard>
    </CustomerInformationLayout>
  )
}

function ProductDocumentation({ declaration, preview }) {
  const [message, setMessage] = useState('')

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(declaration.number)
      setMessage('Номер декларации скопирован.')
    } catch {
      setMessage('Не удалось скопировать номер. Выделите его и скопируйте вручную.')
    }
  }

  return (
    <section className="store-panel customer-info-card business-documentation" aria-labelledby="product-documentation-title">
      <h2 id="product-documentation-title"><Icon name="document" />Документы на продукцию</h2>
      {preview && <p className="store-status store-status--warning">Локальный макет. Запись в реестре ещё не подтверждена.</p>}
      <h3>Декларация о соответствии</h3>
      <dl><dt>Регистрационный номер</dt><dd>{declaration.number}</dd></dl>
      <div className="business-document-actions">
        <button className="store-button store-button--secondary" type="button" onClick={copyNumber}>Скопировать номер</button>
        <a className="store-button store-button--secondary" href={declaration.registryUrl}
          target="_blank" rel="noopener noreferrer">Проверить в реестре Росаккредитации</a>
      </div>
      <p role="status">{message}</p>
    </section>
  )
}

const aboutFeatures = [
  { icon: 'droplet', title: 'Парфюмерные композиции' },
  { icon: 'heart', title: 'Ручная работа' },
  { icon: 'catalog', title: 'Широкий ассортимент' },
  { icon: 'package', title: 'Форматы от 3 до 50 мл' },
]

export function About() {
  return (
    <CustomerInformationLayout title={aboutInformation.title} intro="La De Parfum — мир любимых ароматов, вдохновлённых мировой парфюмерией.">
      <p className="business-about-copy">Мы создаём парфюмерные композиции, которые помогают подчеркнуть вашу индивидуальность.</p>
      <div className="business-feature-grid">
        {aboutFeatures.map(({ title, icon }) => <InformationCard key={title} title={title} icon={icon} />)}
      </div>
      <Link className="store-button business-primary business-catalog" to="/catalog">Перейти в каталог</Link>
      <CommunityPanel />
      {(import.meta.env.DEV || declarationConfirmed) && <ProductDocumentation declaration={productDeclaration} preview={!declarationConfirmed} />}
    </CustomerInformationLayout>
  )
}
