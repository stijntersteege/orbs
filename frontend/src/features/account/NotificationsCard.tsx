import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { notificationsApi } from '@/api/endpoints'
import { keys, useNotificationSettings } from '@/api/queries'
import type { NotificationSettings } from '@/api/types'
import { Button, Card, ErrorNotice, Spinner, TextField } from '@/components/ui'
import { localTimeZone, TimeZoneSelect } from '@/components/ui/TimeZoneSelect'
import { currentPushEndpoint, pushSupported, subscribeToPush } from '@/lib/push'
import shared from '../shared.module.css'

/** Notifications on this device, and quiet hours when they wait. */
export function NotificationsCard() {
  const { t } = useTranslation()
  const { data: settings, error } = useNotificationSettings()
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: keys.notifications })
  const [enabledHere, setEnabledHere] = useState(false)

  useEffect(() => {
    void currentPushEndpoint().then((endpoint) => setEnabledHere(!!endpoint))
  }, [])

  const enable = useMutation({
    mutationFn: async () => {
      const { publicKey } = await notificationsApi.key()
      const subscription = await subscribeToPush(publicKey)
      await notificationsApi.subscribe({
        endpoint: subscription.endpoint!,
        keys: { p256dh: subscription.keys!.p256dh!, auth: subscription.keys!.auth! },
      })
    },
    onSuccess: () => {
      setEnabledHere(true)
      void refresh()
    },
  })
  const test = useMutation({ mutationFn: notificationsApi.test })

  return (
    <>
      <Card>
        <div className={shared.stack}>
          <h2>{t('notifications.thisDevice')}</h2>
          <p className={shared.muted}>
            {t('notifications.intro')}
            {settings && ` ${t('notifications.devices', { count: settings.devices })}`}
          </p>
          <div className={shared.actions}>
            {pushSupported() ? (
              <Button onClick={() => enable.mutate()} disabled={enable.isPending || enabledHere}>
                {enabledHere ? t('notifications.onHere') : t('notifications.turnOn')}
              </Button>
            ) : (
              <span className={shared.muted}>{t('notifications.unsupported')}</span>
            )}
            <Button variant="ghost" onClick={() => test.mutate()} disabled={test.isPending}>
              {t('notifications.sendTest')}
            </Button>
            {test.data && (
              <output className={shared.muted}>
                {t('notifications.sent', { count: test.data.delivered })}
              </output>
            )}
          </div>
          <ErrorNotice error={error ?? enable.error ?? test.error} />
        </div>
      </Card>
      <Card>
        {settings ? <QuietHoursForm settings={settings} onSaved={refresh} /> : !error && <Spinner />}
      </Card>
    </>
  )
}

function QuietHoursForm({ settings, onSaved }: { settings: NotificationSettings; onSaved: () => void }) {
  const { t } = useTranslation()
  const [from, setFrom] = useState(settings.quietFrom ?? '')
  const [until, setUntil] = useState(settings.quietUntil ?? '')
  const [timeZone, setTimeZone] = useState(settings.quietFrom ? settings.timeZone : localTimeZone)
  const save = useMutation({
    mutationFn: () =>
      notificationsApi.saveSettings({
        quietFrom: from || undefined,
        quietUntil: until || undefined,
        timeZone,
      }),
    onSuccess: onSaved,
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  return (
    <form className={shared.stack} onSubmit={submit} aria-label={t('notifications.quietHours')}>
      <h2>{t('notifications.quietHours')}</h2>
      <p className={shared.muted}>{t('notifications.quietIntro')}</p>
      <div className={shared.grid2}>
        <TextField
          label={t('notifications.from')}
          type="time"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextField
          label={t('notifications.until')}
          type="time"
          value={until}
          onChange={(e) => setUntil(e.target.value)}
        />
      </div>
      <TimeZoneSelect label={t('timeZone.label')} value={timeZone} onChange={setTimeZone} />
      <ErrorNotice error={save.error} />
      <div className={shared.actions}>
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {t('notifications.saveQuiet')}
        </Button>
        {save.isSuccess && <output className={shared.muted}>{t('common.saved')}</output>}
      </div>
    </form>
  )
}
