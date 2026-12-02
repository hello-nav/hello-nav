import { useState, useEffect, createContext, useCallback, useContext, useRef, type PropsWithChildren } from 'react'
import libraryTree from '@hello-nav/model'
import { readAppOverrides, writeAppOverride, type EditableAppFields } from '../utils/appOverrides'
import { isLocalStorageEvent, readStoredJson, writePreference } from '../utils/storage'

const APP_OVERRIDES_CHANNEL = 'hello-nav:app-overrides'
const FAVORITE_STORAGE_KEY = 'HELLO_NAV_FAVORITE'
const HIDDEN_STORAGE_KEY = 'HELLO_NAV_HIDDEN'

export type EditingApp = AppItem & { isFiltering: boolean }

const getAppIdentity = (app: AppItem) => app.originalName || app.name
const originals = new Map(libraryTree.flatMap(category => category.children.map(app => [app.name, app] as const)))
export const getOriginalApp = (app: AppItem) => originals.get(getAppIdentity(app)) ?? app

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

const withoutCustomIcon = ({ customIcon, ...app }: AppItem): AppItem => app

function readStoredApps(key: string): AppItem[] {
  const stored = readStoredJson(key)
  if (!Array.isArray(stored)) return []
  return stored
    .filter(
      (app): app is AppItem =>
        isRecord(app) &&
        typeof app.name === 'string' &&
        typeof app.homepage === 'string' &&
        typeof app.icon === 'string',
    )
    .map(withoutCustomIcon)
}

function markFavorites(apps: AppItem[]): AppItem[] {
  return apps.map((app, index) => ({ ...app, favorite: true, first: index === 0, final: index === apps.length - 1 }))
}

function readHiddenApps(): AppItem[] {
  return readStoredApps(HIDDEN_STORAGE_KEY).map(app => ({ ...app, hidden: true }))
}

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
  appOverridesReady: false,
  editingApp: null as EditingApp | null,
  editingOrigin: null as HTMLElement | null,
  editApp: (app: EditingApp, origin: HTMLElement | null) => {},
  closeEditing: () => {},
  saveEditedApp: async (app: EditableAppFields): Promise<boolean> => false,
})

