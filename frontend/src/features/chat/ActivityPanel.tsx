import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { skillsApi } from '@/api/endpoints'
import { keys, useTools } from '@/api/queries'
import type { ContextSource, Orb } from '@/api/types'
import { Icon } from '@/components/ui/icons'
import i18n from '@/i18n'
import { formatTime } from '@/lib/format'
import type { ActivityEntry, ToolActivity } from './useChat'
import styles from './chat.module.css'
import { MemoryTab } from './MemoryTab'

export const kindLabel = (kind: string) =>
  kind === 'text' || kind === 'url' || kind === 'file' ? i18n.t(`context.kinds.${kind}`) : kind

function when(at: number) {
  const seconds = Math.round((Date.now() - at) / 1000)
  if (seconds < 60) return i18n.t('activity.justNow')
  return formatTime(at)
}

const duration = (entry: ActivityEntry) =>
  entry.finishedAt
    ? i18n.t('activity.seconds', {
        value: ((entry.finishedAt - entry.startedAt) / 1000).toLocaleString(i18n.language, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }),
      })
    : undefined

function Item({
  tone,
  title,
  detail,
}: {
  tone: 'ok' | 'busy' | 'err' | 'dim'
  title: string
  detail: string
}) {
  const mark = { ok: '✓', busy: '…', err: '!', dim: '·' }[tone]
  return (
    <li className={styles.act}>
      <span className={styles.actIcon} data-tone={tone} aria-hidden="true">
        {mark}
      </span>
      <span className={styles.actText}>
        <span>{title}</span>
        <span className={styles.actDetail}>{detail}</span>
      </span>
    </li>
  )
}

