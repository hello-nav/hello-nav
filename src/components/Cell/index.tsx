import { memo, useContext } from 'react'
import { AppsContext, useTheme } from '../../hooks/index'
import gitHubIcon from '../../assets/images/github.svg'
import gitLabIcon from '../../assets/images/gitlab.svg'
import repositoryIcon from '../../assets/images/repository.svg'
import { getRepositoryProvider } from '../../utils/repository'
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
  className: string
  name: string
}

const ThemeAwareIcon = ({ icon, iconDark, className, name }: Required<AppIconProps>) => {
  const isDark = useTheme()
  return <img src={isDark ? iconDark : icon} className={className} alt={name} loading="lazy" decoding="async" />
}

const AppIcon = ({ icon, iconDark, className, name }: AppIconProps) =>
  iconDark ? (
    <ThemeAwareIcon icon={icon} iconDark={iconDark} className={className} name={name} />
  ) : (
    <img src={icon} className={className} alt={name} loading="lazy" decoding="async" />
  )

const Cell = (appItem: AppItem & { title: string | undefined; isFiltering: boolean; renderSettings: boolean }) => {
  const { name, icon, iconDark, homepage, repository, darkInvert, lessRadius, title } = appItem
  const { favoriteAppNames, hiddenAppNames, moveLeft, moveRight, toggleFavorite } = useContext(AppsContext)
  const imgClass = [darkInvert ? 'dark-invert' : '', lessRadius ? 'less-radius' : ''].join(' ')
  const size = getSize(name)
  const repositoryMeta = repository
    ? repositoryProviders[getRepositoryProvider(repository, appItem.repositoryProvider)]
    : undefined

  const isFavoriteApp =
    (!title || title !== 'favorites') && !appItem.favorite && favoriteAppNames.includes(appItem.name)
  const isHiddenApp = hiddenAppNames.includes(appItem.name)

  return !isFavoriteApp ? (
    <li className={`cell ${isHiddenApp ? 'hide' : ''} ${appItem.favorite ? 'favorite' : ''}`}>
      <div className="app-wrap">
        <a className="app" href={homepage} title={name} onClick={() => onClickApp(appItem)}>
          <div className="img-box">
            <AppIcon icon={icon} iconDark={iconDark} className={imgClass} name={name} />
          </div>
          <p className="title" data-size={size}>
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
            onClick={() => onCornerClick(appItem)}
          >
            <div className="corner-icon-wrap">
              <img className="corner-icon" draggable={false} src={repositoryMeta.icon} alt="" />
            </div>
          </a>
        )}
      </div>

      {appItem.renderSettings && (
        <div className="app-back">
          <div className="app-setting-head">
            <AppIcon icon={icon} iconDark={iconDark} className={imgClass} name={name} />
            <p className="title" data-size={size} title={name}>
              {name}
            </p>
          </div>
          <div className="app-setting-content">
            {/* {!appItem.favorite && (
            <div
              className={`icon ${hiddenAppNames.includes(appItem.name) ? 'icon-hide' : 'icon-show'}`}
              onClick={() => toggleVisible(appItem)}
            ></div>
          )} */}
            {appItem.favorite && !appItem.isFiltering && (
              <div
                className={`icon icon-left ${appItem.first ? 'disabled' : ''}`}
                onClick={() => moveLeft(appItem)}
              ></div>
            )}
            <div
              className={`icon ${appItem.favorite ? 'icon-favorite-active' : 'icon-favorite'}`}
              onClick={() => toggleFavorite(appItem)}
            ></div>
            {appItem.favorite && !appItem.isFiltering && (
              <div
                className={`icon icon-right ${appItem.final ? 'disabled' : ''}`}
                onClick={() => moveRight(appItem)}
              ></div>
            )}
            {/* <div className="icon icon-edit" onClick={() => onEditApp(appItem)}></div> */}
          </div>
        </div>
      )}
    </li>
  ) : null
}

export const PlaceholderCell = () => (
  <li className="cell">
    <div className="app-placeholder">
      <span className="icon icon-add"></span>
    </div>
  </li>
)

export default memo(Cell)