const AppsProvider = ({ children }: PropsWithChildren) => {
  const [appOverrides, setAppOverrides] = useState<Map<string, EditableAppFields> | null>(null)
  const appOverridesReady = appOverrides !== null
  const overrideReadId = useRef(0)
  const overrideChannel = useRef<BroadcastChannel | null>(null)

  const refreshAppOverrides = useCallback(async () => {
    const readId = ++overrideReadId.current
    try {
      const overrides = await readAppOverrides()
      if (readId === overrideReadId.current) setAppOverrides(overrides)
    } catch {
      // The catalog remains usable if the browser cannot open IndexedDB.
      if (readId === overrideReadId.current) setAppOverrides(current => current ?? new Map())
    }
  }, [])

  useEffect(() => {
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(APP_OVERRIDES_CHANNEL)
    overrideChannel.current = channel
    if (channel) channel.onmessage = refreshAppOverrides
    void refreshAppOverrides()

    return () => {
      overrideReadId.current += 1
      overrideChannel.current = null
      channel?.close()
    }
  }, [refreshAppOverrides])

  const customizeApp = useCallback(
    (app: AppItem): AppItem => {
      const originalName = getAppIdentity(app)
      const override = appOverrides?.get(originalName)
      // Favorites can contain old copies of edited fields. Start from the catalog
      // so clearing an override restores the same data in every view.
      const original = getOriginalApp(app)
      const base =
        app === original
          ? app
          : { ...original, favorite: app.favorite, first: app.first, final: app.final, hidden: app.hidden }
      if (!override) return base
      const { repositoryProvider, ...fields } = override
      return {
        ...base,
        ...fields,
        originalName,
        repositoryProvider: repositoryProvider === null ? undefined : (repositoryProvider ?? base.repositoryProvider),
      }
    },
    [appOverrides],
  )

  // favorite app
  const [favoriteApps, updateFavoriteApps] = useState(() => markFavorites(readStoredApps(FAVORITE_STORAGE_KEY)))
  const favoriteAppNames = favoriteApps.map(getAppIdentity)

  const setFavoriteApps = useCallback((apps: AppItem[]) => {
    const favorites = markFavorites(apps)
    updateFavoriteApps(favorites)
    writePreference(FAVORITE_STORAGE_KEY, JSON.stringify(favorites))
  }, [])

  const toggleFavorite = useCallback(
    (app: AppItem) => {
      const apps = Array.from(favoriteApps)
      const appIdentity = getAppIdentity(app)
      const index = apps.findIndex(item => getAppIdentity(item) === appIdentity)
      if (index >= 0) {
        apps.splice(index, 1)
      } else {
        apps.push({ ...withoutCustomIcon(getOriginalApp(app)), originalName: appIdentity, favorite: true })
      }
      setFavoriteApps(apps)
    },
    [favoriteApps, setFavoriteApps],
  )

  const moveLeft = useCallback(
    (app: AppItem) => {
      const apps = Array.from(favoriteApps)
      const index = apps.findIndex(item => getAppIdentity(item) === getAppIdentity(app))
      if (index > 0) {
        const [item] = apps.splice(index, 1)
        apps.splice(index - 1, 0, item)
        setFavoriteApps(apps)
      }
    },
    [favoriteApps, setFavoriteApps],
  )
  const moveRight = useCallback(
    (app: AppItem) => {
      const apps = Array.from(favoriteApps)
      const index = apps.findIndex(item => getAppIdentity(item) === getAppIdentity(app))
      if (index >= 0 && index < apps.length - 1) {
        const [item] = apps.splice(index, 1)
        apps.splice(index + 1, 0, item)
        setFavoriteApps(apps)
      }
    },
    [favoriteApps, setFavoriteApps],
  )

  // hidden app
  const [hiddenApps, updateHiddenApps] = useState(readHiddenApps)
  const hiddenAppNames = hiddenApps.map(getAppIdentity)

  const setHiddenApps = useCallback((apps: AppItem[]) => {
    updateHiddenApps(apps)
    writePreference(HIDDEN_STORAGE_KEY, JSON.stringify(apps))
  }, [])

  const toggleVisible = useCallback(
    (app: AppItem) => {
      const list = Array.from(hiddenApps)
      const index = list.findIndex(item => getAppIdentity(item) === getAppIdentity(app))
      if (index >= 0) {
        list.splice(index, 1)
      } else {
        list.push({ ...withoutCustomIcon(getOriginalApp(app)), originalName: getAppIdentity(app), hidden: true })
      }
      setHiddenApps(list)
    },
    [hiddenApps, setHiddenApps],
  )

  useEffect(() => {
    const syncPreferences = (event: StorageEvent) => {
      if (!isLocalStorageEvent(event)) return

      const { key } = event
      if (!key || key === FAVORITE_STORAGE_KEY) updateFavoriteApps(markFavorites(readStoredApps(FAVORITE_STORAGE_KEY)))
      if (!key || key === HIDDEN_STORAGE_KEY) updateHiddenApps(readHiddenApps())
    }

    window.addEventListener('storage', syncPreferences)
    return () => window.removeEventListener('storage', syncPreferences)
  }, [])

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
    async (app: EditableAppFields) => {
      if (!editingApp) return false

      const originalName = getAppIdentity(editingApp)
      const override = Object.keys(app).length ? app : undefined
      try {
        await writeAppOverride(originalName, override)
      } catch {
        return false
      }

      setAppOverrides(current => {
        const next = new Map(current)
        if (override) next.set(originalName, override)
        else next.delete(originalName)
        return next
      })
      // Read again after committing so an earlier cross-tab refresh cannot replace this save.
      void refreshAppOverrides()
      overrideChannel.current?.postMessage(null)
      return true
    },
    [editingApp, refreshAppOverrides],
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
    appOverridesReady,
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
    return document.documentElement.dataset.theme === 'dark'
  })

  useEffect(() => {
    // Observe the root once so every card does not create its own MutationObserver.
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.dataset.theme === 'dark')
    })

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })

    return () => observer.disconnect()
  }, [])

  return <ThemeContext.Provider value={isDark}>{children}</ThemeContext.Provider>
}

const useTheme = () => useContext(ThemeContext)

export { ThemeProvider, useTheme }
