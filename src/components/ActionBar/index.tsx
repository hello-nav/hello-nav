import type { RefObject } from 'react'
import PandaBtn from '../PandaBtn'
import iconList from '../../assets/images/icon-list.svg'
import iconCategory from '../../assets/images/icon-category.svg'
import iconSetting from '../../assets/images/icon-setting.svg'
import iconSettingActive from '../../assets/images/icon-setting-active.svg'
import iconSearch from '../../assets/images/icon-search.svg'
import iconClear from '../../assets/images/icon-clear.svg'
import { ReactSVG } from 'react-svg'
import './index.less'

function ActionBar({
  searchInputRef,
  filterKey,
  type,
  toggleType,
  toggleSetting,
  onInput,
  onClear,
  isSettingMode,
}: FilterProps & { isSettingMode: boolean; searchInputRef: RefObject<HTMLInputElement | null> }) {
  const viewLabel = type === 'list' ? 'Switch to category view' : 'Switch to list view'
  return (
    <div className="filter-bar">
      <span className="filter-bar__btn">
        <PandaBtn />
        <button
          type="button"
          className="filter-bar__toggle-btn"
          aria-label={viewLabel}
          title={viewLabel}
          onClick={toggleType}
        >
          <ReactSVG
            wrapper="span"
            aria-hidden="true"
            className="icon"
            src={type === 'list' ? iconList : iconCategory}
          />
        </button>
        <button
          type="button"
          className="filter-bar__toggle-btn"
          aria-label="Card settings"
          aria-keyshortcuts="/"
          aria-pressed={isSettingMode}
          title={isSettingMode ? 'Close card settings' : 'Open card settings (/)'}
          onClick={toggleSetting}
        >
          <ReactSVG
            wrapper="span"
            aria-hidden="true"
            className="icon setting-icon"
            src={isSettingMode ? iconSettingActive : iconSetting}
          />
        </button>
      </span>
      <div className="filter-bar__input-warp">
        <input
          ref={searchInputRef}
          aria-label="Search apps"
          aria-keyshortcuts="F"
          title="Search apps (F)"
          className="search-input"
          type="text"
          value={filterKey}
          onChange={onInput}
        />
        <div className="input-icon-wrap">
          <button
            type="button"
            className="search-icon"
            tabIndex={-1}
            aria-label="Focus search"
            // Keep the button from taking focus and swapping icons before its click fires.
            onMouseDown={event => event.preventDefault()}
            onClick={() => searchInputRef.current?.focus()}
          >
            <ReactSVG wrapper="span" aria-hidden="true" className="icon" src={iconSearch} />
          </button>
          <button type="button" className="clear-icon" aria-label="Clear search" onClick={onClear}>
            <ReactSVG wrapper="span" aria-hidden="true" className="icon" src={iconClear} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default ActionBar
