import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useDeleteProvider, useModels, useProviderKinds, useProviders, useSaveProvider } from '@/api/queries'
import type { Provider } from '@/api/types'
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorNotice,
  PageHeader,
  SelectField,
  Spinner,
  Switch,
  TextField,
} from '@/components/ui'
import { Icon } from '@/components/ui/icons'
import styles from '../shared.module.css'
import { PROVIDER_PRESETS, type ProviderPreset } from './presets'

interface ProviderFormProps {
  provider?: Provider
  preset?: ProviderPreset
  onDone: () => void
}

function ProviderForm({ provider, preset, onDone }: ProviderFormProps) {
  const { t } = useTranslation()
  const kinds = useProviderKinds()
  const save = useSaveProvider()
  const models = useModels(provider?.id)
  const presetName = preset ? t(`models.presets.${preset.id}.name`) : undefined
  const [name, setName] = useState(provider?.name ?? presetName ?? '')
  const [kind] = useState(provider?.kind ?? preset?.kind ?? 'openai-compatible')
  const [baseUrl, setBaseUrl] = useState(provider?.baseUrl ?? preset?.baseUrl ?? '')
  const [apiKey, setApiKey] = useState('')
  const [defaultModel, setDefaultModel] = useState(provider?.defaultModel ?? preset?.defaultModel ?? '')
  const [isEnabled, setIsEnabled] = useState(provider?.isEnabled ?? true)
  const [embeddingModel, setEmbeddingModel] = useState(provider?.embeddingModel ?? '')
  const [speechToTextModel, setSpeechToTextModel] = useState(provider?.speechToTextModel ?? '')
  const [textToSpeechModel, setTextToSpeechModel] = useState(provider?.textToSpeechModel ?? '')
  const kindInfo = kinds.data?.find((k) => k.kind === kind)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    await save.mutateAsync({
      id: provider?.id,
      body: {
        name,
        kind,
        baseUrl: baseUrl || undefined,
        // Leaving the key empty while editing keeps the stored key.
        apiKey: apiKey || undefined,
        defaultModel: defaultModel || undefined,
        isEnabled,
        embeddingModel: embeddingModel || undefined,
        speechToTextModel: speechToTextModel || undefined,
        textToSpeechModel: textToSpeechModel || undefined,
      },
    })
    onDone()
  }

  return (
    <Card>
      <form
        className={styles.stack}
        onSubmit={submit}
        aria-label={provider ? t('models.editLabel', { name: provider.name }) : t('models.connectAProvider')}
      >
        <div>
          <h2>
            {provider
              ? provider.name
              : presetName
                ? t('models.connectNamed', { name: presetName })
                : t('models.connectAProvider')}
          </h2>
          <p className={styles.muted}>
            {kindInfo?.description ?? (preset && t(`models.presets.${preset.id}.hint`))}
          </p>
        </div>
        <div className={styles.grid2}>
          <TextField
            label={t('common.name')}
            required
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
          />
          {kindInfo?.requiresBaseUrl !== false && (
            <TextField
              label={t('models.baseUrl')}
              type="url"
              required={kindInfo?.requiresBaseUrl}
              value={baseUrl}
              placeholder="https://api.example.com/v1"
              onChange={(e) => setBaseUrl(e.target.value)}
            />
          )}
        </div>
        {kind !== 'echo' && (
          <TextField
            label={t('models.apiKey')}
            type="password"
            autoComplete="off"
            value={apiKey}
            required={!provider?.hasApiKey && (kindInfo?.requiresApiKey ?? false)}
            placeholder={
              provider?.hasApiKey
                ? t('models.keyStored')
                : preset?.needsKey
                  ? t('models.pasteKey')
                  : t('common.optional')
            }
            onChange={(e) => setApiKey(e.target.value)}
            hint={t('models.keyHint')}
          />
        )}
        {provider && models.data && models.data.length > 0 ? (
          <SelectField
            label={t('models.defaultModel')}
            value={defaultModel}
            onChange={(e) => setDefaultModel(e.target.value)}
          >
            <option value="">{t('models.none')}</option>
            {models.data.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName ?? m.id}
              </option>
            ))}
          </SelectField>
        ) : (
          <TextField
            label={t('models.defaultModel')}
            value={defaultModel}
            placeholder={t('models.defaultModelPlaceholder')}
            onChange={(e) => setDefaultModel(e.target.value)}
            hint={
              models.error
                ? t('models.listFailed', { message: models.error.message })
                : t('models.defaultModelHint')
            }
          />
        )}
        {kindInfo?.supportsEmbeddings && (
          <TextField
            label={t('models.embedding')}
            value={embeddingModel}
            placeholder={t('models.embeddingPlaceholder')}
            onChange={(e) => setEmbeddingModel(e.target.value)}
            hint={t('models.embeddingHint')}
          />
        )}
        {kindInfo?.supportsSpeech && (
          <div className={styles.grid2}>
            <TextField
              label={t('models.stt')}
              value={speechToTextModel}
              placeholder={t('models.sttPlaceholder')}
              onChange={(e) => setSpeechToTextModel(e.target.value)}
              hint={t('models.sttHint')}
            />
            <TextField
              label={t('models.tts')}
              value={textToSpeechModel}
              placeholder={t('models.ttsPlaceholder')}
              onChange={(e) => setTextToSpeechModel(e.target.value)}
              hint={t('models.ttsHint')}
            />
          </div>
        )}
        <Switch
          label={t('models.enabled')}
          description={t('models.enabledHint')}
          checked={isEnabled}
          onChange={setIsEnabled}
        />
        <ErrorNotice error={save.error} />
        <div className={styles.actions}>
          <Button type="submit" variant="primary" disabled={save.isPending}>
            {provider ? t('common.save') : t('models.connect')}
          </Button>
          <Button variant="ghost" onClick={onDone}>
            {t('common.cancel')}
          </Button>
        </div>
      </form>
    </Card>
  )
}

