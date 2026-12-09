import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import NewYearTheme from '../components/NewYearTheme.jsx'

const artworkBase = 'https://s3.twcstorage.ru/60e59c86-e238-400b-be10-27c6edd6d9e1/LaDeParfum/Main%20Page/'
const desktopArtwork = `${artworkBase}main-hero-desktop.png`
const mobileArtwork = `${artworkBase}mobile-hero.png`

function HeroSection() {
  const [artworkFailed, setArtworkFailed] = useState(false)
  return (
    <section className="hero section-shell" aria-labelledby="hero-title">
      <picture className="hero-art" aria-hidden="true" hidden={artworkFailed}>
        <source media="(min-width: 768px)" srcSet={desktopArtwork} />
        <img
          src={mobileArtwork}
          alt=""
          fetchPriority="high"
          onLoad={() => setArtworkFailed(false)}
          onError={() => setArtworkFailed(true)}
        />
      </picture>
      <NewYearTheme placement="hero" />
      <div className="hero-copy">
        <p className="eyebrow">LA DE PARFUM COLLECTION</p>
        <h1 id="hero-title">Твой аромат.<br />Твой характер.</h1>
        <p className="hero-description">Откройте мир селективной парфюмерии.</p>
        <Link className="button" to="/catalog">Выбрать аромат <Icon name="arrow" /></Link>
      </div>
    </section>
  )
}

export default HeroSection
