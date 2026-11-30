import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { apiBase } from '@/api/client'
import { schedulesApi } from '@/api/endpoints'
import { keys, useIntegrations, useOrbs, useSchedules } from '@/api/queries'
import type { Schedule, TriggerKind } from '@/api/types'
import {
  Button,
  Card,
  Chip,
  ErrorNotice,
  PageHeader,
  SelectField,
  Spinner,
  TextArea,
  TextField,
} from '@/components/ui'
import { Icon } from '@/components/ui/icons'
import { localTimeZone, TimeZoneSelect } from '@/components/ui/TimeZoneSelect'
import i18n from '@/i18n'
import { formatDateTime } from '@/lib/format'
import shared from '../shared.module.css'

const TRIGGERS: TriggerKind[] = ['time', 'webhook', 'rss', 'email']

const PRESETS = [
  { key: 'daily', cron: '0 8 * * *' },
  { key: 'monday', cron: '0 9 * * 1' },
  { key: 'weekdays', cron: '30 17 * * 1-5' },
  { key: 'hourly', cron: '0 * * * *' },
] as const

const when = (iso?: string) => (iso ? formatDateTime(iso) : '—')

function describe(s: Schedule): string {
  switch (s.trigger) {
    case 'time':
      return i18n.t('schedules.describe.time', { cron: s.cron, zone: s.timeZone, when: when(s.nextCheckAt) })
    case 'webhook':
      return i18n.t('schedules.describe.webhook')
    case 'rss':
      return i18n.t('schedules.describe.rss', { url: s.feedUrl })
    case 'email':
      return i18n.t('schedules.describe.email')
  }
}

/** Orbs that work on their own: at set times, on a webhook, or when something new arrives. */
export function SchedulesPage() {
  const { t } = useTranslation()
  const schedules = useSchedules()
  const orbs = useOrbs()
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: keys.schedules })
  const [webhook, setWebhook] = useState<string | null>(null)

  return (
    <>
      <PageHeader title={t('nav.schedules.label')} subtitle={t('schedules.subtitle')} />
      <div className={shared.stack} style={{ maxWidth: 760 }}>
        {webhook && (
          <Card>
            <div className={shared.stack}>
              <h2>{t('schedules.webhookTitle')}</h2>
              <p className={shared.muted}>{t('schedules.webhookBody')}</p>
              <code className="mono" style={{ wordBreak: 'break-all' }}>
                {webhook}
              </code>
              <div className={shared.actions}>
                <Button small onClick={() => void navigator.clipboard?.writeText(webhook)}>
                  {t('schedules.copy')}
                </Button>
                <Button small variant="ghost" onClick={() => setWebhook(null)}>
                  {t('schedules.done')}
                </Button>
              </div>
            </div>
          </Card>
        )}

        <Card>
          {schedules.isPending && <Spinner />}
          <ErrorNotice error={schedules.error} />
          {schedules.data?.length === 0 && (
            <p className={shared.muted}>
              {orbs.data && orbs.data.length === 0 ? (
                <Trans i18nKey="schedules.needsOrb" components={{ a: <Link to="/orbs/new" /> }} />
              ) : (
                t('schedules.empty')
              )}
            </p>
          )}
          <ul className={shared.list} aria-label={t('nav.schedules.label')}>
            {schedules.data?.map((s) => (
              <ScheduleRow
                key={s.id}
                schedule={s}
                orbs={orbs.data?.map((o) => ({ id: o.id, name: o.name })) ?? []}
                onChange={refresh}
              />
            ))}
          </ul>
        </Card>

        {orbs.data && orbs.data.length > 0 && (
          <ScheduleForm
            orbs={orbs.data.map((o) => ({ id: o.id, name: o.name }))}
            onSaved={(s) => {
              if (s.webhookPath) setWebhook(`${apiBase() || window.location.origin}${s.webhookPath}`)
              void refresh()
            }}
          />
        )}
      </div>
    </>
  )
}