/** Connect any provider. Every orb can use anything connected here. */
export function ModelsPage() {
  const { t } = useTranslation()
  const providers = useProviders()
  const remove = useDeleteProvider()
  const [editing, setEditing] = useState<Provider | null>(null)
  const [preset, setPreset] = useState<ProviderPreset | null>(null)
  const [choosing, setChoosing] = useState(false)
  const close = () => {
    setEditing(null)
    setPreset(null)
    setChoosing(false)
  }

  return (
    <>
      <PageHeader
        title={t('nav.models.label')}
        subtitle={t('models.subtitle')}
        actions={
          !choosing &&
          !preset &&
          !editing && (
            <Button variant="primary" onClick={() => setChoosing(true)}>
              <Icon name="plus" size={18} /> {t('models.add')}
            </Button>
          )
        }
      />
      <div className={styles.stack}>
        {choosing && !preset && (
          <Card>
            <div className={styles.stack}>
              <h2>{t('models.pick')}</h2>
              <div className={styles.kindGrid}>
                {PROVIDER_PRESETS.map((p) => (
                  <button key={p.id} type="button" className={styles.kind} onClick={() => setPreset(p)}>
                    <strong>{t(`models.presets.${p.id}.name`)}</strong>
                    <span className={styles.muted}>{t(`models.presets.${p.id}.hint`)}</span>
                  </button>
                ))}
              </div>
              <div>
                <Button variant="ghost" onClick={close}>
                  {t('common.cancel')}
                </Button>
              </div>
            </div>
          </Card>
        )}
        {preset && <ProviderForm preset={preset} onDone={close} />}
        {editing && <ProviderForm key={editing.id} provider={editing} onDone={close} />}

        <ErrorNotice error={providers.error ?? remove.error} />
        {providers.isPending && <Spinner />}
        {providers.data?.length === 0 && !choosing && !preset && (
          <EmptyState>
            <Icon name="models" size={32} />
            <p>{t('models.empty')}</p>
          </EmptyState>
        )}
        {providers.data && providers.data.length > 0 && (
          <ul className={styles.list} aria-label={t('models.listLabel')}>
            {providers.data.map((p) => (
              <li key={p.id} className={styles.row}>
                <span className={styles.rowIcon}>{p.name.slice(0, 2).toUpperCase()}</span>
                <span className={styles.rowText}>
                  <strong>{p.name}</strong>
                  <span className={styles.muted}>
                    <span className="mono">{p.defaultModel ?? t('models.noDefault')}</span>
                    {p.baseUrl ? ` · ${p.baseUrl}` : ''}
                  </span>
                </span>
                {p.isEnabled ? (
                  <Chip tone="ok">● {t('models.connected')}</Chip>
                ) : (
                  <Chip>{t('models.off')}</Chip>
                )}
                <Button small onClick={() => setEditing(p)}>
                  {t('models.manage')}
                </Button>
                <Button
                  small
                  variant="ghost"
                  iconOnly
                  aria-label={t('models.remove', { name: p.name })}
                  onClick={() =>
                    window.confirm(t('models.confirmRemove', { name: p.name })) && remove.mutate(p.id)
                  }
                >
                  <Icon name="trash" size={18} />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
