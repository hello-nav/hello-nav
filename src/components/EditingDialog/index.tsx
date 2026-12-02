import { useCallback, useContext, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { Button, CloseButton, FieldError, Form, Input, Label, Spinner, Tabs, TextField } from '@heroui/react'
import { AppsContext, getOriginalApp, type EditingApp } from '../../hooks'
import type { EditableAppFields } from '../../utils/appOverrides'
import { AppIcon, AppIconPlaceholder, FrontCardContent, SettingsCardContent } from '../Cell'
import './index.less'

const CLOSE_FLIP_DURATION_MS = 520
const OPEN_FLIP_DURATION_MS = 600
const FLIP_EASING = 'cubic-bezier(0.6, 0.6, 0, 1)'
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const MAX_ICON_BYTES = 1024 * 1024
const MAX_ICON_SIZE_LABEL = '1 MB'
const AUTO_ICON_SIZE = 128
type IconMode = 'default' | 'auto' | 'url' | 'custom'

function getHomepageUrl(value: string) {
  try {
    const url = new URL(value.trim())
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname ? url : null
  } catch {
    return null
  }
}

function getAutoIconCandidates(homepage: string) {
  const pageUrl = getHomepageUrl(homepage)
  if (!pageUrl) return []

  const gstatic = new URL('https://t0.gstatic.com/faviconV2')
  gstatic.search = new URLSearchParams({
    client: 'chrome',
    drop_404_icon: 'true',
    size: String(AUTO_ICON_SIZE),
    min_size: '16',
    max_size: String(AUTO_ICON_SIZE * 2),
    fallback_opts: 'TYPE,SIZE,URL',
    url: pageUrl.origin,
  }).toString()

  const faviconIs = new URL(`https://favicon.is/${encodeURIComponent(pageUrl.hostname)}`)
  faviconIs.searchParams.set('larger', 'true')
  return [gstatic.href, faviconIs.href]
}

function isIconUrl(value: string) {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

async function decodeIcon(source: string | Blob) {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source)
  const image = new Image()
  image.referrerPolicy = 'no-referrer'
  image.src = url
  try {
    await image.decode()
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(url)
  }
}

function cardFlipAngle(rect: DOMRect) {
  return rect.left + rect.width / 2 > document.documentElement.clientWidth / 2 ? -180 : 180
}

function cardKeyframe(rect: DOMRect, angle: ReturnType<typeof cardFlipAngle>): Keyframe {
  return {
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    borderRadius: 'var(--nav-app-card-radius)',
    boxShadow: 'none',
    transform: `translate(0, 0) rotateY(${angle}deg)`,
  }
}

function currentKeyframe(panel: HTMLElement): Keyframe {
  const { width, height, left, top, borderRadius, boxShadow, transform } = getComputedStyle(panel)
  return { width, height, left, top, borderRadius, boxShadow, transform }
}

function expandedKeyframe(panel: HTMLElement): Keyframe {
  const rect = panel.getBoundingClientRect()
  return {
    ...currentKeyframe(panel),
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    transform: 'translate(0, 0) rotateY(0deg)',
  }
}

function createDraft(app: AppItem) {
  return {
    name: app.name,
    homepage: app.homepage,
    repository: app.repository ?? '',
    repositoryProvider: (app.repositoryProvider ?? 'auto') as RepositoryProvider | 'auto',
    keywords: app.keywords?.join(', ') ?? '',
    iconUrl: app.customIcon?.source === 'url' ? app.customIcon.url : '',
  }
}

function EditingDialogContent({ app, origin }: { app: EditingApp; origin: HTMLElement | null }) {
  const { closeEditing, customizeApp, saveEditedApp } = useContext(AppsContext)
  const original = getOriginalApp(app)
  const isFrontFace = origin?.classList.contains('app-front-face')
  // The closing flip should already show the saved values that the restored card will display.
  const cardApp = { ...customizeApp(app), isFiltering: app.isFiltering }
  const [draft, setDraft] = useState(() => createDraft(app))
  const [uploadedIcon, setUploadedIcon] = useState(() =>
    app.customIcon?.source === 'upload' ? app.customIcon.blob : undefined,
  )
  const [autoIcon, setAutoIcon] = useState(() => (app.customIcon?.source === 'auto' ? app.customIcon.url : ''))
  const [iconMode, setIconMode] = useState<IconMode>(() =>
    uploadedIcon ? 'custom' : autoIcon ? 'auto' : draft.iconUrl ? 'url' : 'default',
  )
  const [confirmedIconUrl, setConfirmedIconUrl] = useState(draft.iconUrl)
  const [iconLoading, setIconLoading] = useState(false)
  const [iconError, setIconError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const savingRef = useRef(false)
  const iconRequest = useRef(0)
  const iconFileRef = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const nameInputRef = useRef<HTMLInputElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const panelAnimationRef = useRef<Animation | null>(null)
  const openingAngleRef = useRef<ReturnType<typeof cardFlipAngle>>(180)
  const backdropAnimationRef = useRef<Animation | null>(null)
  const closingRef = useRef(false)

  const animateClosed = useCallback(
    (onClosed: () => void) => {
      if (closingRef.current) return
      closingRef.current = true
      const panel = panelRef.current
      const finish = () => {
        if (!panel?.isConnected) return
        // Restore the real card and remove its replica in the same paint.
        flushSync(onClosed)
        origin?.querySelector<HTMLElement>('.icon-edit, .app')?.focus({ preventScroll: true })
      }
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const target = origin?.isConnected ? origin.getBoundingClientRect() : null
      if (!panel || !target?.width || !target.height || reduceMotion) {
        finish()
        return
      }

      // Read the animated values before cancelling so early closes continue
      // from the exact pose currently on screen, including the flip angle.
      const opening = panelAnimationRef.current
      const from = opening ? currentKeyframe(panel) : expandedKeyframe(panel)
      // When interrupted, return along the same side of the opening flip.
      const angle = opening ? openingAngleRef.current : cardFlipAngle(target)
      const progress = opening?.effect?.getComputedTiming().progress ?? 1
      const duration = Math.max(100, CLOSE_FLIP_DURATION_MS * progress)
      opening?.cancel()

      const backdrop = backdropRef.current
      if (backdrop) {
        // Start at the current opacity if dismissal interrupts the opening fade.
        backdropAnimationRef.current = backdrop.animate(
          [{ opacity: getComputedStyle(backdrop).opacity }, { opacity: 0 }],
          {
            duration,
            easing: 'ease-out',
            fill: 'forwards',
          },
        )
      }

      const animation = panel.animate([from, cardKeyframe(target, angle)], {
        duration,
        easing: FLIP_EASING,
        fill: 'forwards',
      })
      panelAnimationRef.current = animation
      animation.finished.then(finish, () => {})
    },
    [origin],
  )

  const dismiss = useCallback(() => {
    if (!savingRef.current) animateClosed(closeEditing)
  }, [animateClosed, closeEditing])

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const layer = panel.parentElement
    // Keep the background inert throughout the visual transition, including
    // the frames before the form faces the user.
    const background = Array.from(layer?.parentElement?.children ?? []).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== layer && !element.inert,
    )
    background.forEach(element => {
      element.inert = true
    })

    const source = origin?.isConnected ? origin.getBoundingClientRect() : null
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (source?.width && source.height && !reduceMotion) {
      panel.focus({ preventScroll: true })
      openingAngleRef.current = cardFlipAngle(source)
      const animation = panel.animate([cardKeyframe(source, openingAngleRef.current), expandedKeyframe(panel)], {
        duration: OPEN_FLIP_DURATION_MS,
        easing: FLIP_EASING,
      })
      panelAnimationRef.current = animation
      animation.finished.then(
        () => {
          if (panelAnimationRef.current === animation) panelAnimationRef.current = null
          if (!closingRef.current && document.activeElement === panel)
            nameInputRef.current?.focus({ preventScroll: true })
        },
        () => {},
      )
    } else {
      nameInputRef.current?.focus({ preventScroll: true })
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        dismiss()
      } else if (event.key === 'Tab') {
        const controls = Array.from(
          panel.querySelectorAll<HTMLElement>(
            '.editing-dialog__surface :is(button, input, select, [tabindex]):not(:disabled, [aria-disabled="true"])',
          ),
        ).filter(control => control.tabIndex >= 0 && control.getClientRects().length > 0)
        const first = controls[0]
        const last = controls.at(-1)
        const active = document.activeElement
        if (!controls.some(control => control === active) || active === (event.shiftKey ? first : last)) {
          event.preventDefault()
          const next = event.shiftKey ? last : first
          next?.focus({ preventScroll: true })
        }
      }
    }
    document.addEventListener('keydown', onKeyDown)

    return () => {
      panelAnimationRef.current?.cancel()
      panelAnimationRef.current = null
      backdropAnimationRef.current?.cancel()
      backdropAnimationRef.current = null
      background.forEach(element => {
        element.inert = false
      })
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [dismiss, origin])

  const updateDraft = <Key extends keyof typeof draft>(field: Key, value: (typeof draft)[Key]) => {
    setDraft(current => ({ ...current, [field]: value }))
  }

  const loadIcon = async <Source,>(load: () => Promise<Source>, apply: (source: Source) => void, message: string) => {
    const request = ++iconRequest.current
    const isCurrent = () => request === iconRequest.current && !closingRef.current
    setIconLoading(true)
    setIconError('')
    try {
      const source = await load()
      if (isCurrent()) apply(source)
    } catch {
      if (isCurrent()) setIconError(message)
    } finally {
      if (isCurrent()) setIconLoading(false)
    }
  }

  const cancelIconLoad = () => {
    // Switching sources or editing the URL invalidates any in-flight preview.
    iconRequest.current += 1
    setIconLoading(false)
    setIconError('')
  }

  const loadAutoIcon = () => {
    const candidates = getAutoIconCandidates(draft.homepage)
    if (!candidates.length) {
      cancelIconLoad()
      setAutoIcon('')
      setIconError('Enter a valid HTTP or HTTPS homepage first.')
      return
    }

    void loadIcon(
      async () => {
        // Try providers serially so a working Gstatic result wins without
        // issuing an unnecessary request to the fallback service.
        for (const source of candidates) {
          try {
            await decodeIcon(source)
            return source
          } catch {
            // Continue with the next provider when an image cannot be decoded.
          }
        }
        throw new Error('No favicon provider returned a usable image.')
      },
      setAutoIcon,
      'Could not load an icon from Gstatic or Favicon.is.',
    )
  }

  const uploadIcon = (file: File) => {
    if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_ICON_BYTES) {
      cancelIconLoad()
      setIconError(`Choose a PNG, JPEG, WebP, or GIF up to ${MAX_ICON_SIZE_LABEL}.`)
      return
    }
    // Save the image bytes with their MIME type and leave out the local filename.
    const blob = file.slice(0, file.size, file.type)
    void loadIcon(
      async () => {
        await decodeIcon(blob)
        return blob
      },
      setUploadedIcon,
      'This image could not be opened.',
    )
  }

  const confirmIconUrl = () => {
    const url = draft.iconUrl.trim()
    if (!isIconUrl(url)) {
      setIconError('Enter an HTTPS image URL.')
      return
    }
    void loadIcon(
      async () => {
        await decodeIcon(url)
        return url
      },
      setConfirmedIconUrl,
      'Could not load an image from this URL.',
    )
  }

  const restoreDraft = () => {
    if (closingRef.current || savingRef.current) return
    cancelIconLoad()
    setIconMode('default')
    setUploadedIcon(undefined)
    setAutoIcon('')
    setConfirmedIconUrl('')
    setDraft(createDraft(original))
    setSaveError('')
  }

  const saveAndClose = async (overrides: EditableAppFields) => {
    if (closingRef.current || savingRef.current) return
    savingRef.current = true
    setIsSaving(true)
    setSaveError('')
    if (!(await saveEditedApp(overrides))) {
      savingRef.current = false
      setIsSaving(false)
      setSaveError('Changes could not be saved to this browser. Free up storage or try a smaller image.')
      return
    }
    animateClosed(closeEditing)
  }

  let iconPreview: AppCustomIcon | undefined
  if (iconMode === 'auto' && autoIcon) iconPreview = { source: 'auto', url: autoIcon }
  if (iconMode === 'url' && confirmedIconUrl) iconPreview = { source: 'url', url: confirmedIconUrl }
  if (iconMode === 'custom' && uploadedIcon) iconPreview = { source: 'upload', blob: uploadedIcon }
  const hasIconPreview = iconMode === 'default' ? !!original.icon : !!iconPreview

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (iconLoading || savingRef.current) return
    if (iconMode === 'url' && (!confirmedIconUrl || confirmedIconUrl !== draft.iconUrl.trim())) {
      setIconError('Load the URL with the check button before saving.')
      return
    }
    if (iconMode === 'custom' && !uploadedIcon) {
      setIconError('Upload an image before saving.')
      return
    }
    if (iconMode === 'auto' && !autoIcon) {
      setIconError('Fetch an icon from the homepage before saving.')
      return
    }

    const defaults = createDraft(original)
    const name = draft.name.trim()
    const homepage = draft.homepage.trim()
    const repository = draft.repository.trim()
    const keywords = [
      ...new Set(
        draft.keywords
          .split(/[,，、\n]/)
          .map(value => value.trim())
          .filter(Boolean),
      ),
    ]
    const provider = draft.repositoryProvider === 'auto' ? null : draft.repositoryProvider
    const overrides: EditableAppFields = {}
    if (draft.name !== defaults.name && name !== defaults.name) overrides.name = name
    if (draft.homepage !== defaults.homepage && homepage !== defaults.homepage) overrides.homepage = homepage
    if (draft.repository !== defaults.repository && repository !== defaults.repository)
      overrides.repository = repository
    if (repository && provider !== (original.repositoryProvider ?? null)) overrides.repositoryProvider = provider
    // Unchanged defaults may contain formatting that parsing would otherwise rewrite.
    if (draft.keywords !== defaults.keywords && JSON.stringify(keywords) !== JSON.stringify(original.keywords ?? [])) {
      overrides.keywords = keywords
    }
    if (iconPreview) overrides.customIcon = iconPreview
    void saveAndClose(overrides)
  }

  return (
    <div className="editing-dialog" role="presentation">
      <div ref={backdropRef} className="editing-dialog__backdrop" aria-hidden="true" />
      <section
        ref={panelRef}
        className="editing-dialog__panel"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="editing-dialog__surface">
          <div className="editing-dialog__header">
            <h2 id={titleId}>Edit app</h2>
            <CloseButton aria-label="Close editor" isDisabled={isSaving} onPress={dismiss} />
          </div>

          <Form className="editing-dialog__form" aria-busy={isSaving} validationBehavior="native" onSubmit={onSubmit}>
            <TextField
              className="editing-dialog__field"
              name="name"
              isRequired
              isDisabled={isSaving}
              fullWidth
              value={draft.name}
              onChange={value => updateDraft('name', value)}
              validate={value => (value.trim() ? null : 'Enter an app name.')}
            >
              <Label>Name</Label>
              <Input ref={nameInputRef} variant="secondary" fullWidth />
              <FieldError />
            </TextField>
            <TextField
              className="editing-dialog__field"
              name="homepage"
              type="url"
              isRequired
              isDisabled={isSaving}
              fullWidth
              value={draft.homepage}
              onChange={value => {
                updateDraft('homepage', value)
                if (iconMode === 'auto') cancelIconLoad()
                setAutoIcon('')
              }}
            >
              <Label>Homepage</Label>
              <Input variant="secondary" fullWidth />
              <FieldError />
            </TextField>
            <fieldset className="editing-dialog__appearance" disabled={isSaving}>
              <legend className="label">App icon</legend>
              <div className="editing-dialog__icon-picker">
                <div className="editing-dialog__icon-preview">
                  {hasIconPreview ? (
                    <AppIcon
                      name="Icon preview"
                      icon={original.icon}
                      iconDark={original.iconDark}
                      className={original.darkInvert ? 'dark-invert' : ''}
                      customIcon={iconPreview}
                    />
                  ) : iconLoading ? (
                    <AppIconPlaceholder />
                  ) : (
                    <span className="editing-dialog__icon-placeholder" aria-hidden="true">
                      ?
                    </span>
                  )}
                </div>
                <Tabs
                  className="editing-dialog__icon-tabs"
                  isDisabled={isSaving}
                  selectedKey={iconMode}
                  onSelectionChange={key => {
                    const nextMode = key as IconMode
                    cancelIconLoad()
                    setIconMode(nextMode)
                    if (nextMode === 'auto' && !autoIcon) loadAutoIcon()
                  }}
                >
                  <Tabs.ListContainer>
                    <Tabs.List aria-label="Icon source">
                      <Tabs.Tab id="default">
                        Default
                        <Tabs.Indicator />
                      </Tabs.Tab>
                      <Tabs.Tab id="url">
                        URL
                        <Tabs.Indicator />
                      </Tabs.Tab>
                      <Tabs.Tab id="custom">
                        Custom
                        <Tabs.Indicator />
                      </Tabs.Tab>
                      <Tabs.Tab id="auto">
                        Auto
                        <Tabs.Indicator />
                      </Tabs.Tab>
                    </Tabs.List>
                  </Tabs.ListContainer>
                  <Tabs.Panel id="default">
                    <p className="px-2 py-2 text-muted">Use the default icon</p>
                  </Tabs.Panel>
                  <Tabs.Panel id="auto">
                    <div className="editing-dialog__icon-controls">
                      <Button type="button" variant="secondary" isDisabled={iconLoading} onPress={loadAutoIcon}>
                        {autoIcon ? 'Refresh' : 'Fetch'}
                        {iconLoading && <Spinner role="status" size="sm" aria-hidden="true" />}
                      </Button>
                      <small className="editing-dialog__hint">Fetch from the Homepage URL</small>
                    </div>
                  </Tabs.Panel>
                  <Tabs.Panel id="url">
                    <div className="editing-dialog__icon-controls">
                      <TextField
                        className="editing-dialog__icon-url"
                        aria-label="Image URL"
                        fullWidth
                        value={draft.iconUrl}
                        onChange={value => {
                          cancelIconLoad()
                          updateDraft('iconUrl', value)
                        }}
                      >
                        <Input
                          type="url"
                          variant="secondary"
                          fullWidth
                          placeholder="https://example.com/icon.png"
                          onKeyDown={event => {
                            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                              event.preventDefault()
                              if (!iconLoading) confirmIconUrl()
                            }
                          }}
                        />
                      </TextField>
                      <Button
                        type="button"
                        variant="secondary"
                        isIconOnly
                        isDisabled={iconLoading}
                        aria-label="Load image URL"
                        onPress={confirmIconUrl}
                      >
                        <span aria-hidden="true">✓</span>
                      </Button>
                    </div>
                  </Tabs.Panel>
                  <Tabs.Panel id="custom">
                    <div className="editing-dialog__icon-controls">
                      <input
                        ref={iconFileRef}
                        type="file"
                        accept={IMAGE_TYPES.join(',')}
                        hidden
                        onChange={event => {
                          const file = event.currentTarget.files?.[0]
                          if (file) uploadIcon(file)
                          event.currentTarget.value = ''
                        }}
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        isDisabled={iconLoading}
                        onPress={() => iconFileRef.current?.click()}
                      >
                        Upload
                        {iconLoading && <Spinner role="status" size="sm" aria-hidden="true" />}
                      </Button>
                      <small className="editing-dialog__hint">Up to {MAX_ICON_SIZE_LABEL}</small>
                    </div>
                  </Tabs.Panel>
                </Tabs>
              </div>
              {iconError && (
                <p className="editing-dialog__error" role="alert">
                  {iconError}
                </p>
              )}
            </fieldset>
            <TextField
              className="editing-dialog__field"
              name="repository"
              type="url"
              isDisabled={isSaving}
              fullWidth
              value={draft.repository ?? ''}
              onChange={value => updateDraft('repository', value)}
            >
              <Label>Repository (optional)</Label>
              <Input variant="secondary" fullWidth />
              <FieldError />
            </TextField>

            {draft.repository.trim() && (
              <div className="editing-dialog__field">
                <label className="label" htmlFor={`${titleId}-repository-provider`}>
                  Repository type
                </label>
                <div className="editing-dialog__select">
                  <select
                    id={`${titleId}-repository-provider`}
                    className="input input--secondary input--full-width"
                    disabled={isSaving}
                    value={draft.repositoryProvider}
                    onChange={event =>
                      updateDraft('repositoryProvider', event.target.value as typeof draft.repositoryProvider)
                    }
                  >
                    <option value="auto">Auto-detect</option>
                    <option value="github">GitHub</option>
                    <option value="gitlab">GitLab</option>
                    <option value="generic">Other</option>
                  </select>
                </div>
              </div>
            )}

            <TextField
              className="editing-dialog__field"
              name="keywords"
              isDisabled={isSaving}
              fullWidth
              value={draft.keywords}
              onChange={value => updateDraft('keywords', value)}
            >
              <Label>Search keywords</Label>
              <Input variant="secondary" fullWidth placeholder="Separate keywords with commas" />
            </TextField>

            {saveError && (
              <p className="editing-dialog__error" role="alert">
                {saveError}
              </p>
            )}
            <div className="editing-dialog__actions">
              <Button type="button" variant="tertiary" isDisabled={isSaving} onPress={restoreDraft}>
                Restore
              </Button>
              <div className="flex-1"></div>
              <Button variant="tertiary" isDisabled={isSaving} onPress={dismiss}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isDisabled={iconLoading || isSaving}>
                {isSaving ? 'Saving…' : 'Save changes'}
              </Button>
            </div>
          </Form>
        </div>

        <div
          className={`editing-dialog__card-back ${isFrontFace ? 'app-front-face' : 'app-settings-face'}`}
          inert
          aria-hidden="true"
        >
          {isFrontFace ? <FrontCardContent app={cardApp} /> : <SettingsCardContent app={cardApp} />}
        </div>
      </section>
    </div>
  )
}

export default function EditingDialog() {
  const { editingApp, editingOrigin } = useContext(AppsContext)
  return editingApp ? (
    <EditingDialogContent key={editingApp.originalName || editingApp.name} app={editingApp} origin={editingOrigin} />
  ) : null
}
