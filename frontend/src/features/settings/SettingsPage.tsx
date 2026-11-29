import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Trans, useTranslation } from 'react-i18next'
import { useSettings } from '@/app/SettingsContext'
import { LANGUAGES, type LanguagePreference } from '@/i18n'
import type { ThemePreference } from '@/lib/settings'
import { Button, Card, PageHeader, SelectField, Switch, TextField } from '@/components/ui'
import styles from '../shared.module.css'
import { JobsCard } from './JobsCard'
import { UpdatesCard } from './UpdatesCard'

const THEMES: ThemePreference[] = ['light', 'dark', 'system']

/** Device preferences and the server connection. Stored on this device only. */
export function SettingsPage() {
  const { t } = useTranslation()
  const { settings, update } = useSettings()
  const client = useQueryClient()
  const [serverUrl, setServerUrl] = useState(settings.serverUrl)
  const [apiToken, setApiToken] = useState(settings.apiToken)
  const [saved, setSaved] = useState(false)

  const saveServer = (e: FormEvent) => {
    e.preventDefault()
    update({ serverUrl: serverUrl.trim(), apiToken: apiToken.trim() })
    void client.invalidateQueries()
    setSaved(true)
  }

  return (
    <>
      <PageHeader title={t('nav.general.label')} subtitle={t('general.subtitle')} />
      <div className={styles.stack} style={{ maxWidth: 760 }}>
        <Card>
          <div className={styles.stack}>
            <h2>{t('general.appearance')}</h2>
            <fieldset className={styles.segmented}>
              <legend className="visually-hidden">{t('menu.theme')}</legend>
              {THEMES.map((theme) => (
                <label key={theme} className={styles.segment}>
                  <input
                    type="radio"
                    name="theme"
                    className="visually-hidden"
                    checked={settings.theme === theme}
                    onChange={() => update({ theme })}
                  />
                  {t(`theme.${theme}`)}
                </label>
              ))}
            </fieldset>
            <SelectField
              label={t('menu.language')}
              value={settings.language}
              onChange={(e) => update({ language: e.target.value as LanguagePreference })}
            >
              <option value="system">{t('menu.systemLanguage')}</option>
              {LANGUAGES.map((language) => (
                <option key={language.code} value={language.code} lang={language.code}>
                  {language.name}
                </option>
              ))}
            </SelectField>
            <Switch
              label={t('general.animations')}
              description={t('general.animationsHint')}
              checked={settings.animations}
              onChange={(animations) => update({ animations })}
            />
          </div>
        </Card>

        <Card>
          <form className={styles.stack} onSubmit={saveServer} aria-label={t('general.server')}>
            <h2>{t('general.server')}</h2>
            <p className={styles.muted}>
              <Trans
                i18nKey="general.serverIntro"
                values={{ example: 'https://orbs.example.com' }}
                components={{ mono: <span className="mono" /> }}
              />
            </p>
            <TextField
              label={t('general.serverAddress')}
              type="url"
              value={serverUrl}
              placeholder={t('general.serverPlaceholder')}
              onChange={(e) => {
                setServerUrl(e.target.value)
                setSaved(false)
              }}
            />
            <TextField
              label={t('general.apiToken')}
              type="password"
              autoComplete="off"
              value={apiToken}
              placeholder={t('general.apiTokenPlaceholder')}
              onChange={(e) => {
                setApiToken(e.target.value)
                setSaved(false)
              }}
            />
            <div className={styles.actions}>
              <Button type="submit" variant="primary">
                {t('general.saveConnection')}
              </Button>
              {saved && (
                <output className={styles.muted} style={{ alignSelf: 'center' }}>
                  {t('common.saved')}
                </output>
              )}
            </div>
          </form>
        </Card>

        <UpdatesCard />

        <JobsCard />

        <Card>
          <div className={styles.stack}>
            <h2>{t('general.about')}</h2>
            <p className={styles.muted}>
              <Trans
                i18nKey="general.aboutText"
                values={{ version: import.meta.env.VITE_ORBS_VERSION }}
                components={{ api: <a href="/scalar">/scalar</a> }}
              />
            </p>
          </div>
        </Card>
      </div>
    </>
  )
}
