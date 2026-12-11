import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import type { AnimationEvent, KeyboardEvent, ReactNode, SyntheticEvent } from 'react'

const tabbable = 'a[href], button, input, select, textarea, video[controls], [tabindex]'
const exitFallback = { drawer: 380, palette: 240, ticket: 280 }

export function Modal({ kind, titleId, closing = false, onClose, onExited, children }: {
  kind: 'drawer' | 'palette' | 'ticket'
  titleId: string
  closing?: boolean
  onClose: () => void
  onExited: () => void
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const exitedRef = useRef(false)
  const unmountingRef = useRef(false)

  const finishExit = useCallback(() => {
    if (exitedRef.current) return
    exitedRef.current = true
    onExited()
  }, [onExited])

  useLayoutEffect(() => {
    const dialog = dialogRef.current!
    const opener = document.activeElement
    unmountingRef.current = false
    dialog.showModal()
    return () => {
      unmountingRef.current = true
      if (dialog.open) dialog.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  useLayoutEffect(() => {
    if (!closing) {
      exitedRef.current = false
      dialogRef.current?.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true })
    }
  }, [kind, closing])

  useEffect(() => {
    if (!closing) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finishExit()
      return
    }
    // Fallback timer guarantees unmount even if an animation is interrupted or skipped.
    const timer = window.setTimeout(finishExit, exitFallback[kind])
    return () => window.clearTimeout(timer)
  }, [closing, kind, finishExit])

  function handleAnimationEnd(event: AnimationEvent<HTMLDialogElement>) {
    if (
      closing
      && event.target === event.currentTarget
      && event.animationName === `${kind}-exit`
    ) {
      finishExit()
    }
  }

  function handleDialogClose(event: SyntheticEvent<HTMLDialogElement>) {
    // A queued close event can arrive after Strict Mode has reopened the dialog.
    if (!unmountingRef.current && !event.currentTarget.open) finishExit()
  }

  function cycleFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab' || event.defaultPrevented) return
    const elements = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(tabbable))
      .filter(element => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length)
    const first = elements[0]
    const last = elements.at(-1)
    const active = document.activeElement
    if (event.shiftKey ? active === first : active === last) {
      event.preventDefault()
      const next = event.shiftKey ? last : first
      next?.focus()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      data-closing={closing ? 'true' : undefined}
      className={`site-dialog site-dialog--${kind}`}
      aria-labelledby={titleId}
      aria-modal="true"
      data-lenis-prevent
      onAnimationEnd={handleAnimationEnd}
      onClose={handleDialogClose}
      onKeyDownCapture={event => {
        if (closing && event.key !== 'Escape' && !((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}
      onKeyDown={cycleFocus}
      onCancel={event => {
        event.preventDefault()
        if (!closing) onClose()
      }}
      onClick={event => {
        if (!closing && event.target === event.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
