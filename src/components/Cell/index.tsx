import { memo, useContext, useLayoutEffect, useRef, useState } from 'react'
import { AppsContext, useTheme, type EditingApp } from '../../hooks/index'
import gitHubIcon from '../../assets/images/github.svg'
import gitLabIcon from '../../assets/images/gitlab.svg'
import repositoryIcon from '../../assets/images/repository.svg'
import { getRepositoryProvider } from '../../utils/repository'
import CardContextMenu, { type CardMenuAnchor } from './CardContextMenu'
import './index.less'

const repositoryProviders: Record<RepositoryProvider, { icon: string; label: string }> = {
  github: { icon: gitHubIcon, label: 'GitHub repository' },
  gitlab: { icon: gitLabIcon, label: 'GitLab repository' },
  generic: { icon: repositoryIcon, label: 'Source repository' },
}

const getAnalyticsName = (name: string) => name.replace(/ /g, '-')

function onClickApp(appItem: AppItem) {
  const analyticsName = getAnalyticsName(appItem.name)
  try {
    gtag('event', `click-link_${analyticsName}`, {
      value: analyticsName,
    })
  } catch (e) {}
}

function onCornerClick(appItem: AppItem) {
  const analyticsName = getAnalyticsName(appItem.name)
  try {
    gtag('event', `click-repo-link_${analyticsName}`, {
      value: analyticsName,
    })
  } catch (e) {}
}

const chinesePattern = /^[\u4e00-\u9fff]+$/
const sizeChineseMapping = {
  normal: [0, 4],
  small: [5, 5],
  tiny: [6, 6],
  mini: [7, 7],
  micro: [8, Infinity],
}
const sizeEnglishMapping = {
  normal: [0, 10],
  small: [11, 11],
  tiny: [12, 12],
  mini: [13, 13],
  micro: [14, Infinity],
}
const getSize = (text: string) => {
  const length = text.length
  const mapping = chinesePattern.test(text) ? sizeChineseMapping : sizeEnglishMapping
  for (const [size, [min, max]] of Object.entries(mapping)) {
    if (length >= min && length <= max) {
      return size
    }
  }
  return 'normal'
}

interface AppIconProps {
  icon: string
  iconDark?: string
  customIcon?: AppCustomIcon
  className: string
  name: string
}

const ThemeAwareIcon = ({ icon, iconDark, className, name }: AppIconProps & { iconDark: string }) => {
  const isDark = useTheme()
  return <img src={isDark ? iconDark : icon} className={className} alt={name} loading="lazy" decoding="async" />
}

const BuiltInAppIcon = ({ icon, iconDark, className, name }: AppIconProps) =>
  iconDark ? (
    <ThemeAwareIcon icon={icon} iconDark={iconDark} className={className} name={name} />
  ) : (
    <img src={icon} className={className} alt={name} loading="lazy" decoding="async" />
  )

export function AppIconPlaceholder() {
  return <span className="app-icon-placeholder loading-shape" aria-hidden="true" />
}

function CustomAppIcon({ source, ...fallback }: AppIconProps & { source: string }) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>('loading')
  if (status === 'failed') return <BuiltInAppIcon {...fallback} />

  const isLoading = status === 'loading'
  return (
    <>
      {isLoading && <AppIconPlaceholder />}
      <img
        className={isLoading ? 'app-icon-pending' : undefined}
        src={source}
        alt={fallback.name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('failed')}
      />
    </>
  )
}

function UploadedAppIcon({ blob, ...props }: AppIconProps & { blob: Blob }) {
  const [source, setSource] = useState('')
  useLayoutEffect(() => {
    const url = URL.createObjectURL(blob)
    setSource(url)
    return () => URL.revokeObjectURL(url)
  }, [blob])

  return source ? <CustomAppIcon key={source} source={source} {...props} /> : <AppIconPlaceholder />
}

export function AppIcon({ customIcon, ...props }: AppIconProps) {
  if (!customIcon) return <BuiltInAppIcon {...props} />
  if (customIcon.source === 'upload') return <UploadedAppIcon blob={customIcon.blob} {...props} />
  return <CustomAppIcon key={customIcon.url} source={customIcon.url} {...props} />
}

