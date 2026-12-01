import { useState } from 'react'
import { flushSync } from 'react-dom'
import './index.less'

interface PandaBtnProps {
  onClick?: (event: React.SyntheticEvent) => void
}

interface ViewTransitionDocument extends Document {
  startViewTransition?: (updateCallback: () => void) => unknown
}

const STATUS_CLASS_NAME = 'theme--dark'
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

function applyTheme(isStatusTrue: boolean) {
  const pageClassList = document.documentElement.classList
  if (isStatusTrue) {
    pageClassList.remove(STATUS_CLASS_NAME)
    window.localStorage.__THEME__ = ''
  } else {
    pageClassList.add(STATUS_CLASS_NAME)
    window.localStorage.__THEME__ = STATUS_CLASS_NAME
  }
  const themeMateEle = document.querySelector('meta[name="theme-color"]')
  if (themeMateEle) {
    themeMateEle.setAttribute('content', isStatusTrue ? '#f6f7f9' : 'rgba(45, 46, 48, 0.9)')
  }
}

function toggleTheme(isStatusTrue: boolean, updateStatus: () => void) {
  const viewTransitionDocument = document as ViewTransitionDocument
  const updateTheme = () => {
    pauseThemeTransitions()
    applyTheme(isStatusTrue)
    updateStatus()
  }

  if (!viewTransitionDocument.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    updateTheme()
    return
  }

  viewTransitionDocument.startViewTransition(() => {
    // React may otherwise commit after the browser captures the new snapshot.
    flushSync(updateTheme)
  })
}

export default function PandaBtn({ onClick }: PandaBtnProps) {
  const [status, setStatus] = useState(!!window.localStorage.__THEME__)
  const classNames = ['panda-btn', status ? 'active' : ''].join(' ')

  const handleClick: React.MouseEventHandler = e => {
    toggleTheme(status, () => setStatus(!status))
    if (onClick) {
      ;(onClick as React.MouseEventHandler)(e)
    }
  }

  return <span className={classNames} onClick={handleClick} onKeyDown={() => {}} />
}
