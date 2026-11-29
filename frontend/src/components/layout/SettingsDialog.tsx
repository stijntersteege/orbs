import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAccount } from '@/api/queries'
import { Icon } from '@/components/ui/icons'
import { SETTINGS_GROUPS } from './settingsSections'
import styles from './SettingsDialog.module.css'

/**
 * Settings, orbs, models and the rest open in one window over the chat, with its sections in a sidebar.
 * Each section keeps its own address (/models, /account, ...), so links and the back button keep working.
 */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { data: account } = useAccount()
  const dialog = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  }, [onClose])

  // A modal dialog keeps focus inside and makes the page behind it inert.
  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (!node.open) {
      if (typeof node.showModal === 'function') node.showModal()
      else node.setAttribute('open', '')
    }
    // Escape: close by leaving the settings route instead of letting the browser hide the dialog.
    const onCancel = (e: Event) => {
      e.preventDefault()
      close.current()
    }
    // A click on the backdrop lands on the dialog element itself.
    const onClick = (e: MouseEvent) => {
      if (e.target === node) close.current()
    }
    node.addEventListener('cancel', onCancel)
    node.addEventListener('click', onClick)
    return () => {
      node.removeEventListener('cancel', onCancel)
      node.removeEventListener('click', onClick)
    }
  }, [])

  const groups = SETTINGS_GROUPS.filter((group) => !group.admin || account?.user.isAdmin)

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="settings-title">
      <div className={styles.window}>
        <nav className={styles.nav} aria-label={t('settingsDialog.sections')}>
          <div className={styles.navHead}>
            <h2 id="settings-title" className={styles.title}>
              {t('settingsDialog.title')}
            </h2>
          </div>
          <div className={styles.groups}>
            {groups.map((group) => (
              <div key={group.key} className={styles.group}>
                <span className={styles.groupLabel}>{t(`settingsDialog.groups.${group.key}`)}</span>
                {group.items.map((item) => (
                  <NavLink
                    key={item.key}
                    to={item.to}
                    end={!item.prefix}
                    className={styles.item}
                    title={t(`nav.${item.key}.hint`)}
                  >
                    <Icon name={item.icon} size={18} />
                    <span>{t(`nav.${item.key}.label`)}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </div>
        </nav>
        {/* Keyed by address, so every section starts at its top. */}
        <div className={styles.content} key={pathname}>
          <button
            type="button"
            className={styles.close}
            aria-label={t('settingsDialog.close')}
            title={t('settingsDialog.close')}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
          <div className={styles.page}>
            <Outlet />
          </div>
        </div>
      </div>
    </dialog>
  )
}
