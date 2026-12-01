import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { fragranceDirections } from '../config/fragranceFamilies.js'
import { fetchPerfumes } from '../services/perfumeApi.js'
import { recommendPerfumes } from '../services/perfumeRecommendations.js'
import './PerfumeFinder.css'

const questions = [
  { field: 'gender', label: 'Для кого вы выбираете аромат?', options: [
    ['W', 'Для женщины'], ['M', 'Для мужчины'], ['U', 'Унисекс'], ['any', 'Не имеет значения'],
  ] },
  { field: 'direction', label: 'Какие ароматы вам нравятся?', options: Object.entries(fragranceDirections) },
]

function FinderResults({ answers }) {
  const [result, setResult] = useState({ status: 'loading' })
  const [request, setRequest] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchPerfumes({ signal: controller.signal }).then((perfumes) => {
      if (!controller.signal.aborted) {
        setResult({ status: 'ready', perfumes: recommendPerfumes(perfumes, answers) })
      }
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ status: 'error' })
    })
    return () => controller.abort()
  }, [answers, request])

  if (result.status === 'loading') return <p role="status">Подбираем ароматы…</p>
  if (result.status === 'error') return (
    <div role="alert">
      <p>Не удалось загрузить ароматы.</p>
      <button className="store-button" type="button" onClick={() => {
        setResult({ status: 'loading' })
        setRequest((value) => value + 1)
      }}>Повторить</button>
    </div>
  )
  if (!result.perfumes.length) return <p role="status">По вашим ответам ароматы не найдены. Попробуйте изменить ответы.</p>

  return (
    <div className="catalog-grid">
      {result.perfumes.map((perfume) => (
        <ProductCard key={perfume.id} id={perfume.id}
          presentation="catalog" brand={perfume.brand} name={perfume.name} imageUrl={perfume.imageUrl} />
      ))}
    </div>
  )
}

export default function PerfumeFinder() {
  const [answers, setAnswers] = useState({ gender: '', direction: '' })
  const [step, setStep] = useState(0)
  const heading = useRef(null)
  const question = questions[step]

  useEffect(() => {
    heading.current.focus()
  }, [step])

  return (
    <main className="section-shell perfume-finder" lang="ru">
      <h1>Подбор аромата</h1>
      {question ? (
        <form className="perfume-finder-panel" onSubmit={(event) => {
          event.preventDefault()
          if (answers[question.field]) setStep(step + 1)
        }}>
          <p className="perfume-finder-progress">Вопрос {step + 1} из {questions.length}</p>
          <h2 id="finder-question" tabIndex={-1} ref={heading}>{question.label}</h2>
          <div className="perfume-finder-options" role="radiogroup" aria-labelledby="finder-question">
            {question.options.map(([value, label]) => (
              <label key={value}>
                <input type="radio" name={question.field} value={value}
                  checked={answers[question.field] === value}
                  onChange={() => setAnswers({ ...answers, [question.field]: value })} />
                {label}
              </label>
            ))}
          </div>
          <div className="perfume-finder-actions">
            {step > 0 && <button className="store-button store-button--secondary" type="button" onClick={() => setStep(step - 1)}>Назад</button>}
            <button className="store-button" type="submit" disabled={!answers[question.field]}>
              {step === 0 ? 'Далее' : 'Показать ароматы'}
            </button>
          </div>
        </form>
      ) : (
        <section className="perfume-finder-panel" aria-labelledby="finder-results">
          <h2 id="finder-results" tabIndex={-1} ref={heading}>Рекомендации для вас</h2>
          {answers.direction !== 'discovery' && <p>{fragranceDirections[answers.direction]}</p>}
          <FinderResults answers={answers} />
          <div className="perfume-finder-actions">
            <button className="store-button" type="button" onClick={() => setStep(0)}>Изменить ответы</button>
            <Link className="store-button store-button--secondary" to="/catalog">Перейти в каталог</Link>
          </div>
        </section>
      )}
    </main>
  )
}
