import { Menu, toast } from '@heroui/react'
import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

const VIEWPORT_MARGIN = 8

export interface CardMenuAnchor {
  x: number
  y: number
  trigger: HTMLAnchorElement
}

async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    toast.success('链接已复制')
  } catch {
    toast.danger('无法复制链接')
  }
}

export default function CardContextMenu({
  anchor,
  app,
  onClose,
  onEdit,
}: {
  anchor: CardMenuAnchor
  app: AppItem
  onClose: () => void
  onEdit: () => void
}) {
  const popupRef = useRef<HTMLDivElement>(null)
  const { homepage, name, repository } = app

  useLayoutEffect(() => {
    const popup = popupRef.current
    if (!popup) return

    const updatePosition = () => {
      const { clientWidth, clientHeight } = document.documentElement
      const left = Math.min(anchor.x, clientWidth - popup.offsetWidth - VIEWPORT_MARGIN)
      const top = Math.min(anchor.y, clientHeight - popup.offsetHeight - VIEWPORT_MARGIN)
      popup.style.left = `${Math.max(VIEWPORT_MARGIN, left)}px`
      popup.style.top = `${Math.max(VIEWPORT_MARGIN, top)}px`
    }
    updatePosition()
    // HeroUI can mount the menu items after the popup's first layout, changing its size.
    const observer = new ResizeObserver(updatePosition)
    observer.observe(popup)

    const dismissOutside = (event: Event) => {
      if (event.target instanceof Node && popup.contains(event.target)) return
      onClose()
    }
    document.addEventListener('pointerdown', dismissOutside, true)
    document.addEventListener('focusin', dismissOutside)
    window.addEventListener('scroll', dismissOutside, true)
    window.addEventListener('resize', onClose)
    return () => {
      observer.disconnect()
      document.removeEventListener('pointerdown', dismissOutside, true)
      document.removeEventListener('focusin', dismissOutside)
      window.removeEventListener('scroll', dismissOutside, true)
      window.removeEventListener('resize', onClose)
    }
  }, [anchor, onClose])

  const closeAndRestoreFocus = () => {
    anchor.trigger.focus({ preventScroll: true })
    onClose()
  }

  return createPortal(
    <div
      ref={popupRef}
      className="card-context-menu"
      onContextMenu={event => event.preventDefault()}
      onKeyDownCapture={event => {
        if (event.key !== 'Escape' && event.key !== 'Tab') return
        if (event.key === 'Escape') event.preventDefault()
        // Tab continues from the card's original position in the page's focus order.
        closeAndRestoreFocus()
      }}
    >
      <Menu
        aria-label={`${name} 卡片菜单`}
        autoFocus="first"
        disabledKeys={repository ? [] : ['copy-repository']}
        onAction={key => {
          if (key === 'edit') {
            onClose()
            onEdit()
          } else {
            const url = key === 'copy-homepage' ? homepage : repository
            if (url) void copyLink(url)
            closeAndRestoreFocus()
          }
        }}
      >
        <Menu.Item id="edit">编辑</Menu.Item>
        <Menu.Item id="copy-homepage">复制链接</Menu.Item>
        <Menu.Item id="copy-repository">复制仓库链接</Menu.Item>
      </Menu>
    </div>,
    document.body,
  )
}
