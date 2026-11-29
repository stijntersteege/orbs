import { useTranslation } from 'react-i18next'
import { useAccount, useCheckForUpdates, useUpdateStatus } from '@/api/queries'
import { useSettings } from '@/app/SettingsContext'
import { updateLinks } from '@/components/layout/UpdateNotice'
import { Button, Card, Chip, ErrorNotice, Switch } from '@/components/ui'
import { canInstallInPlace, useInstallUpdate } from '@/lib/desktop'
import { formatDateTime } from '@/lib/format'
import shared from '../shared.module.css'

/**
 * The running version and whether a newer one is out, for admins. Automatic checks show a notice in the corner;
 * with them off, Orbs only looks when you press "Check now". The desktop app can install the update in place.
 */
export function UpdatesCard() {
  const { t } = useTranslation()
  const { settings, update } = useSettings()
  const { data: account } = useAccount()
  const admin = !!account?.user.isAdmin
  const { data: watched } = useUpdateStatus(admin && settings.updateChecks)
  const check = useCheckForUpdates()
  const status = check.data ?? watched
  const install = useInstallUpdate()

  if (!admin) return null

  const links = status ? updateLinks(status) : undefined
  const inPlace = canInstallInPlace(status)
  const line = !status
    ? t('updates.notChecked')
    : !status.enabled
      ? t('updates.off')
      : status.checkFailed
        ? t('updates.failed')
        : status.updateAvailable
          ? t('updates.available', { version: status.latestVersion })
          : t('updates.upToDate')

  return (
    <Card>
      <div className={shared.stack}>
        <h2>{t('updates.title')}</h2>
        <p className={shared.muted}>
          {t('updates.current', { version: status?.currentVersion ?? import.meta.env.VITE_ORBS_VERSION })}{' '}
          {status?.updateAvailable && <Chip tone="ok">{t('updates.new')}</Chip>}
        </p>
        <output className={shared.muted} aria-live="polite">
          {line}
          {status?.checkedAt && ` · ${t('updates.checkedAt', { when: formatDateTime(status.checkedAt) })}`}
        </output>
        {status?.updateAvailable && links && (
          <p className={shared.muted}>
            {t(`updates.how.${status.install}`)}{' '}
            {links.download && (
              <a href={links.download} target="_blank" rel="noopener noreferrer">
                {t('updates.download')}
              </a>
            )}
            {links.guide && (
              <a href={links.guide} target="_blank" rel="noopener noreferrer">
                {t('updates.howTo')}
              </a>
            )}
            {links.notes && (
              <>
                {' · '}
                <a href={links.notes} target="_blank" rel="noopener noreferrer">
                  {t('updates.whatsNew')}
                </a>
              </>
            )}
          </p>
        )}
        {status?.enabled !== false && (
          <Switch
            label={t('updates.automatic')}
            description={t('updates.automaticHint')}
            checked={settings.updateChecks}
            onChange={(updateChecks) => update({ updateChecks })}
          />
        )}
        <ErrorNotice error={check.error} />
        {install.isPending && (
          <p className={shared.muted} aria-live="polite">
            {t('updates.installing')}
          </p>
        )}
        {install.error && (
          <ErrorNotice error={new Error(t('updates.installFailed', { problem: install.error.message }))} />
        )}
        {status?.enabled !== false && (
          <div className={shared.actions}>
            {inPlace && (
              <Button variant="primary" onClick={() => install.mutate()} disabled={install.isPending}>
                {t('updates.install')}
              </Button>
            )}
            <Button onClick={() => check.mutate()} disabled={check.isPending || install.isPending}>
              {check.isPending ? t('updates.checking') : t('updates.checkNow')}
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}
