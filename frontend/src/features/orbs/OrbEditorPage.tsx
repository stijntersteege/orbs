import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useBlocker, useNavigate, useParams } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { orbsApi } from '@/api/endpoints'
import { useContextSources, useDeleteOrb, useOrb, useProviders, useSaveOrb } from '@/api/queries'
import { DEFAULT_APPEARANCE, type Orb as OrbModel, type SaveOrbRequest } from '@/api/types'
import { Orb } from '@/components/orb/Orb'
import { saveText } from '@/lib/download'
import { formatNumber } from '@/lib/format'
import { useMediaQuery } from '@/lib/useMediaQuery'
import {
  Button,
  ButtonLink,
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
import { OrbMaker } from './OrbMaker'
import { ToolsCard } from './ToolsCard'
import { VoicePicker } from './VoicePicker'
import styles from './orbs.module.css'

const AUTO = ''

function toForm(orb?: OrbModel): SaveOrbRequest {
  return {
    name: orb?.name ?? '',
    description: orb?.description ?? '',
    instructions: orb?.instructions ?? '',
    appearance: orb?.appearance ?? DEFAULT_APPEARANCE,
    model: orb?.model ?? null,
    contextSourceIds: orb?.contextSourceIds ?? [],
    toolPermissions: orb?.toolPermissions ?? {},
    voice: orb?.voice ?? '',
  }
}

const encodeModel = (m: SaveOrbRequest['model']) => (m ? `${m.providerId}|${m.model}` : AUTO)

function decodeModel(value: string): SaveOrbRequest['model'] {
  if (value === AUTO) return null
  const [providerId, ...rest] = value.split('|')
  return { providerId: providerId!, model: rest.join('|') }
}

/** Creates or sets up an orb: what it knows, its brain, how it behaves and its face. */
export function OrbEditorPage() {
  const { orbId } = useParams()
  const existing = useOrb(orbId)

  if (orbId && existing.isPending) return <Spinner />
  if (orbId && existing.error) return <ErrorNotice error={existing.error} />
  // Keyed so switching orbs starts a fresh form from that orb's saved values.
  return <OrbForm key={orbId ?? 'new'} orb={orbId ? existing.data : undefined} />
}

function OrbForm({ orb }: { orb?: OrbModel }) {
  const { t } = useTranslation()
  const orbId = orb?.id
  const isNew = !orbId
  const navigate = useNavigate()
  const providers = useProviders()
  const sources = useContextSources()
  const save = useSaveOrb()
  const remove = useDeleteOrb()
  const [saved] = useState<SaveOrbRequest>(() => toForm(orb))
  const [form, setForm] = useState<SaveOrbRequest>(saved)
  const narrow = useMediaQuery('(max-width: 1099px)')

  // Leaving with unsaved changes asks first; saving itself moves on without asking.
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)
  const leaving = useRef(false)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (window.confirm(t('orbs.editor.leave'))) blocker.proceed()
    else blocker.reset()
  }, [blocker, t])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const appearance = form.appearance ?? DEFAULT_APPEARANCE
  const selectedSources = new Set(form.contextSourceIds)
  const set = (patch: Partial<SaveOrbRequest>) => setForm((f) => ({ ...f, ...patch }))

  const toggleSource = (id: string) => {
    const next = new Set(selectedSources)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    set({ contextSourceIds: [...next] })
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const result = await save.mutateAsync({ id: orbId, body: form })
    leaving.current = true
    navigate(`/orbs/${result.id}/chat`)
  }

  const onDelete = async () => {
    if (!orbId || !window.confirm(t('orbs.editor.confirmDelete', { name: form.name }))) return
    await remove.mutateAsync(orbId)
    leaving.current = true
    navigate('/orbs')
  }

  const typed = form.name.trim()
  // "Your orb" starts a sentence; "your orb" sits inside one.
  const name = typed || t('orbs.editor.yourOrb')
  const inline = typed || t('orbs.editor.yourOrbInline')

  return (
    <form onSubmit={onSubmit} aria-label={isNew ? t('shell.newOrb') : t('orbs.setUp', { name })}>
      <PageHeader
        title={isNew ? t('shell.newOrb') : name}
        subtitle={isNew ? t('orbs.newHint') : t('orbs.editor.applyAfterSave')}
        actions={
          !isNew && (
            <ButtonLink to={`/orbs/${orbId}/chat`}>
              <Icon name="chat" size={18} /> {t('orbs.editor.openChat')}
            </ButtonLink>
          )
        }
      />

      <div className={styles.editor}>
        <div className={styles.sections}>
          <Card>
            <div className={styles.sectionHead}>
              <span className={styles.step}>1</span>
              <h2>{t('orbs.editor.who')}</h2>
            </div>
            <div className={styles.stack}>
              <TextField
                label={t('common.name')}
                value={form.name}
                maxLength={40}
                required
                onChange={(e) => set({ name: e.target.value })}
                hint={t('orbs.editor.nameHint')}
              />
              <TextField
                label={t('orbs.editor.description')}
                value={form.description}
                maxLength={280}
                placeholder={t('orbs.editor.descriptionPlaceholder')}
                onChange={(e) => set({ description: e.target.value })}
              />
            </div>
          </Card>

          <Card>
            <div className={styles.sectionHead}>
              <span className={styles.step}>2</span>
              <h2>{t('orbs.editor.knows', { name: inline })}</h2>
            </div>
            <p className={styles.muted} style={{ marginBottom: 16 }}>
              {t('orbs.editor.knowsIntro', { name })}
            </p>
            {sources.data?.length === 0 && (
              <p className={styles.muted}>
                {t('orbs.editor.noContext')} <Link to="/context">{t('orbs.editor.addContext')}</Link>
              </p>
            )}
            <ul className={styles.checkList}>
              {sources.data?.map((source) => (
                <li key={source.id}>
                  <label className={styles.check}>
                    <input
                      type="checkbox"
                      checked={selectedSources.has(source.id)}
                      onChange={() => toggleSource(source.id)}
                    />
                    <span className={styles.checkText}>
                      <strong>{source.name}</strong>
                      <span className={styles.muted}>
                        {source.location ||
                          t('context.characters', {
                            count: source.contentLength,
                            formatted: formatNumber(source.contentLength),
                          })}
                      </span>
                    </span>
                    <Chip
                      tone={source.status === 'ready' ? 'ok' : source.status === 'failed' ? 'err' : 'warn'}
                    >
                      {t(`context.status.${source.status}`)}
                    </Chip>
                  </label>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <div className={styles.sectionHead}>
              <span className={styles.step}>3</span>
              <h2>{t('orbs.editor.brain', { name })}</h2>
            </div>
            <SelectField
              label={t('orbs.editor.model')}
              value={encodeModel(form.model)}
              onChange={(e) => set({ model: decodeModel(e.target.value) })}
              hint={t('orbs.editor.modelHint')}
            >
              <option value={AUTO}>{t('orbs.editor.autoModel')}</option>
              {providers.data
                ?.filter((p) => p.defaultModel)
                .map((p) => (
                  <option key={p.id} value={`${p.id}|${p.defaultModel}`}>
                    {p.name} · {p.defaultModel}
                  </option>
                ))}
              {form.model &&
                !providers.data?.some((p) => encodeModel(form.model) === `${p.id}|${p.defaultModel}`) && (
                  <option value={encodeModel(form.model)}>{form.model.model}</option>
                )}
            </SelectField>
          </Card>

          <ToolsCard
            name={inline}
            step={4}
            permissions={form.toolPermissions ?? {}}
            onChange={(toolPermissions) => set({ toolPermissions })}
          />

          <Card>
            <div className={styles.sectionHead}>
              <span className={styles.step}>5</span>
              <h2>{t('orbs.editor.behaves', { name: inline })}</h2>
            </div>
            <TextArea
              label={t('orbs.editor.brief')}
              value={form.instructions}
              maxLength={8000}
              rows={5}
              placeholder={t('orbs.editor.briefPlaceholder')}
              hint={t('orbs.editor.briefHint')}
              onChange={(e) => set({ instructions: e.target.value })}
            />
          </Card>

          <Card>
            <div className={styles.sectionHead}>
              <span className={styles.step}>6</span>
              <h2>{t('orbs.editor.face')}</h2>
            </div>
            <OrbMaker value={appearance} onChange={(a) => set({ appearance: a })} />
            <div style={{ marginTop: 24 }}>
              <VoicePicker name={inline} value={form.voice ?? ''} onChange={(voice) => set({ voice })} />
            </div>
          </Card>

          {!isNew && orbId && <ShareCard orbId={orbId} name={name} />}

          {!isNew && (
            <Card>
              <h2 style={{ marginBottom: 12 }}>{t('orbs.editor.danger')}</h2>
              <Button variant="danger" onClick={onDelete} disabled={remove.isPending}>
                <Icon name="trash" size={18} /> {t('orbs.editor.delete', { name })}
              </Button>
            </Card>
          )}
        </div>

        <aside className={styles.preview} aria-label={t('orbs.editor.preview')}>
          <Orb
            appearance={appearance}
            size={narrow ? 88 : 200}
            label={t('orbs.editor.previewLabel', { name })}
          />
          <div className={styles.previewText}>
            <span className={styles.previewName}>{name}</span>
            {form.description && <span className={styles.muted}>{form.description}</span>}
            <div className={styles.toggles}>
              <Chip tone="mono">{form.model?.model ?? t('orbs.auto')}</Chip>
              <Chip tone="ok">{t('orbs.editor.linked', { count: selectedSources.size })}</Chip>
            </div>
          </div>
        </aside>
      </div>

      {/* Always in reach, however far down the form you are. */}
      <div className={styles.saveBar}>
        <ErrorNotice error={save.error ?? remove.error} />
        <span className={styles.saveStatus} aria-live="polite">
          {!typed
            ? t('orbs.editor.needName')
            : dirty
              ? t('orbs.editor.unsaved')
              : isNew
                ? ''
                : t('orbs.editor.noChanges')}
        </span>
        {!isNew && dirty && (
          <Button variant="ghost" onClick={() => setForm(saved)}>
            {t('orbs.editor.undo')}
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={save.isPending || !typed || (!isNew && !dirty)}>
          {save.isPending
            ? t('orbs.editor.saving')
            : isNew
              ? typed
                ? t('orbs.editor.create', { name: typed })
                : t('orbs.editor.createOrb')
              : t('common.saveChanges')}
        </Button>
      </div>
    </form>
  )
}

/** Exports the saved orb as a template file others can import. */
function ShareCard({ orbId, name }: { orbId: string; name: string }) {
  const { t } = useTranslation()
  const exportTemplate = useMutation({
    mutationFn: () => orbsApi.template(orbId),
    onSuccess: (template) =>
      saveText(`${name || 'orb'}.orb.json`, JSON.stringify(template, null, 2) + '\n', 'application/json'),
  })
  return (
    <Card>
      <h2 style={{ marginBottom: 8 }}>{t('orbs.share.title')}</h2>
      <p className={styles.muted} style={{ marginBottom: 12 }}>
        {t('orbs.share.body', { name })}
      </p>
      <ErrorNotice error={exportTemplate.error} />
      <Button onClick={() => exportTemplate.mutate()} disabled={exportTemplate.isPending}>
        {t('orbs.share.export')}
      </Button>
    </Card>
  )
}