/** The fields a schedule is saved with, for changing just one of them. */
const toRequest = (s: Schedule) => ({
  orbId: s.orbId,
  name: s.name,
  prompt: s.prompt,
  trigger: s.trigger,
  cron: s.cron,
  timeZone: s.timeZone,
  feedUrl: s.feedUrl,
  integrationId: s.integrationId,
  isEnabled: s.isEnabled,
})

function ScheduleRow({
  schedule,
  orbs,
  onChange,
}: {
  schedule: Schedule
  orbs: { id: string; name: string }[]
  onChange: () => void
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const orbName = orbs.find((o) => o.id === schedule.orbId)?.name ?? t('channels.orb')
  const run = useMutation({ mutationFn: () => schedulesApi.run(schedule.id) })
  const remove = useMutation({ mutationFn: () => schedulesApi.remove(schedule.id), onSuccess: onChange })
  const toggle = useMutation({
    mutationFn: () =>
      schedulesApi.update(schedule.id, { ...toRequest(schedule), isEnabled: !schedule.isEnabled }),
    onSuccess: onChange,
  })
  if (editing && orbs.length > 0)
    return (
      <li className={shared.editBox}>
        <ScheduleForm
          orbs={orbs}
          existing={schedule}
          onSaved={() => {
            setEditing(false)
            onChange()
          }}
        />
        <div>
          <Button small variant="ghost" onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      </li>
    )
  return (
    <li className={shared.row}>
      <span className={shared.rowText}>
        <strong>
          {schedule.name} <Chip>{orbName}</Chip>{' '}
          {!schedule.isEnabled && <Chip tone="warn">{t('schedules.off')}</Chip>}
        </strong>
        <span className={shared.muted}>{describe(schedule)}</span>
        <span className={shared.muted}>
          {t('schedules.lastRun', { when: when(schedule.lastRunAt) })}
          {schedule.conversationId && (
            <>
              {' · '}
              <Link to={`/orbs/${schedule.orbId}/chat/${schedule.conversationId}`}>
                {t('orbs.editor.openChat')}
              </Link>
            </>
          )}
        </span>
        {run.isSuccess && <span className={shared.muted}>{t('schedules.started')}</span>}
      </span>
      <Button small onClick={() => run.mutate()} disabled={run.isPending}>
        {t('schedules.runNow')}
      </Button>
      <Button small onClick={() => setEditing(true)}>
        {t('common.edit')}
      </Button>
      <Button small variant="ghost" onClick={() => toggle.mutate()} disabled={toggle.isPending}>
        {schedule.isEnabled ? t('schedules.pause') : t('schedules.resume')}
      </Button>
      <Button
        small
        variant="ghost"
        aria-label={t('schedules.delete', { name: schedule.name })}
        onClick={() => remove.mutate()}
      >
        <Icon name="trash" />
      </Button>
    </li>
  )
}

/** Creates a schedule, or changes one (`existing`). A webhook keeps its address when edited. */
function ScheduleForm({
  orbs,
  existing,
  onSaved,
}: {
  orbs: { id: string; name: string }[]
  existing?: Schedule
  onSaved: (schedule: Schedule) => void
}) {
  const { t } = useTranslation()
  const integrations = useIntegrations()
  const emailAccounts = integrations.data?.filter((i) => i.kind === 'email') ?? []
  const [orbId, setOrbId] = useState(existing?.orbId ?? orbs[0]!.id)
  const [name, setName] = useState(existing?.name ?? '')
  const [prompt, setPrompt] = useState(existing?.prompt ?? '')
  const [trigger, setTrigger] = useState<TriggerKind>(existing?.trigger ?? 'time')
  const [cron, setCron] = useState(existing?.cron ?? PRESETS[1]!.cron)
  const [timeZone, setTimeZone] = useState(existing?.timeZone ?? localTimeZone)
  const [feedUrl, setFeedUrl] = useState(existing?.feedUrl ?? '')
  const [integrationId, setIntegrationId] = useState(existing?.integrationId ?? '')

  const create = useMutation({
    mutationFn: () => {
      const body = {
        orbId,
        name,
        prompt,
        trigger,
        cron: trigger === 'time' ? cron : undefined,
        timeZone: trigger === 'time' ? timeZone : undefined,
        feedUrl: trigger === 'rss' ? feedUrl : undefined,
        integrationId: trigger === 'email' ? integrationId || emailAccounts[0]?.id : undefined,
        isEnabled: existing?.isEnabled ?? true,
      }
      return existing ? schedulesApi.update(existing.id, body) : schedulesApi.create(body)
    },
    onSuccess: (s) => {
      if (!existing) {
        setName('')
        setPrompt('')
      }
      onSaved(s)
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    create.mutate()
  }

  const form = (
    <form
      className={shared.stack}
      onSubmit={submit}
      aria-label={existing ? t('schedules.editLabel', { name: existing.name }) : t('schedules.new')}
    >
      <h2>{existing ? t('schedules.editLabel', { name: existing.name }) : t('schedules.new')}</h2>
      <div className={shared.grid2}>
        <SelectField label={t('channels.orb')} value={orbId} onChange={(e) => setOrbId(e.target.value)}>
          {orbs.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t('common.name')}
          required
          value={name}
          placeholder={t('schedules.namePlaceholder')}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <TextArea
        label={t('schedules.prompt')}
        required
        rows={3}
        value={prompt}
        placeholder={t('schedules.promptPlaceholder')}
        onChange={(e) => setPrompt(e.target.value)}
      />
      <SelectField
        label={t('schedules.when')}
        value={trigger}
        onChange={(e) => setTrigger(e.target.value as TriggerKind)}
      >
        {TRIGGERS.map((kind) => (
          <option key={kind} value={kind}>
            {t(`schedules.triggers.${kind}`)}
          </option>
        ))}
      </SelectField>
      {trigger === 'time' && (
        <>
          <div className={shared.actions}>
            {PRESETS.map((p) => (
              <Button
                key={p.cron}
                small
                variant={p.cron === cron ? 'primary' : 'secondary'}
                onClick={() => setCron(p.cron)}
              >
                {t(`schedules.presets.${p.key}`)}
              </Button>
            ))}
          </div>
          <div className={shared.grid2}>
            <TextField
              label={t('schedules.cron')}
              value={cron}
              onChange={(e) => setCron(e.target.value)}
              hint={t('schedules.cronHint')}
            />
            <TimeZoneSelect label={t('timeZone.label')} value={timeZone} onChange={setTimeZone} />
          </div>
        </>
      )}
      {trigger === 'rss' && (
        <TextField
          label={t('schedules.feed')}
          type="url"
          required
          value={feedUrl}
          placeholder="https://example.com/feed.xml"
          onChange={(e) => setFeedUrl(e.target.value)}
          hint={t('schedules.feedHint')}
        />
      )}
      {trigger === 'email' &&
        (emailAccounts.length === 0 ? (
          <p className={shared.muted}>
            {t('schedules.noEmail')} <Link to="/tools">{t('nav.tools.label')}</Link>
          </p>
        ) : (
          <SelectField
            label={t('schedules.emailAccount')}
            value={integrationId || emailAccounts[0]!.id}
            onChange={(e) => setIntegrationId(e.target.value)}
          >
            {emailAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </SelectField>
        ))}
      {trigger === 'webhook' && <p className={shared.muted}>{t('schedules.webhookHint')}</p>}
      <ErrorNotice error={create.error} />
      <div className={shared.actions}>
        <Button type="submit" variant="primary" disabled={create.isPending}>
          {existing ? t('common.saveChanges') : t('schedules.create')}
        </Button>
      </div>
    </form>
  )
  // In a list row it opens in place; on its own it gets a card.
  return existing ? form : <Card>{form}</Card>
}
