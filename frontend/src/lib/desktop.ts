import { useMutation } from '@tanstack/react-query'
import type { UpdateStatus } from '@/api/types'

/**
 * The bridge the desktop app (Tauri) puts into its window. Only the Orbs server's own page may use it, and
 * only for the commands the app grants that page (see desktop/src-tauri/src/updater.rs).
 */
export interface DesktopBridge {
  invoke: (command: string, args?: Record<string, unknown>) => Promise<unknown>
}

/** Where on `window` the desktop app puts its bridge. */
export const DESKTOP_BRIDGE = '__TAURI_INTERNALS__'

function bridge(): DesktopBridge | undefined {
  if (typeof window === 'undefined') return undefined
  const internals = (window as unknown as Record<string, Partial<DesktopBridge> | undefined>)[DESKTOP_BRIDGE]
  return typeof internals?.invoke === 'function' ? (internals as DesktopBridge) : undefined
}

/** Whether this update can be installed in place: Orbs runs in the desktop app and a newer version is out. */
export function canInstallInPlace(status: UpdateStatus | undefined): boolean {
  return !!status?.updateAvailable && status.install === 'desktop' && !!bridge()
}

/**
 * Asks the desktop app to download the newest release, check its signature, install it and restart. When it
 * works the window closes and Orbs opens again on the new version, so the promise only settles on failure.
 */
export function useInstallUpdate() {
  return useMutation({
    mutationFn: async () => {
      const desktop = bridge()
      if (!desktop) throw new Error('Not running in the Orbs desktop app.')
      try {
        await desktop.invoke('install_update')
      } catch (problem) {
        // The desktop app rejects with a plain message.
        throw problem instanceof Error ? problem : new Error(String(problem))
      }
    },
  })
}
