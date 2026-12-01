import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'

function PersonalSelection() {
  return (
    <section className="section-shell selection-wrapper" aria-labelledby="selection-title">
      <div className="personal-selection">
        <div className="selection-decoration" aria-hidden="true">✦</div>
        <div className="selection-copy">
          <p className="eyebrow">ПЕРСОНАЛЬНЫЙ ВЫБОР</p>
          <h2 id="selection-title">Не знаете, что выбрать?</h2>
          <p className="selection-description">Ответьте на два простых вопроса, и мы поможем найти ваш аромат.</p>
          <div className="selection-actions">
            <Link className="button selection-button" to="/perfume-finder">Подобрать аромат <Icon name="arrow" /></Link>
            <p>2 вопроса · Без регистрации</p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default PersonalSelection
