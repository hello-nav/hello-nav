import { memo, startTransition, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Cell from '../Cell'
import './index.less'

const CARD_FLIP_DURATION_MS = 800
const CARD_RENDER_BATCH_SIZE = 48

function useCatalogLayout() {
  const ref = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState({ columns: 0, viewportRows: 0 })

  useLayoutEffect(() => {
    const container = ref.current
    if (!container) return

    const style = getComputedStyle(container)
    const columnSize = Number.parseFloat(style.getPropertyValue('--catalog-column-size'))
    const updateLayout = (width: number) => {
      const columns = Math.max(1, Math.floor(width / columnSize))
      const viewportRows = Math.ceil(window.innerHeight / columnSize)
      setLayout(current =>
        current.columns === columns && current.viewportRows === viewportRows ? current : { columns, viewportRows },
      )
    }
    const measure = () =>
      updateLayout(
        container.getBoundingClientRect().width -
          Number.parseFloat(style.paddingLeft) -
          Number.parseFloat(style.paddingRight),
      )

    measure()

    const observer = new ResizeObserver(([entry]) => updateLayout(entry.contentRect.width))
    observer.observe(container)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  return { ref, ...layout }
}

function SkeletonGrid({ count }: { count: number }) {
  return (
    <ul className="app-list">
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className="cell">
          <div className="catalog-skeleton__card">
            <span className="loading-shape catalog-skeleton__icon" />
            <span className="loading-shape catalog-skeleton__label" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function CatalogSkeleton({ type }: { type: CategoryType }) {
  const { ref, columns } = useCatalogLayout()
  return (
    <div role="status">
      <span className="sr-only">Loading apps…</span>
      <div ref={ref} className={`contain-wrap catalog-skeleton ${type}`} aria-hidden="true">
        {type === 'list' ? (
          <SkeletonGrid count={columns * 4} />
        ) : (
          ['first', 'second'].map(group => (
            <div className="category-item" key={group}>
              <div className="category-item__title catalog-skeleton__heading">
                <span className="loading-shape catalog-skeleton__heading-line" />
              </div>
              <SkeletonGrid count={columns * 2} />
            </div>
          ))
        )}
      </div>
    </div>
  )
}

const AppGrid = memo(function AppGrid({
  apps,
  visibleCount,
  columns,
  isFiltering,
  renderSettings,
  showSettings,
}: {
  apps: AppItem[]
  visibleCount: number
  columns: number
  isFiltering: boolean
  renderSettings: boolean
  showSettings: boolean
}) {
  const rows = columns ? Math.ceil(apps.length / columns) : 0
  return (
    <ul
      className="app-list"
      // Reserve the final height so category anchors stay in place as cards mount.
      style={visibleCount < apps.length ? { minBlockSize: `calc(${rows} * var(--catalog-column-size))` } : undefined}
    >
      {apps.slice(0, visibleCount).map(cell => (
        <Cell
          {...cell}
          isFiltering={isFiltering}
          renderSettings={renderSettings}
          showSettings={showSettings}
          key={(cell.originalName || cell.name) + (cell.favorite ? '_fav' : '') + (cell.hidden ? '_hid' : '')}
        />
      ))}
    </ul>
  )
})

function ContainWrap({
  list,
  type,
  isSettingMode,
  isFiltering,
}: ContainWrapProp & { isSettingMode: boolean; isFiltering: boolean }) {
  const { ref, columns, viewportRows } = useCatalogLayout()
  const [renderSettings, setRenderSettings] = useState(false)
  const [isReversed, setIsReversed] = useState(false)
  const [renderedCount, setRenderedCount] = useState(0)
  const total =
    type === 'list'
      ? list.length
      : (list as CateItem[]).reduce((count, category) => count + category.children.length, 0)
  const budget = Math.max(renderedCount, columns * viewportRows)

  useEffect(() => {
    if (!columns) return
    if (budget >= total) {
      if (renderedCount < total) setRenderedCount(total)
      return
    }

    // Give the current batch a chance to paint before scheduling more low-priority work.
    let batchFrame: number | undefined
    const paintFrame = window.requestAnimationFrame(() => {
      batchFrame = window.requestAnimationFrame(() => {
        startTransition(() =>
          setRenderedCount(current => Math.max(current, Math.min(total, budget + CARD_RENDER_BATCH_SIZE))),
        )
      })
    })
    return () => {
      window.cancelAnimationFrame(paintFrame)
      if (batchFrame !== undefined) window.cancelAnimationFrame(batchFrame)
    }
  }, [budget, columns, renderedCount, total])

  useEffect(() => {
    let unmountTimer: number | undefined

    if (isSettingMode) {
      setRenderSettings(true)
    } else {
      setIsReversed(false)
      if (renderSettings) {
        // Keep backs mounted through the 0.8s exit flip; the small buffer
        // accounts for the frame where React applies the reverse-class change.
        unmountTimer = window.setTimeout(() => setRenderSettings(false), CARD_FLIP_DURATION_MS + 50)
      }
    }

    return () => {
      if (unmountTimer !== undefined) window.clearTimeout(unmountTimer)
    }
  }, [isSettingMode, renderSettings])

  useEffect(() => {
    if (!isSettingMode || !renderSettings) return

    let prepareFrame: number | undefined
    let flipFrame: number | undefined

    // This effect runs only after the backs have committed. Paint their
    // rotateY(180deg) state once before applying the reverse class.
    prepareFrame = window.requestAnimationFrame(() => {
      flipFrame = window.requestAnimationFrame(() => setIsReversed(true))
    })

    return () => {
      if (prepareFrame !== undefined) window.cancelAnimationFrame(prepareFrame)
      if (flipFrame !== undefined) window.cancelAnimationFrame(flipFrame)
    }
  }, [isSettingMode, renderSettings])

  const gridProps = { columns, isFiltering, renderSettings, showSettings: isReversed }
  let remainingBudget = budget
  return (
    <div ref={ref} className={`contain-wrap ${type}${isReversed ? ' reverse' : ''}`}>
      {type === 'list' ? (
        <AppGrid apps={list as AppItem[]} visibleCount={Math.min(budget, total)} {...gridProps} />
      ) : (
        (list as CateItem[]).map(({ title, children: apps }) => {
          if (!apps.length) return null
          const visibleCount = Math.min(remainingBudget, apps.length)
          remainingBudget -= visibleCount
          const id = title.replace(/\//g, '')
          return (
            <div className="category-item" key={title}>
              <h2 className="category-item__title" id={id}>
                <a href={'#' + id} className="category-item__title-link">
                  {title.toUpperCase()}
                </a>
              </h2>
              <AppGrid apps={apps} visibleCount={visibleCount} {...gridProps} />
            </div>
          )
        })
      )}
    </div>
  )
}

export default memo(ContainWrap)
