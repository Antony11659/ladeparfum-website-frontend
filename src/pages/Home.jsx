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