export function FrontCardContent({ app }: { app: AppItem }) {
  const { name, icon, iconDark, customIcon, homepage, repository, darkInvert, lessRadius } = app
  const imgClass = [darkInvert ? 'dark-invert' : '', lessRadius ? 'less-radius' : ''].join(' ')
  const repositoryMeta = repository
    ? repositoryProviders[getRepositoryProvider(repository, app.repositoryProvider)]
    : undefined

  return (
    <>
      <a className="app" href={homepage} title={name} onClick={() => onClickApp(app)}>
        <div className="img-box">
          <AppIcon icon={icon} iconDark={iconDark} customIcon={customIcon} className={imgClass} name={name} />
        </div>
        <p className="title" data-size={getSize(name)}>
          {name}
        </p>
      </a>
      {repositoryMeta && (
        <a
          className="corner"
          href={repository}
          title={repositoryMeta.label}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onCornerClick(app)}
        >
          <div className="corner-icon-wrap">
            <img className="corner-icon" draggable={false} src={repositoryMeta.icon} alt="" />
          </div>
        </a>
      )}
    </>
  )
}

// With no edit callback, the same face serves as the dialog's visual replica.
export function SettingsCardContent({ app, onEdit }: { app: EditingApp; onEdit?: () => void }) {
  const { name, icon, iconDark, customIcon, darkInvert, lessRadius } = app
  const { appOverridesReady, moveLeft, moveRight, toggleFavorite } = useContext(AppsContext)
  const imgClass = [darkInvert ? 'dark-invert' : '', lessRadius ? 'less-radius' : ''].join(' ')

  return (
    <>
      <div className="app-setting-head">
        <AppIcon icon={icon} iconDark={iconDark} customIcon={customIcon} className={imgClass} name={name} />
        <p className="title" data-size={getSize(name)} title={name}>
          {name}
        </p>
      </div>
      <div className="app-setting-content">
        {app.favorite && !app.isFiltering && (
          <button
            type="button"
            className="icon icon-left"
            aria-label={`Move ${name} left`}
            disabled={app.first}
            onClick={onEdit ? () => moveLeft(app) : undefined}
          />
        )}
        <button
          type="button"
          className={`icon ${app.favorite ? 'icon-favorite-active' : 'icon-favorite'}`}
          aria-label={`Favorite ${name}`}
          aria-pressed={!!app.favorite}
          onClick={onEdit ? () => toggleFavorite(app) : undefined}
        />
        <button
          type="button"
          className="icon icon-edit"
          title={`Edit ${name}`}
          aria-label={`Edit ${name}`}
          disabled={!appOverridesReady}
          onClick={onEdit}
        ></button>
        {app.favorite && !app.isFiltering && (
          <button
            type="button"
            className="icon icon-right"
            aria-label={`Move ${name} right`}
            disabled={app.final}
            onClick={onEdit ? () => moveRight(app) : undefined}
          />
        )}
      </div>
    </>
  )
}

const Cell = (appItem: EditingApp & { renderSettings: boolean; showSettings: boolean }) => {
  const { hiddenAppNames, editApp } = useContext(AppsContext)
  const isHiddenApp = hiddenAppNames.includes(appItem.originalName || appItem.name)
  const settingsCardRef = useRef<HTMLDivElement>(null)
  const [menuAnchor, setMenuAnchor] = useState<CardMenuAnchor | null>(null)

  // Discard the menu when settings flips the card, including via the global shortcut.
  if (appItem.showSettings && menuAnchor) setMenuAnchor(null)

  return (
    <li className={`cell ${isHiddenApp ? 'hide' : ''} ${appItem.favorite ? 'favorite' : ''}`}>
      <div
        className="app-wrap app-front-face"
        inert={appItem.showSettings}
        onContextMenu={event => {
          const trigger = event.target instanceof Element && event.target.closest('a')
          const link = trigger || event.currentTarget.querySelector<HTMLAnchorElement>('.app')
          if (!link) return
          event.preventDefault()
          setMenuAnchor({ x: event.clientX, y: event.clientY, trigger: link })
        }}
        onKeyDown={event => {
          if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
          const trigger = event.target
          if (!(trigger instanceof HTMLAnchorElement)) return
          event.preventDefault()
          const { left, bottom } = trigger.getBoundingClientRect()
          setMenuAnchor({ x: left, y: bottom, trigger })
        }}
      >
        <FrontCardContent app={appItem} />
      </div>

      {menuAnchor && (
        <CardContextMenu
          anchor={menuAnchor}
          app={appItem}
          onClose={() => setMenuAnchor(null)}
          onEdit={() => editApp(appItem, menuAnchor.trigger.closest<HTMLElement>('.app-wrap'))}
        />
      )}
      {appItem.renderSettings && (
        <div className="app-back app-settings-face" ref={settingsCardRef} inert={!appItem.showSettings}>
          <SettingsCardContent app={appItem} onEdit={() => editApp(appItem, settingsCardRef.current)} />
        </div>
      )}
    </li>
  )
}

export const PlaceholderCell = () => (
  <li className="cell">
    <div className="app-placeholder">
      <span className="icon icon-add"></span>
    </div>
  </li>
)

export default memo(Cell)
