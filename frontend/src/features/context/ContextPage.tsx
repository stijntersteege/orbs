import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import {
  useContextKinds,
  useContextSources,
  useDeleteContextSource,
  useOrbs,
  useSaveContextSource,
  useSyncContextSource,
  useUploadContextFile,
} from '@/api/queries'
import type { ContextKind, ContextSource, SyncInterval } from '@/api/types'
import {
  Button,
  ButtonLink,
  Card,
  Chip,
  EmptyState,
  ErrorNotice,
  PageHeader,
  SelectField,
  Spinner,
  TextArea,
  TextField,
} from '@/components/ui'
import { Icon, type IconName } from '@/components/ui/icons'
import i18n from '@/i18n'
import { formatNumber } from '@/lib/format'
import styles from '../shared.module.css'

const KIND_ICON: Record<string, IconName> = { text: 'note', url: 'globe', file: 'file' }

function statusChip(source: ContextSource) {
  if (source.status === 'ready') return <Chip tone="ok">● {i18n.t('context.synced')}</Chip>
  if (source.status === 'failed') return <Chip tone="err">{i18n.t('context.failed')}</Chip>
  return <Chip tone="warn">◐ {i18n.t('context.pending')}</Chip>
}

function AddSourceForm({ kinds, onDone }: { kinds: ContextKind[]; onDone: () => void }) {
  const { t } = useTranslation()
  const [kind, setKind] = useState(kinds[0]?.kind ?? 'text')
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [input, setInput] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [syncEvery, setSyncEvery] = useState<SyncInterval>('daily')
  const save = useSaveContextSource()
  const upload = useUploadContextFile()
  const selected = kinds.find((k) => k.kind === kind)
  const isFile = kind === 'file'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (isFile) {
      if (!file) return
      await upload.mutateAsync({ file, name: name || undefined })
    } else {
      await save.mutateAsync({
        body: {
          name,
          kind,
          location: location || undefined,
          input: input || undefined,
          syncEvery: selected?.usesLocation ? syncEvery : undefined,
        },
      })
    }
    onDone()
  }

  return (
    <Card>
      <form className={styles.stack} onSubmit={submit} aria-label={t('context.add')}>
        <h2>{t('context.add')}</h2>
        <fieldset className={styles.kindGrid}>
          <legend className="visually-hidden">{t('context.kind')}</legend>
          {kinds.map((k) => (
            <label key={k.kind} className={styles.kind}>
              <input
                type="radio"
                name="kind"
                className="visually-hidden"
                checked={k.kind === kind}
                onChange={() => setKind(k.kind)}
              />
              <Icon name={KIND_ICON[k.kind] ?? 'plug'} />
              <strong>{k.displayName}</strong>
              <span className={styles.muted}>{k.description}</span>
            </label>
          ))}
        </fieldset>
        {isFile && (
          <label className={styles.fileDrop}>
            <span>{file ? file.name : t('context.chooseFile')}</span>
            <input
              type="file"
              aria-label={t('context.file')}
              accept=".pdf,.docx,.md,.markdown,.txt,.csv,.json,.html,.png,.jpg,.jpeg,.gif,.webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        )}
        <TextField
          label={t('common.name')}
          value={name}
          required={!isFile}
          hint={isFile ? t('context.nameHint') : undefined}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('context.namePlaceholder')}
        />
        {selected?.usesLocation && (
          <TextField
            label={t('context.link')}
            type="url"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="https://example.com/docs"
          />
        )}
        {selected?.usesLocation && (
          <SelectField
            label={t('context.keepInSync')}
            value={syncEvery}
            onChange={(e) => setSyncEvery(e.target.value as SyncInterval)}
            hint={t('context.keepInSyncHint')}
          >
            <option value="off">{t('context.sync.off')}</option>
            <option value="hourly">{t('context.sync.hourly')}</option>
            <option value="daily">{t('context.sync.daily')}</option>
            <option value="weekly">{t('context.sync.weekly')}</option>
          </SelectField>
        )}
        {selected?.usesInput && (
          <TextArea
            label={t('context.content')}
            required
            rows={6}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('context.contentPlaceholder')}
          />
        )}
        <ErrorNotice error={save.error ?? upload.error} />
        <div className={styles.actions}>
          <Button
            type="submit"
            variant="primary"
            disabled={save.isPending || upload.isPending || (isFile && !file)}
          >
            {save.isPending || upload.isPending
              ? t('context.connecting')
              : isFile
                ? t('context.upload')
                : t('models.connect')}
          </Button>
          <Button variant="ghost" onClick={onDone}>
            {t('common.cancel')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

/** Everything your orbs can know. Connect a source once, then choose which orbs may use it. */
export function ContextPage() {
  const { t } = useTranslation()
  const sources = useContextSources()
  const kinds = useContextKinds()
  const orbs = useOrbs()
  const sync = useSyncContextSource()
  const remove = useDeleteContextSource()
  const [adding, setAdding] = useState(false)

  const usedBy = (id: string) =>
    orbs.data?.filter((o) => o.contextSourceIds.includes(id)).map((o) => o.name) ?? []

  return (
    <>
      <PageHeader
        title={t('nav.context.label')}
        subtitle={t('context.subtitle')}
        actions={
          !adding && (
            <Button variant="primary" onClick={() => setAdding(true)}>
              <Icon name="plus" size={18} /> {t('context.add')}
            </Button>
          )
        }
      />
      <div className={styles.stack}>
        {adding && kinds.data && <AddSourceForm kinds={kinds.data} onDone={() => setAdding(false)} />}
        <ErrorNotice error={sources.error ?? sync.error ?? remove.error} />
        {sources.isPending && <Spinner />}
        {sources.data?.length === 0 && !adding && (
          <EmptyState>
            <Icon name="context" size={32} />
            <p>{t('context.empty')}</p>
            <Button variant="primary" onClick={() => setAdding(true)}>
              <Icon name="plus" size={18} /> {t('context.addFirst')}
            </Button>
          </EmptyState>
        )}
        {sources.data && sources.data.length > 0 && (
          <ul className={styles.list} aria-label={t('context.listLabel')}>
            {sources.data.map((s) => {
              const users = usedBy(s.id)
              return (
                <li key={s.id} className={styles.row}>
                  <span className={styles.rowIcon}>
                    <Icon name={KIND_ICON[s.kind] ?? 'plug'} />
                  </span>
                  <span className={styles.rowText}>
                    <Link to={`/context/${s.id}`} className={styles.rowLink}>
                      <strong>{s.name}</strong>
                    </Link>
                    <span className={styles.muted}>
                      {s.location ||
                        t('context.characters', {
                          count: s.contentLength,
                          formatted: formatNumber(s.contentLength),
                        })}
                      {' · '}
                      {users.length > 0
                        ? t('context.usedBy', { names: users.join(', ') })
                        : t('context.unused')}
                      {s.syncEvery && s.syncEvery !== 'off' && ` · ${t(`context.syncs.${s.syncEvery}`)}`}
                    </span>
                    {s.lastError && <span className={styles.error}>{s.lastError}</span>}
                  </span>
                  {statusChip(s)}
                  {(s.indexedChunks ?? 0) > 0 && (
                    <Chip tone="mono">{t('context.passages', { count: s.indexedChunks ?? 0 })}</Chip>
                  )}
                  <ButtonLink small to={`/context/${s.id}`} aria-label={t('context.open', { name: s.name })}>
                    {t('context.openShort')}
                  </ButtonLink>
                  <Button
                    small
                    variant="ghost"
                    iconOnly
                    aria-label={t('context.syncNow', { name: s.name })}
                    onClick={() => sync.mutate(s.id)}
                  >
                    <Icon name="refresh" size={18} />
                  </Button>
                  <Button
                    small
                    variant="ghost"
                    iconOnly
                    aria-label={t('context.delete', { name: s.name })}
                    onClick={() =>
                      window.confirm(t('context.confirmDelete', { name: s.name })) && remove.mutate(s.id)
                    }
                  >
                    <Icon name="trash" size={18} />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </>
  )
}
