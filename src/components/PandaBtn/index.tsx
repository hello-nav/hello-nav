import { useTheme } from '../../hooks'
import './index.less'

interface PandaBtnProps {
  onClick?: (event: React.SyntheticEvent) => void
}

const SWITCHING_CLASS_NAME = 'theme--switching'
let switchingFrame: number | undefined

function pauseThemeTransitions() {
  const pageClassList = document.documentElement.classList
  pageClassList.add(SWITCHING_CLASS_NAME)

  if (switchingFrame !== undefined) {
    window.cancelAnimationFrame(switchingFrame)
  }

  // Keep the guard class through one paint so theme variables update without
  // starting thousands of card transitions, then restore hover animations.
  switchingFrame = window.requestAnimationFrame(() => {
    switchingFrame = window.requestAnimationFrame(() => {
      pageClassList.remove(SWITCHING_CLASS_NAME)
      switchingFrame = undefined
    })
  })
}

function applyTheme() {
  const root = document.documentElement
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
  root.dataset.theme = theme
  try {
    window.localStorage.setItem('__THEME__', theme)
  } catch (_) {
    // The current theme still applies when storage is unavailable.
  }
  const themeMeta = document.querySelector('meta[name="theme-color"]')
  themeMeta?.setAttribute('content', theme === 'dark' ? 'rgba(45, 46, 48, 0.9)' : '#f6f7f9')
}

function toggleTheme() {
  const updateTheme = () => {
    pauseThemeTransitions()
    applyTheme()
  }

  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    updateTheme()
    return
  }

  document.startViewTransition(updateTheme)
}

export default function PandaBtn({ onClick }: PandaBtnProps) {
  const isDark = useTheme()
  const handleClick: React.MouseEventHandler<HTMLButtonElement> = event => {
    toggleTheme()
    onClick?.(event)
  }

  return (
    <button type="button" className="panda-btn" aria-label="Dark theme" aria-pressed={isDark} onClick={handleClick} />
  )
}
