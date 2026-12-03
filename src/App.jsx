import { BrowserRouter, Routes, Route } from 'react-router-dom'
import ProductDetails from './pages/ProductDetails.jsx'
import Cart from './pages/Cart.jsx'
import Checkout from './pages/Checkout.jsx'
import PaymentResult from './pages/PaymentResult.jsx'
import Catalog from './pages/Catalog.jsx'
import { DeliveryAndPayment, Faq } from './pages/CustomerInformation.jsx'
import { About, Contacts } from './pages/BusinessInformation.jsx'
import { aboutInformation, contactsInformation, deliveryInformation, faqInformation } from './config/customerInformationNavigation.js'
import Profile, { PersonalDetails, PhoneAuth } from './pages/Profile.jsx'
import OrderPreview from './pages/orderPreview/OrderPreview.jsx'
import CustomerSessionProvider from './context/CustomerSessionProvider.jsx'
import Header from './components/Header.jsx'
import Favorites from './pages/Favorites.jsx'
import PerfumeFinder from './pages/PerfumeFinder.jsx'
import Home from './pages/Home.jsx'
import Footer from './components/Footer.jsx'
import BottomNavigation from './components/BottomNavigation.jsx'
import './App.css'
import './Storefront.css'

function Storefront() {
  return (
    <BrowserRouter>
      <Header />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/favorites" element={<Favorites />} />
        <Route path="/perfume-finder" element={<PerfumeFinder />} />
        <Route path="/profile">
          <Route index element={<Profile />} />
          <Route path="details" element={<PersonalDetails />} />
          <Route path="login" element={<PhoneAuth />} />
          <Route path="orders" element={<OrderPreview />} />
          <Route path="orders/:orderId" element={<OrderPreview />} />
        </Route>
        <Route path={deliveryInformation.to} element={<DeliveryAndPayment />} />
        <Route path={faqInformation.to} element={<Faq />} />
        <Route path={contactsInformation.to} element={<Contacts />} />
        <Route path={aboutInformation.to} element={<About />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/product/:id" element={<ProductDetails />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/payment-success" element={<PaymentResult />} />
        <Route path="/payment-failed" element={<PaymentResult />} />
      </Routes>
      <Footer />
      <BottomNavigation />
    </BrowserRouter>
  )
}

export default function App() {
  return <CustomerSessionProvider><Storefront /></CustomerSessionProvider>
}
