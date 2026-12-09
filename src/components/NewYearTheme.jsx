import { useEffect, useState } from 'react'
import './NewYearTheme.css'

const NEW_YEAR_THEME_ENABLED = true
const NEW_YEAR_THEME_END = Date.parse('2027-01-09T00:00:00+03:00')
const MAX_TIMEOUT = 2_147_483_647

const snowflakes = [
  [5, 17, -8, 2], [12, 21, -16, 2], [19, 15, -3, 3],
  [27, 24, -12, 2], [35, 18, -14, 2], [42, 22, -4, 3],
  [49, 16, -11, 2], [56, 20, -3, 2], [62, 18, -16, 3],
  [68, 23, -10, 2], [73, 16, -2, 2], [78, 20, -14, 3],
  [84, 16, -8, 2], [89, 22, -5, 3], [94, 19, -15, 2],
]

function isActive() {
  return NEW_YEAR_THEME_ENABLED && Date.now() < NEW_YEAR_THEME_END
}

export default function NewYearTheme({ placement }) {
  const [active, setActive] = useState(isActive)

  useEffect(() => {
    if (!active) return

    let timer
    function update() {
      window.clearTimeout(timer)
      const remaining = NEW_YEAR_THEME_END - Date.now()
      if (remaining <= 0) setActive(false)
      else timer = window.setTimeout(update, Math.min(remaining, MAX_TIMEOUT))
    }

    update()
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [active])

  if (!active) return null

  if (placement === 'logo') {
    return (
      <svg className="new-year-logo" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
        <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M3.5 10.6l4.1-1.1-1.1-4.1M17.5 18.6l-1.1-4.1 4.1-1.1M3.5 13.4l4.1 1.1-1.1 4.1M17.5 5.4l-1.1 4.1 4.1 1.1"
          stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  return (
    <>
      <div className="new-year-snow" aria-hidden="true">
        {snowflakes.map(([left, duration, delay, size]) => (
          <i key={left} style={{
            '--flake-left': `${left}%`,
            '--flake-duration': `${duration}s`,
            '--flake-delay': `${delay}s`,
            '--flake-size': `${size}px`,
          }} />
        ))}
      </div>
      <p className="new-year-greeting">С Новым годом!</p>
    </>
  )
}
