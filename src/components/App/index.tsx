import { useState, useContext, useDeferredValue, useEffect, useMemo, useRef } from 'react'
import { Toast } from '@heroui/react'
import { normalizeSearch } from '../../utils'
import { AppsContext } from '../../hooks/index'
import { readPreference, writePreference } from '../../utils/storage'
import libraryTree from '@hello-nav/model'
import ActionBar from '../ActionBar'
import ContainWrap, { CatalogSkeleton } from '../Contain'
import WithError from '../WithError'
import Message from '../WithError/Message'
import Sidebar from '../Sidebar'
import Footer from '../Footer'
import EditingDialog from '../EditingDialog'

const CATEGORY_TYPES: CategoryTypes = ['category', 'list']
const CATEGORY_TYPE_KEY = '__CATEGORY_TYPE__'
const ContainWithNotFind = WithError<ContainWrapProp>(ContainWrap, Message)

const libraryMap: LibraryMap = {
  category: libraryTree,
  list: libraryTree.flatMap(category => category.children),
}

const searchTerms = new WeakMap<AppItem, string[]>()

const filterListByKey = (list: AppItem[], key: string) =>
  list.filter(app => {
    let terms = searchTerms.get(app)
    if (!terms) {
      // Cache normalized terms without changing what the editor shows.
      terms = [app.name, ...(app.keywords ?? [])].map(normalizeSearch)
      searchTerms.set(app, terms)
    }
    return terms.some(term => term.includes(key))
  })

const genFilteredByList = (list: AppItem[] | CateItem[], type: CategoryType, filterKey: string) => {
  if (!filterKey) {
    return list
  }
  if (type === 'list') {
    return filterListByKey(list as AppItem[], filterKey)
  }
  return (list as CateItem[]).map(cate => ({
    title: cate.title,
    children: filterListByKey(cate.children, filterKey),
  }))
}

function readCategoryType(): CategoryType {
  return readPreference(CATEGORY_TYPE_KEY) === 'list' ? 'list' : 'category'
}

function App() {
  const [type, setType] = useState(readCategoryType)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [isSettingMode, setIsSettingMode] = useState(false)
  const [filterKey, setFilterKey] = useState('')
  const deferredFilterKey = useDeferredValue(filterKey)
  // Defer filtering while typing, and restore the full list immediately on clear.
  const resultFilterKey = filterKey ? deferredFilterKey : ''
  const { appOverridesReady, favoriteApps, customizeApp, editingApp } = useContext(AppsContext)

  // Keep the controlled input synchronous while the large card tree follows
  // the deferred value at a lower priority.
  const newFilterKey = useMemo(() => normalizeSearch(resultFilterKey), [resultFilterKey])
  const libraries = useMemo<AppItem[] | CateItem[]>(() => {
    // Render the catalog only after the initial IndexedDB read to avoid a flash of default cards.
    if (!appOverridesReady) return []

    const customizedFavorites = favoriteApps.map(customizeApp)
    const favoriteNames = new Set(customizedFavorites.map(app => app.originalName || app.name))
    if (type === 'list') {
      return [...customizedFavorites, ...libraryMap.list.filter(app => !favoriteNames.has(app.name)).map(customizeApp)]
    }

    return [
      {
        title: 'favorites',
        children: customizedFavorites,
      },
      ...libraryMap.category.map(category => ({
        ...category,
        children: category.children.filter(app => !favoriteNames.has(app.name)).map(customizeApp),
      })),
    ]
  }, [appOverridesReady, customizeApp, favoriteApps, type])
  const filteredLibraries = useMemo(
    () => genFilteredByList(libraries, type, newFilterKey),
    [libraries, type, newFilterKey],
  )

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (editingApp || event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229) return
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const key = event.key.toLowerCase()
      if (key !== 'f' && key !== '/') return

      // Use the original event path so inputs inside a shadow root are protected too.
      const isEditing = event
        .composedPath()
        .some(
          target =>
            target instanceof HTMLElement &&
            (target.isContentEditable ||
              target.matches('input, textarea, select, [role="textbox"], [role="combobox"]')),
        )
      if (isEditing) return

      event.preventDefault()
      if (key === 'f') searchInputRef.current?.focus()
      else setIsSettingMode(true)
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [editingApp])

  function toggleType() {
    const typeIndex = CATEGORY_TYPES.indexOf(type)
    const next = CATEGORY_TYPES[(typeIndex + 1) % CATEGORY_TYPES.length]
    setType(next)
    writePreference(CATEGORY_TYPE_KEY, next)
  }

  const resultAppCount =
    type === 'list'
      ? (filteredLibraries as AppItem[]).length
      : (filteredLibraries as CateItem[]).reduce((c, cate) => c + cate.children.length, 0)

  return (
    <div className="body">
      <ActionBar
        searchInputRef={searchInputRef}
        filterKey={filterKey}
        onInput={event => setFilterKey(event.currentTarget.value)}
        onClear={() => {
          setFilterKey('')
          searchInputRef.current?.focus()
        }}
        type={type}
        isSettingMode={isSettingMode}
        toggleType={toggleType}
        toggleSetting={() => setIsSettingMode(current => !current)}
      />
      <div className="main">
        {appOverridesReady ? (
          <ContainWithNotFind
            list={filteredLibraries}
            type={type}
            filterKey={resultFilterKey}
            isFiltering={!!resultFilterKey}
            isSettingMode={isSettingMode}
            resultAppCount={resultAppCount}
            isError={!resultAppCount}
          />
        ) : (
          <CatalogSkeleton type={type} />
        )}
      </div>
      {resultAppCount ? <Sidebar list={filteredLibraries} type={type} hasFavorite={!!favoriteApps.length} /> : null}
      <Footer />
      <EditingDialog />
      <Toast.Provider width={240} />
    </div>
  )
}

export default App
