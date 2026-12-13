import { Link } from 'react-router-dom'
import { deliveryInformation } from '../config/customerInformationNavigation.js'
import Icon from '../components/Icon.jsx'
import HeroSection from '../sections/HeroSection.jsx'
import BestsellersSection from '../sections/BestsellersSection.jsx'
import PersonalSelection from '../sections/PersonalSelection.jsx'
import CategoriesSection from '../sections/CategoriesSection.jsx'
import ServiceBenefits from '../sections/ServiceBenefits.jsx'
import AboutSection from '../sections/AboutSection.jsx'
import PhysicalStore from '../components/PhysicalStore.jsx'

function Home() {
  return (
    <main className="home" lang="ru">
      <HeroSection />
      <Link className="section-shell tracking-link" to={`${deliveryInformation.to}#tracking`}>
        <Icon name="package" />Как отследить заказ?<Icon name="arrow" />
      </Link>
      <CategoriesSection />
      <ServiceBenefits />
      <BestsellersSection />
      <PersonalSelection />
      <AboutSection />
      <PhysicalStore homepage />
    </main>
  )
}

export default Home