/** "expression: 6*7" from the JSON arguments, short enough for one line. */
function describeArguments(json: string): string {
  try {
    const value = JSON.parse(json) as Record<string, unknown>
    const parts = Object.entries(value).map(
      ([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`,
    )
    return parts.join(', ') || i18n.t('activity.noInput')
  } catch {
    return json
  }
}

const clip = (text: string, max = 120) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

function ToolItem({ call }: { call: ToolActivity }) {
  const { t } = useTranslation()
  const input = describeArguments(call.arguments)
  if (call.result === undefined)
    return <Item tone="busy" title={t('activity.using', { tool: call.tool })} detail={clip(input)} />
  return (
    <Item
      tone={call.isError ? 'err' : 'ok'}
      title={
        call.decision === 'denied'
          ? t('activity.declined', { tool: call.tool })
          : call.isError
            ? t('activity.failed', { tool: call.tool })
            : call.decision === 'approved'
              ? t('activity.usedApproved', { tool: call.tool })
              : t('activity.used', { tool: call.tool })
      }
      detail={clip(`${input} → ${call.result}`)}
    />
  )
}

/** Saves the tools a finished reply used as a skill any orb can repeat. */
function SaveAsSkill({ conversationId, messageId }: { conversationId: string; messageId: string }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const save = useMutation({
    mutationFn: () => skillsApi.fromReply(conversationId, messageId, name),
    onSuccess: () => void client.invalidateQueries({ queryKey: keys.skills }),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    save.mutate()
  }

  if (save.isSuccess)
    return (
      <li className={styles.actDetail}>
        <Trans
          i18nKey="activity.savedSkill"
          values={{ name: save.data.name }}
          components={{ a: <Link to="/skills" /> }}
        />
      </li>
    )
  if (!open)
    return (
      <li>
        <button type="button" className={styles.actLink} onClick={() => setOpen(true)}>
          {t('activity.saveSkill')}
        </button>
      </li>
    )
  return (
    <li>
      <form className={styles.actForm} onSubmit={submit} aria-label={t('activity.saveAsSkill')}>
        <input
          className={styles.actInput}
          aria-label={t('activity.skillName')}
          placeholder={t('activity.skillName')}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className={styles.actLink} disabled={save.isPending}>
          {t('common.save')}
        </button>
      </form>
      {save.error && <span className={styles.actDetail}>{save.error.message}</span>}
    </li>
  )
}

function Reply({ entry, conversationId }: { entry: ActivityEntry; conversationId?: string }) {
  const { t } = useTranslation()
  const done = !!entry.finishedAt
  const repeatable =
    done &&
    !entry.failed &&
    entry.tools.some((call) => call.result !== undefined && !call.isError && call.decision !== 'denied')
  const where = [entry.provider, duration(entry)].filter(Boolean).join(' · ')
  return (
    <>
      {entry.failed ? (
        <Item
          tone="err"
          title={t('activity.couldNot', { model: entry.model })}
          detail={entry.provider ?? t('activity.seeMessage')}
        />
      ) : done ? (
        <Item tone="ok" title={t('activity.answered', { model: entry.model })} detail={where} />
      ) : (
        <Item
          tone="busy"
          title={t('activity.writing', { model: entry.model })}
          detail={entry.provider ?? t('activity.working')}
        />
      )}
      {[...entry.tools].reverse().map((call) => (
        <ToolItem key={call.callId} call={call} />
      ))}
      {[...entry.sources].reverse().map((s) => (
        <Item
          key={s.id}
          tone="ok"
          title={t('activity.read', { name: s.name })}
          detail={[
            kindLabel(s.kind),
            [
              s.passages
                ? t('activity.matching', { count: s.passages })
                : s.truncated
                  ? t('activity.firstPart')
                  : '',
              when(entry.startedAt),
            ]
              .filter(Boolean)
              .join(', '),
          ].join(' · ')}
        />
      ))}
      {repeatable && conversationId && <SaveAsSkill conversationId={conversationId} messageId={entry.id} />}
      {entry.sources.length === 0 && entry.tools.length === 0 && (
        <Item tone="dim" title={t('activity.noSources')} detail={t('activity.modelAlone')} />
      )}
    </>
  )
}

interface ActivityPanelProps {
  orb: Orb | undefined
  activity: ActivityEntry[]
  known: ContextSource[]
  /** The model that answers, as people see it in the picker. */
  model: string
  /** The saved chat, when there is one: replies in it can be saved as skills. */
  conversationId?: string
  open: boolean
  onClose: () => void
}

/** What the orb did: per reply, the sources it read and the model that wrote it. Newest on top. */
export function ActivityPanel({
  orb,
  activity,
  known,
  model,
  conversationId,
  open,
  onClose,
}: ActivityPanelProps) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'activity' | 'memory'>('activity')
  return (
    <aside className={styles.activity} data-open={open} aria-label={t('activity.title')}>
      <div className={styles.activityHead}>
        <div className={styles.panelTabs} role="tablist" aria-label={t('activity.panel')}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'activity'}
            className={styles.panelTab}
            onClick={() => setTab('activity')}
          >
            {t('activity.title')}
          </button>
          {orb && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'memory'}
              className={styles.panelTab}
              onClick={() => setTab('memory')}
            >
              {t('memory.title')}
            </button>
          )}
        </div>
        <button
          type="button"
          className={styles.panelClose}
          onClick={onClose}
          aria-label={t('activity.close')}
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      {tab === 'memory' && orb ? (
        <MemoryTab orb={orb} />
      ) : (
        <ActivityContent
          orb={orb}
          activity={activity}
          known={known}
          model={model}
          conversationId={conversationId}
        />
      )}
    </aside>
  )
}

/** Before the first reply: who answers, what it reads and which tools it may use. */
function Preview({ orb, model, known }: { orb: Orb | undefined; model: string; known: ContextSource[] }) {
  const { t } = useTranslation()
  const tools = useTools()
  const permissions = orb?.toolPermissions ?? {}
  const usable = (tools.data ?? []).filter(
    (tool) => (permissions[tool.name] ?? (tool.allowedByDefault ? 'allow' : 'ask')) !== 'block',
  )
  const shown = usable.slice(0, 4).map((tool) => tool.displayName || tool.name)
  const ready = known.filter((s) => s.status === 'ready').length
  return (
    <div className={styles.preview}>
      <p className={styles.activityEmpty}>
        {t('activity.empty', { name: orb?.name ?? t('orbs.editor.yourOrbInline') })}
      </p>
      <dl className={styles.previewList}>
        <div>
          <dt>{t('activity.preview.model')}</dt>
          <dd className="mono">{model}</dd>
        </div>
        <div>
          <dt>{t('activity.preview.reads')}</dt>
          <dd>
            {known.length === 0
              ? t('activity.preview.readsNothing')
              : t('activity.preview.readsCount', { count: known.length, ready })}
          </dd>
        </div>
        {tools.data && (
          <div>
            <dt>{t('activity.preview.tools')}</dt>
            <dd>
              {usable.length === 0
                ? t('activity.preview.noTools')
                : usable.length > shown.length
                  ? t('activity.preview.toolsMore', {
                      tools: shown.join(', '),
                      count: usable.length - shown.length,
                    })
                  : shown.join(', ')}
            </dd>
          </div>
        )}
      </dl>
    </div>
  )
}

function ActivityContent({
  orb,
  activity,
  known,
  model,
  conversationId,
}: Pick<ActivityPanelProps, 'orb' | 'activity' | 'known' | 'model' | 'conversationId'>) {
  const { t } = useTranslation()
  return (
    <>
      {activity.length === 0 ? (
        <Preview orb={orb} model={model} known={known} />
      ) : (
        <ol className={styles.actList} reversed>
          {[...activity].reverse().map((entry) => (
            <Reply key={entry.id} entry={entry} conversationId={conversationId} />
          ))}
        </ol>
      )}

      <div className={styles.knowsBox}>
        <h2 className={styles.panelLabel}>{t('activity.canRead')}</h2>
        {known.length === 0 ? (
          <p className={styles.activityEmpty}>{t('activity.nothing')}</p>
        ) : (
          <ul className={styles.knowsList}>
            {known.map((s) => (
              <li key={s.id}>
                <span className={styles.knowsDot} data-status={s.status} aria-hidden="true" />
                <span className={styles.knowsName}>{s.name}</span>
                <span className={styles.actDetail}>
                  {s.status === 'ready' ? kindLabel(s.kind) : t(`context.status.${s.status}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {orb && (
          <Link to={`/orbs/${orb.id}`} className={styles.knowsLink}>
            {t('activity.choose', { name: orb.name })}
          </Link>
        )}
      </div>
    </>
  )
}
