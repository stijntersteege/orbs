import { useEffect, useRef, useState } from 'react'

const MENU_ITEMS = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]'
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'

const usable = (el: Element): el is HTMLElement =>
  el instanceof HTMLElement && !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true'

/** The button that opens the panel: a direct child of the wrapper that says it has a popup. */
const triggerOf = (wrapper: HTMLElement) =>
  Array.from(wrapper.children).find((el): el is HTMLElement => el.hasAttribute('aria-haspopup')) ?? null

/**
 * Open state for a small floating panel that closes on Escape or a click outside its wrapper.
 * Opening moves focus into the panel (the first menu item, unless something in it already took focus),
 * arrow keys, Home and End move between menu items, and closing puts focus back on the trigger
 * unless people clicked somewhere else.
 */
export function usePopover<T extends HTMLElement = HTMLDivElement>() {
  const [open, setOpen] = useState(false)
  const ref = useRef<T>(null)
  const restoreFocus = useRef(true)

  useEffect(() => {
    const wrapper = ref.current
    if (!open || !wrapper) return
    restoreFocus.current = true
    const trigger = triggerOf(wrapper)
    const panelItems = (selector: string) =>
      Array.from(wrapper.querySelectorAll(selector)).filter(
        (el): el is HTMLElement => usable(el) && el !== trigger,
      )

    // Something with autoFocus (a search box) may already hold focus; otherwise go to the first item.
    const active = document.activeElement
    if (!active || active === trigger || !wrapper.contains(active)) {
      ;(panelItems(MENU_ITEMS)[0] ?? panelItems(FOCUSABLE)[0])?.focus()
    }

    const onPointer = (e: PointerEvent) => {
      if (!wrapper.contains(e.target as Node)) {
        restoreFocus.current = false
        setOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onArrow = (e: KeyboardEvent) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (typing && (e.key === 'Home' || e.key === 'End')) return
      const items = panelItems(MENU_ITEMS)
      if (items.length === 0) return
      const at = items.indexOf(document.activeElement as HTMLElement)
      const last = items.length - 1
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? last
            : e.key === 'ArrowDown'
              ? at < 0 || at === last
                ? 0
                : at + 1
              : at <= 0
                ? last
                : at - 1
      e.preventDefault()
      items[next]!.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    wrapper.addEventListener('keydown', onArrow)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
      wrapper.removeEventListener('keydown', onArrow)
      // Focus was in the panel, or fell to the page when the panel went away: give it back to the trigger.
      const now = document.activeElement
      if (
        restoreFocus.current &&
        trigger?.isConnected &&
        (!now || now === document.body || wrapper.contains(now))
      )
        trigger.focus()
    }
  }, [open])

  return { open, setOpen, ref, toggle: () => setOpen((o) => !o), close: () => setOpen(false) }
}
