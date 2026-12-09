import { useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

const tabbable = 'a[href], button, input, [tabindex]'

export function Modal({ kind, titleId, onClose, children }: {
  kind: 'drawer' | 'palette'
  titleId: string
  onClose: () => void
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current!
    const opener = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])

  useLayoutEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>('[data-initial-focus]')?.focus({ preventScroll: true })
  }, [kind])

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
      className={`site-dialog site-dialog--${kind}`}
      aria-labelledby={titleId}
      aria-modal="true"
      data-lenis-prevent
      onKeyDown={cycleFocus}
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
      onClick={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
