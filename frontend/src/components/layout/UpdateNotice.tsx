import { useTranslation } from 'react-i18next'
import { useAccount, useUpdateStatus } from '@/api/queries'
import type { UpdateStatus } from '@/api/types'
import { useSettings } from '@/app/SettingsContext'
import { Icon } from '@/components/ui/icons'
import { IS_DEMO } from '@/demo/mode'
import { canInstallInPlace, useInstallUpdate } from '@/lib/desktop'
import styles from './UpdateNotice.module.css'

/** The upgrade steps for servers, on the project website. */
export const UPGRADE_GUIDE = 'https://stijntersteege.github.io/orbs/docs/guides/self-hosting/#upgrading'

/** Where to get a new version: the installer for this computer, or how to upgrade a server. */
export function updateLinks(status: UpdateStatus) {
  const download = status.install === 'desktop' ? (status.downloadUrl ?? status.releaseUrl) : undefined
  return {
    download,
    guide: status.install === 'desktop' ? undefined : UPGRADE_GUIDE,
    notes: status.releaseUrl,
  }
}

/**
 * A quiet card in the corner when a newer Orbs is out, for the people who can install it (admins; the desktop
 * app's account is one). In the desktop app it installs the update in place and restarts. "Later" keeps that
 * version quiet until a newer one comes out. Turned off under Settings > General > Updates, which then only
 * checks when asked.
 */
export function UpdateNotice() {
  const { t } = useTranslation()
  const { settings, update } = useSettings()
  const { data: account } = useAccount()
  const watching = !IS_DEMO && settings.updateChecks && !!account?.user.isAdmin
  const { data: status } = useUpdateStatus(watching)
  const install = useInstallUpdate()

  if (!watching || !status?.updateAvailable || !status.latestVersion) return null
  if (settings.skippedUpdate === status.latestVersion) return null

  const later = () => update({ skippedUpdate: status.latestVersion })
  const links = updateLinks(status)
  const inPlace = canInstallInPlace(status)

  return (
    <aside className={styles.notice} aria-labelledby="update-title">
      <span className={styles.badge} aria-hidden="true">
        <Icon name="up" size={18} />
      </span>
      <div className={styles.body}>
        <strong id="update-title">{t('updates.available', { version: status.latestVersion })}</strong>
        <p>
          {t('updates.youHave', { version: status.currentVersion })} {t(`updates.how.${status.install}`)}
        </p>
        {install.isPending && <p aria-live="polite">{t('updates.installing')}</p>}
        {install.error && (
          <p role="alert" className={styles.problem}>
            {t('updates.installFailed', { problem: install.error.message })}
          </p>
        )}
        <div className={styles.actions}>
          {inPlace && (
            <button
              type="button"
              className={styles.primary}
              onClick={() => install.mutate()}
              disabled={install.isPending}
            >
              {t('updates.install')}
            </button>
          )}
          {links.download && (
            <a
              className={inPlace ? styles.link : styles.primary}
              href={links.download}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('updates.download')}
            </a>
          )}
          {links.guide && (
            <a className={styles.primary} href={links.guide} target="_blank" rel="noopener noreferrer">
              {t('updates.howTo')}
            </a>
          )}
          {links.notes && (
            <a className={styles.link} href={links.notes} target="_blank" rel="noopener noreferrer">
              {t('updates.whatsNew')}
            </a>
          )}
          <button type="button" className={styles.link} onClick={later}>
            {t('updates.later')}
          </button>
        </div>
      </div>
      <button type="button" className={styles.close} aria-label={t('common.close')} onClick={later}>
        <Icon name="close" size={16} />
      </button>
    </aside>
  )
}
