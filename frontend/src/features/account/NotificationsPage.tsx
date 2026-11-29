import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/ui'
import shared from '../shared.module.css'
import { NotificationsCard } from './NotificationsCard'

/** When orbs may notify you, on which devices, and when they keep quiet. */
export function NotificationsPage() {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader title={t('nav.notifications.label')} subtitle={t('notifications.subtitle')} />
      <div className={shared.stack} style={{ maxWidth: 760 }}>
        <NotificationsCard />
      </div>
    </>
  )
}
