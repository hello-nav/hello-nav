import { memo, useEffect, useState } from 'react'
import Cell from '../Cell'
import './index.less'

const CARD_FLIP_DURATION_MS = 800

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
  return (
    <div role="status">
      <span className="sr-only">Loading apps…</span>
      <div className={`contain-wrap catalog-skeleton ${type}`} aria-hidden="true">
        {type === 'list' ? (
          <SkeletonGrid count={48} />
        ) : (
          [32, 24].map(count => (
            <div className="category-item" key={count}>
              <div className="category-item__title catalog-skeleton__heading">
                <span className="loading-shape catalog-skeleton__heading-line" />
              </div>
              <SkeletonGrid count={count} />
            </div>
          ))
        )}
      </div>
    </div>
  )
}

const Contain = (list: AppItem[], isFiltering: boolean, renderSettings: boolean, showSettings: boolean) => (
  <ul className="app-list">
    {list.map(cell => (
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

function ContainWrap({
  list,
  type,
  isSettingMode,
  isFiltering,
}: ContainWrapProp & { isSettingMode: boolean; isFiltering: boolean }) {
  const [renderSettings, setRenderSettings] = useState(false)
  const [isReversed, setIsReversed] = useState(false)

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

  let contain
  if (type === 'list') {
    contain = Contain(list as AppItem[], isFiltering, renderSettings, isReversed)
  } else {
    contain = (list as CateItem[]).reduce((vmList: React.ReactElement[], cate: CateItem) => {
      const { children: apps } = cate
      if (apps.length) {
        const id = cate.title.replace(/\//g, '')
        vmList.push(
          <div className="category-item" key={cate.title}>
            <h2 className="category-item__title" id={id}>
              <a href={'#' + id} className="category-item__title-link">
                {cate.title.toUpperCase()}
              </a>
            </h2>
            {Contain(apps, isFiltering, renderSettings, isReversed)}
          </div>,
        )
      }
      return vmList
    }, [])
  }

  const containClass = ['contain-wrap', type, isReversed ? 'reverse' : ''].join(' ')
  return <div className={containClass}>{contain}</div>
}

export default memo(ContainWrap)
