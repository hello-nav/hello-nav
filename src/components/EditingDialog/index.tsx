import { useCallback, useContext, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { Button, CloseButton, FieldError, Form, Input, Label, TextField } from '@heroui/react'
import { AppsContext, type EditingApp } from '../../hooks'
import { SettingsCardContent } from '../Cell'
import './index.less'

type EditableAppFields = Pick<AppItem, 'name' | 'homepage' | 'repository'>
const CLOSE_FLIP_DURATION_MS = 520
const OPEN_FLIP_DURATION_MS = 600
const FLIP_EASING = 'cubic-bezier(0.6, 0.6, 0, 1)'

function cardKeyframe(rect: DOMRect): Keyframe {
  return {
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    borderRadius: 'var(--nav-app-card-radius)',
    boxShadow: 'none',
    transform: 'translate(0, 0) rotateY(180deg)',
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

function EditingDialogContent({ app, origin }: { app: EditingApp; origin: HTMLElement | null }) {
  const { closeEditing, saveEditedApp } = useContext(AppsContext)
  const [draft, setDraft] = useState<EditableAppFields>({
    name: app.name,
    homepage: app.homepage,
    repository: app.repository || '',
  })
  const titleId = useId()
  const nameInputRef = useRef<HTMLInputElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const panelAnimationRef = useRef<Animation | null>(null)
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
        origin?.querySelector<HTMLButtonElement>('.icon-edit')?.focus({ preventScroll: true })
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

      const animation = panel.animate([from, cardKeyframe(target)], { duration, easing: FLIP_EASING, fill: 'forwards' })
      panelAnimationRef.current = animation
      animation.finished.then(finish, () => {})
    },
    [origin],
  )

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
      const animation = panel.animate([cardKeyframe(source), expandedKeyframe(panel)], {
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
        animateClosed(closeEditing)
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
  }, [animateClosed, closeEditing, origin])

  const updateDraft = (field: keyof EditableAppFields, value: string) => {
    setDraft(current => ({ ...current, [field]: value }))
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    animateClosed(() =>
      saveEditedApp({
        name: draft.name.trim(),
        homepage: draft.homepage.trim(),
        repository: draft.repository?.trim() || '',
      }),
    )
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
            <CloseButton aria-label="Close editor" onPress={() => animateClosed(closeEditing)} />
          </div>

          <Form className="editing-dialog__form" validationBehavior="native" onSubmit={onSubmit}>
            <TextField
              className="editing-dialog__field"
              name="name"
              isRequired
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
              fullWidth
              value={draft.homepage}
              onChange={value => updateDraft('homepage', value)}
            >
              <Label>Homepage</Label>
              <Input variant="secondary" fullWidth />
              <FieldError />
            </TextField>
            <TextField
              className="editing-dialog__field"
              name="repository"
              type="url"
              fullWidth
              value={draft.repository ?? ''}
              onChange={value => updateDraft('repository', value)}
            >
              <Label>Repository (optional)</Label>
              <Input variant="secondary" fullWidth />
              <FieldError />
            </TextField>

            <div className="editing-dialog__actions">
              <Button variant="tertiary" onPress={() => animateClosed(closeEditing)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save changes
              </Button>
            </div>
          </Form>
        </div>

        <div className="editing-dialog__card-back app-settings-face" inert aria-hidden="true">
          <SettingsCardContent app={app} />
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
