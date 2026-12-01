import { memo, useEffect, useState } from 'react'
import { ReactSVG } from 'react-svg'
import iconFavorite from '../../assets/images/icon-favorite-active.svg'
import iconFramework from '../../assets/images/icon-framework.svg'
import iconLibrary from '../../assets/images/icon-library.svg'
import iconHtmlCss from '../../assets/images/icon-html-css.svg'
import iconUIDesign from '../../assets/images/icon-design.svg'
import iconServer from '../../assets/images/icon-server.svg'
import iconOther from '../../assets/images/icon-other.svg'
import iconWebsite from '../../assets/images/icon-website.svg'
import iconAi from '../../assets/images/icon-ai.svg'
import iconTop from '../../assets/images/icon-top.svg'
import './index.less'

const icons: any = {
  favorites: iconFavorite,
  framework: iconFramework,
  library: iconLibrary,
  'html/css': iconHtmlCss,
  'ui/design': iconUIDesign,
  'runtime/server': iconServer,
  other: iconOther,
  website: iconWebsite,
  'ai/agent': iconAi,
}

const ANCHOR_ACTIVATION_OFFSET = 240

const Sidebar = ({ list, type, hasFavorite }: ContainWrapProp & { hasFavorite: boolean }) => {
  const [currentAnchor, setCurrentAnchor] = useState<string | null>(null)
  const [showGoTop, setShowGoTop] = useState<boolean | null>(null)
  useEffect(() => {
    const anchors: NodeListOf<HTMLElement> = document.querySelectorAll('h2[id]')
    let scrollFrame: number | undefined

    const updateActiveAnchor = () => {
      setShowGoTop(window.scrollY + ANCHOR_ACTIVATION_OFFSET >= 1000)
      let activeAnchor = anchors[0]?.id ?? null

      // offsetTop is relative to each category container, so every heading
      // reports 0. Viewport coordinates provide one shared reference frame.
      for (let i = 0; i < anchors.length; i++) {
        const anchor = anchors[i]
        if (anchor.getBoundingClientRect().top > ANCHOR_ACTIVATION_OFFSET) break
        activeAnchor = anchor.id
      }
      setCurrentAnchor(activeAnchor)
    }

    const handleScroll = () => {
      if (scrollFrame !== undefined) return
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = undefined
        updateActiveAnchor()
      })
    }

    updateActiveAnchor()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
      if (scrollFrame !== undefined) window.cancelAnimationFrame(scrollFrame)
    }
  }, [hasFavorite, type, list])

  if (!hasFavorite) {
    list = (list as CateItem[]).filter(v => v.title !== 'favorites')
  }

  function goToAnchor(e: React.MouseEvent<HTMLAnchorElement, MouseEvent>, id: string) {
    e.preventDefault()
    const target = document.getElementById(id)
    if (target) {
      window.history.pushState(null, '', `#${id}`)
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    return false
  }

  function goTop(e: React.MouseEvent<HTMLAnchorElement, MouseEvent>) {
    e.preventDefault()
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return false
  }

  return type === 'category' ? (
    <div className="sidebar">
      <div className="navbar">
        {(list as CateItem[])
          .filter(v => v.children.length)
          .map(item => {
            const { title } = item
            const id = title.replace(/\//g, '')
            return (
              <a
                href={'#' + id}
                title={title.toUpperCase()}
                key={title}
                className={currentAnchor === id ? 'active' : ''}
                draggable={false}
                onClick={e => goToAnchor(e, id)}
              >
                <div>
                  <ReactSVG className="icon" src={icons[title]}></ReactSVG>
                </div>
                <div className="sidebar__title">{title.toUpperCase()}</div>
              </a>
            )
          })}
      </div>
      <a
        href="#root"
        title="Go Top"
        draggable={false}
        className={`go-top ${showGoTop ? 'show' : ''}`}
        onClick={e => goTop(e)}
      >
        <ReactSVG className="icon" src={iconTop}></ReactSVG>
      </a>
    </div>
  ) : null
}

export default memo(Sidebar)
