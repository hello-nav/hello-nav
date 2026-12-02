declare global {
  type RepositoryProvider = 'github' | 'gitlab' | 'generic'

  type AppCustomIcon = { source: 'auto' | 'url'; url: string } | { source: 'upload'; blob: Blob }

  interface AppItem {
    name: string
    /** Stable key used when a customized display name differs from the model name. */
    originalName?: string
    homepage: string
    repository?: string
    repositoryProvider?: RepositoryProvider
    icon: string
    customIcon?: AppCustomIcon
    iconDark?: string
    keywords?: string[]
    darkInvert?: true
    lessRadius?: true
    favorite?: boolean
    hidden?: boolean
    first?: boolean
    final?: boolean
  }

  interface CateItem {
    title: string
    children: AppItem[]
  }

  type CategoryType = 'list' | 'category'
  type CategoryTypes = CategoryType[]

  interface LibraryMap {
    list: AppItem[]
    category: CateItem[]
  }

  interface FilterProps {
    onInput(e: React.ChangeEvent<HTMLInputElement>): void
    onClear(): void
    filterKey: string
    toggleType(): void
    toggleSetting(): void
    type: CategoryType
  }

  interface ContainWrapProp {
    list: AppItem[] | CateItem[]
    type: string
  }

  interface WithErrorProps {
    isError: boolean
    [propName: string]: any
  }
}

export {}
