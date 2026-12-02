import { useState, useContext, useDeferredValue, useEffect, useMemo, useRef } from 'react'
import { IGNORE_KEYWORD_REG, transformAppKeyWords } from '../../utils'
import { AppsContext } from '../../hooks/index'
import libraryTree from '@hello-nav/model'
import ActionBar from '../ActionBar'
import ContainWrap from '../Contain'
import WithError from '../WithError'
import Message from '../WithError/Message'
import Sidebar from '../Sidebar'
import Footer from '../Footer'
import EditingDialog from '../EditingDialog'

const CATEGORY_TYPES: CategoryTypes = ['category', 'list']
const ContainWithNotFind = WithError<ContainWrapProp>(ContainWrap, Message)

const libraryMap: LibraryMap = {
  category: libraryTree,
  list: libraryTree.reduce((res: AppItem[], item: CateItem) => {
    item.children.forEach(transformAppKeyWords)
    res.push(...item.children)
    return res
  }, []),
}

const filterListByKey = (list: AppItem[], key: string) =>
  list.filter(app => (app.keywords as string[]).some(k => k.includes(key)))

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

function App() {
  const { __CATEGORY_TYPE__ } = window.localStorage
  const [type, setType] = useState<CategoryType>(__CATEGORY_TYPE__ || CATEGORY_TYPES[0])
  if (!__CATEGORY_TYPE__) {
    window.localStorage.__CATEGORY_TYPE__ = type
  }

  const searchInputRef = useRef<HTMLInputElement>(null)
  const [isSettingMode, setIsSettingMode] = useState(false)
  const [filterKey, setFilterKey] = useState('')
  const deferredFilterKey = useDeferredValue(filterKey)
  // Clearing expands the result set, but progressive rendering caps that
  // synchronous work. Other searches stay deferred so typing remains urgent.
  const resultFilterKey = filterKey ? deferredFilterKey : ''
  const { favoriteApps, customizeApp, closeEditing, editingApp } = useContext(AppsContext)

  // Keep the controlled input synchronous while the large card tree follows
  // the deferred value at a lower priority.
  const newFilterKey = useMemo(
    () => resultFilterKey.trim().toLowerCase().replace(IGNORE_KEYWORD_REG, ''),
    [resultFilterKey],
  )
  const libraries = useMemo<AppItem[] | CateItem[]>(() => {
    const customizedFavorites = favoriteApps.map(customizeApp)
    const favoriteNames = new Set(customizedFavorites.map(app => app.originalName || app.name))
    const customizeLibraryApp = (app: AppItem) => {
      const customizedApp = customizeApp(app)
      // Work on a new object because transformAppKeyWords mutates its argument.
      // Including the edited name makes renamed apps searchable immediately.
      const searchableApp = { ...customizedApp, keywords: [...(customizedApp.keywords || [])] }
      transformAppKeyWords(searchableApp)
      return searchableApp
    }

    if (type === 'list') {
      return [
        ...customizedFavorites,
        ...libraryMap.list.filter(app => !favoriteNames.has(app.name)).map(customizeLibraryApp),
      ]
    }

    return [
      {
        title: 'favorites',
        children: customizedFavorites,
      },
      ...libraryMap.category.map(category => ({
        ...category,
        children: category.children.filter(app => !favoriteNames.has(app.name)).map(customizeLibraryApp),
      })),
    ]
  }, [customizeApp, favoriteApps, type])
  const filteredLibraries = useMemo(
    () => genFilteredByList(libraries, type, newFilterKey),
    [libraries, type, newFilterKey],
  )

  useEffect(() => {
    window.localStorage.__CATEGORY_TYPE__ = type
  }, [type])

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
    setType(CATEGORY_TYPES[(typeIndex + 1) % 2])
  }

  function toggleSetting() {
    if (isSettingMode) closeEditing()
    setIsSettingMode(!isSettingMode)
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
        onInput={(e: React.ChangeEvent<HTMLInputElement>) => setFilterKey(e.target.value)}
        onClear={() => {
          setFilterKey('')
          searchInputRef.current?.focus()
        }}
        type={type}
        isSettingMode={isSettingMode}
        toggleType={toggleType}
        toggleSetting={toggleSetting}
      />
      <div className="main">
        <ContainWithNotFind
          list={filteredLibraries}
          type={type}
          filterKey={resultFilterKey}
          isFiltering={!!resultFilterKey}
          isSettingMode={isSettingMode}
          resultAppCount={resultAppCount}
          isError={!resultAppCount}
        />
      </div>
      {resultAppCount ? <Sidebar list={filteredLibraries} type={type} hasFavorite={!!favoriteApps.length} /> : null}
      <Footer />
      <EditingDialog />
    </div>
  )
}

export default App
