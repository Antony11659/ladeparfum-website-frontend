import Icon from '../components/Icon.jsx'

const benefits = [
  { icon: 'truck', label: 'Доставка Ozon' },
  { icon: 'shield', label: 'Безопасная оплата' },
  { icon: 'droplet', label: 'От 1 до 50 мл' },
]

function ServiceBenefits() {
  return (
    <ul className="section-shell service-benefits" aria-label="Преимущества магазина">
      {benefits.map(({ icon, label }) => (
        <li key={icon}><Icon name={icon} /><span>{label}</span></li>
      ))}
    </ul>
  )
}

export default ServiceBenefits
