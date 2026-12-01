import { useState, useEffect, createContext, useCallback, useContext, useRef, type PropsWithChildren } from 'react'

const APP_OVERRIDES_STORAGE_KEY = 'HELLO_NAV_APP_OVERRIDES'

type EditableAppFields = Pick<AppItem, 'name' | 'homepage' | 'repository'>
type AppOverrides = Record<string, EditableAppFields>
export type EditingApp = AppItem & { isFiltering: boolean }

const getAppIdentity = (app: AppItem) => app.originalName || app.name

const AppsContext = createContext({
  favoriteApps: [] as Array<AppItem>,
  favoriteAppNames: [] as string[],
  setFavoriteApps: (apps: Array<AppItem>) => {},
  toggleFavorite: (app: AppItem) => {},
  moveLeft: (app: AppItem) => {},
  moveRight: (app: AppItem) => {},
  hiddenApps: [] as Array<AppItem>,
  hiddenAppNames: [] as string[],
  setHiddenApps: (apps: Array<AppItem>) => {},
  toggleVisible: (app: AppItem) => {},
  customizeApp: (app: AppItem) => app,
  editingApp: null as EditingApp | null,
  editingOrigin: null as HTMLElement | null,
  editApp: (app: EditingApp, origin: HTMLElement | null) => {},
  closeEditing: () => {},
  saveEditedApp: (app: EditableAppFields) => {},
})

