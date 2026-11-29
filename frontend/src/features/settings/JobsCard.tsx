import { useTranslation } from 'react-i18next'
import { useJobs } from '@/api/queries'
import type { Job } from '@/api/types'
import { Card, Chip, ErrorNotice } from '@/components/ui'
import { formatDateTime } from '@/lib/format'
import shared from '../shared.module.css'

const TONE: Record<Job['status'], 'neutral' | 'ok' | 'warn' | 'err'> = {
  pending: 'neutral',
  running: 'warn',
  succeeded: 'ok',
  failed: 'err',
}

const when = (iso: string) => formatDateTime(iso, 'short')

/** What ran in the background for you: schedules, syncs and housekeeping. */
export function JobsCard() {
  const { t } = useTranslation()
  const { data: jobs, error } = useJobs()
  return (
    <Card>
      <div className={shared.stack}>
        <h2>{t('jobs.title')}</h2>
        <ErrorNotice error={error} />
        {jobs && jobs.length === 0 && <p className={shared.muted}>{t('jobs.empty')}</p>}
        {jobs && jobs.length > 0 && (
          <ul className={shared.list} aria-label={t('jobs.listLabel')}>
            {jobs.map((job) => (
              <li key={job.id} className={shared.row}>
                <span className={shared.rowText}>
                  <span className="mono">{job.kind}</span>
                  <span className={shared.muted}>
                    {job.status === 'pending'
                      ? t('jobs.nextRun', { when: when(job.runAt) })
                      : when(job.finishedAt ?? job.runAt)}
                    {job.result ? ` · ${job.result}` : ''}
                    {job.lastError ? ` · ${job.lastError}` : ''}
                  </span>
                </span>
                <Chip tone={TONE[job.status]}>{t(`jobs.status.${job.status}`)}</Chip>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}
