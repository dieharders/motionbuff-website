import { useEffect, type RefObject } from 'react'

/**
 * WHICH GESTURE DISMISSED IT. Handed to `close` so a caller can tell the two apart; ignoring the
 * argument is the common case, and `() => setOpen(false)` still satisfies the type.
 *
 * It exists because FOCUS RESTORATION is only correct for one of them. Escape is a keyboard
 * gesture with nowhere else to send focus, so a popover that had focus inside it owes the focus
 * back to its trigger. An outside mousedown already names where focus is going — the browser moves
 * it to whatever was clicked, on the up-stroke — and grabbing it back to the trigger first would
 * be fighting the pointer for it. See `NavDropdown`.
 */
export type DismissReason = 'escape' | 'outside'

/**
 * Close an open popover on an outside click or on Escape.
 *
 * Its own hook rather than inline in `NavDropdown`: a menu that stays open after you click past
 * it, or that can't be escaped from the keyboard, is a real failure mode, and a second popover
 * should reuse this rather than rewrite it.
 *
 * `mousedown`, not `click`: a `click` listener fires after the button's own handler has already
 * toggled the state, so clicking the trigger while open would close and immediately reopen it.
 * Listening on the down-stroke means the outside check runs before any of that.
 *
 * The listeners are attached only while `open`, so a page full of closed menus costs nothing.
 */
export function useDismiss(
  open: boolean,
  close: (reason: DismissReason) => void,
  ref: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!open) return

    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close('outside')
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close('escape')
    }

    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close, ref])
}
