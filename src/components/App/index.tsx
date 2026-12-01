import { useState, useContext, useDeferredValue, useEffect, useMemo } from 'react'
import { IGNORE_KEYWORD_REG, transformAppKeyWords } from '../../utils'
import { AppsContext } from '../../hooks/index'
import useProgressiveLibraries from '../../hooks/useProgressiveLibraries'
import libraryTree from '@hello-nav/model'
import ActionBar from '../ActionBar'
import ContainWrap from '../Contain'
import WithError from '../WithError'
import Message from '../WithError/Message'
import Sidebar from '../Sidebar'
import Footer from '../Footer'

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

  const [isSettingMode, setIsSettingMode] = useState(false)
  const [filterKey, setFilterKey] = useState('')
  const deferredFilterKey = useDeferredValue(filterKey)
  // Clearing expands the result set, but progressive rendering caps that
  // synchronous work. Other searches stay deferred so typing remains urgent.
  const resultFilterKey = filterKey ? deferredFilterKey : ''
  const { favoriteApps } = useContext(AppsContext)

  // Keep the controlled input synchronous while the large card tree follows
  // the deferred value at a lower priority.
  const newFilterKey = useMemo(
    () => resultFilterKey.trim().toLowerCase().replace(IGNORE_KEYWORD_REG, ''),
    [resultFilterKey],
  )
  const libraries = useMemo<AppItem[] | CateItem[]>(
    () =>
      type === 'category'
        ? [
            {
              title: 'favorites',
              children: favoriteApps,
            },
            ...libraryMap[type],
          ]
        : [...favoriteApps, ...libraryMap[type]],
    [favoriteApps, type],
  )
  const filteredLibraries = useMemo(
    () => genFilteredByList(libraries, type, newFilterKey),
    [libraries, type, newFilterKey],
  )
  const renderedLibraries = useProgressiveLibraries(filteredLibraries, type, `${type}:${newFilterKey}`)

  useEffect(() => {
    window.localStorage.__CATEGORY_TYPE__ = type
  }, [type])

  function toggleType() {
    const typeIndex = CATEGORY_TYPES.indexOf(type)
    setType(CATEGORY_TYPES[(typeIndex + 1) % 2])
  }

  const resultAppCount =
    type === 'list'
      ? (filteredLibraries as AppItem[]).length
      : (filteredLibraries as CateItem[]).reduce((c, cate) => c + cate.children.length, 0)

  return (
    <div className="body">
      <ActionBar
        filterKey={filterKey}
        onInput={(e: React.ChangeEvent<HTMLInputElement>) => setFilterKey(e.target.value)}
        onClear={() => setFilterKey('')}
        type={type}
        isSettingMode={isSettingMode}
        toggleType={toggleType}
        toggleSetting={() => setIsSettingMode(!isSettingMode)}
      />
      <div className="main">
        <ContainWithNotFind
          list={renderedLibraries}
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
    </div>
  )
}

export default App