const AppsProvider = ({ children }: any) => {
  const [appOverrides, setAppOverrides] = useState<AppOverrides>(() => {
    try {
      return JSON.parse(localStorage.getItem(APP_OVERRIDES_STORAGE_KEY)!) || {}
    } catch (_) {
      return {}
    }
  })

  useEffect(() => {
    localStorage.setItem(APP_OVERRIDES_STORAGE_KEY, JSON.stringify(appOverrides))
  }, [appOverrides])

  const customizeApp = useCallback(
    (app: AppItem): AppItem => {
      const originalName = getAppIdentity(app)
      const override = appOverrides[originalName]
      return override ? { ...app, ...override, originalName } : app
    },
    [appOverrides],
  )

  // favorite app
  const [favoriteApps, setFavoriteApps] = useState(() => {
    let apps: Array<AppItem> = []
    try {
      apps = JSON.parse(localStorage.getItem('HELLO_NAV_FAVORITE')!) || []
      apps.forEach((a, i) => {
        a.favorite = true
        if (!i) {
          a.first = true
        }
        if (i === apps.length - 1) {
          a.final = true
        }
      })
    } catch (_) {}
    return apps
  })

  const favoriteAppNames = Array.from(favoriteApps).map(getAppIdentity)

  useEffect(() => {
    localStorage.setItem('HELLO_NAV_FAVORITE', JSON.stringify(Array.from(favoriteApps)))
  }, [favoriteApps])

  const toggleFavorite = useCallback(
    (app: AppItem) => {
      const apps = Array.from(favoriteApps)
      const appIdentity = getAppIdentity(app)
      const index = apps.findIndex(item => getAppIdentity(item) === appIdentity)
      if (index >= 0) {
        apps.splice(index, 1)
      } else {
        apps.push({ ...app, originalName: appIdentity, favorite: true })
      }
      apps.forEach((a, i) => {
        delete a.first
        delete a.final
        if (!i) {
          a.first = true
        }
        if (i === apps.length - 1) {
          a.final = true
        }
      })
      setFavoriteApps(apps)
    },
    [favoriteApps],
  )

  const moveLeft = useCallback(
    (app: AppItem) => {
      const apps = Array.from(favoriteApps)
      const index = apps.findIndex(item => getAppIdentity(item) === getAppIdentity(app))
      if (index > 0) {
        apps.splice(index, 1)
        apps.splice(index - 1, 0, { ...app })
        apps.forEach((a, i) => {
          delete a.first
          delete a.final
          if (!i) {
            a.first = true
          }
          if (i === apps.length - 1) {
            a.final = true
          }
        })
        setFavoriteApps(apps)
      }
    },
    [favoriteApps],
  )
  const moveRight = useCallback(
    (app: AppItem) => {
      const apps = Array.from(favoriteApps)
      const index = apps.findIndex(item => getAppIdentity(item) === getAppIdentity(app))
      if (index < apps.length - 1) {
        apps.splice(index, 1)
        apps.splice(index + 1, 0, { ...app })
        apps.forEach((a, i) => {
          delete a.first
          delete a.final
          if (!i) {
            a.first = true
          }
          if (i === apps.length - 1) {
            a.final = true
          }
        })
        setFavoriteApps(apps)
      }
    },
    [favoriteApps],
  )

  // hidden app
  const [hiddenApps, setHiddenApps] = useState(() => {
    let apps: Array<AppItem> = []
    try {
      apps = JSON.parse(localStorage.getItem('HELLO_NAV_HIDDEN')!) || []
      apps.forEach(a => (a.hidden = true))
    } catch (_) {}
    return apps
  })

  const hiddenAppNames = Array.from(hiddenApps).map(app => app.name)

  useEffect(() => {
    localStorage.setItem('HELLO_NAV_HIDDEN', JSON.stringify(Array.from(hiddenApps)))
  }, [hiddenApps])

  const toggleVisible = useCallback(
    (app: AppItem) => {
      const list = Array.from(hiddenApps)
      const index = list.findIndex(item => item.name === app.name)
      if (index >= 0) {
        list.splice(index, 1)
      } else {
        list.push({ ...app, hidden: true })
      }
      setHiddenApps(list)
    },
    [hiddenApps],
  )

  const [editingApp, setEditingApp] = useState<EditingApp | null>(null)
  const [editingOrigin, setEditingOrigin] = useState<HTMLElement | null>(null)
  const editingOriginElementRef = useRef<HTMLElement | null>(null)
  const restoreEditingOrigin = useCallback(() => {
    if (editingOriginElementRef.current) {
      editingOriginElementRef.current.style.visibility = ''
      editingOriginElementRef.current = null
    }
  }, [])
  const editApp = useCallback(
    (app: EditingApp, origin: HTMLElement | null) => {
      restoreEditingOrigin()
      setEditingOrigin(origin)
      // Keep the grid slot intact while the dialog's matching back face takes
      // over visually from the exact same rectangle.
      if (origin) {
        origin.style.visibility = 'hidden'
        editingOriginElementRef.current = origin
      }
      setEditingApp(app)
    },
    [restoreEditingOrigin],
  )
  const closeEditing = useCallback(() => {
    restoreEditingOrigin()
    setEditingApp(null)
    setEditingOrigin(null)
  }, [restoreEditingOrigin])

  useEffect(() => () => restoreEditingOrigin(), [restoreEditingOrigin])
  const saveEditedApp = useCallback(
    (app: EditableAppFields) => {
      if (!editingApp) return

      const originalName = getAppIdentity(editingApp)
      // Overrides are keyed by the immutable model name. This keeps favorites,
      // category entries, and renamed cards pointing at the same logical app.
      setAppOverrides(overrides => ({
        ...overrides,
        [originalName]: app,
      }))
      restoreEditingOrigin()
      setEditingApp(null)
      setEditingOrigin(null)
    },
    [editingApp, restoreEditingOrigin],
  )

  const value = {
    favoriteApps,
    favoriteAppNames,
    setFavoriteApps,
    toggleFavorite,
    moveLeft,
    moveRight,
    hiddenApps,
    hiddenAppNames,
    setHiddenApps,
    toggleVisible,
    customizeApp,
    editingApp,
    editingOrigin,
    editApp,
    closeEditing,
    saveEditedApp,
  }

  return <AppsContext.Provider value={value}>{children}</AppsContext.Provider>
}

export { AppsContext, AppsProvider }

const ThemeContext = createContext(false)

const ThemeProvider = ({ children }: PropsWithChildren) => {
  const [isDark, setIsDark] = useState(() => {
    return document.documentElement.classList.contains('theme--dark')
  })

  useEffect(() => {
    // Observe the root once so every card does not create its own MutationObserver.
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('theme--dark'))
    })

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })

    return () => observer.disconnect()
  }, [])

  return <ThemeContext.Provider value={isDark}>{children}</ThemeContext.Provider>
}

const useTheme = () => useContext(ThemeContext)

export { ThemeProvider, useTheme }
