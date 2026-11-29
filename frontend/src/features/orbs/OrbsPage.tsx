import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { orbsApi } from '@/api/endpoints'
import { keys, useContextSources, useOrbs, useProviders } from '@/api/queries'
import type { Orb as OrbModel } from '@/api/types'
import { Orb } from '@/components/orb/Orb'
import { ORB_WASH } from '@/components/orb/palette'
import { ButtonLink, Chip, EmptyState, ErrorNotice, FileButton, PageHeader, Spinner } from '@/components/ui'
import { Icon } from '@/components/ui/icons'
import styles from './orbs.module.css'

function OrbCard({ orb }: { orb: OrbModel }) {
  const { t } = useTranslation()
  return (
    <li className={styles.card}>
      <Link to={`/orbs/${orb.id}/chat`} className={styles.cardLink}>
        <span className={styles.cardTile} style={{ background: ORB_WASH[orb.appearance.color] }}>
          <Orb appearance={orb.appearance} size={88} />
        </span>
        <span className={styles.cardBody}>
          <span className={styles.cardName}>{orb.name}</span>
          {orb.description && <span className={styles.cardDescription}>{orb.description}</span>}
        </span>
      </Link>
      <div className={styles.cardMeta}>
        <Chip tone={orb.contextSourceIds.length > 0 ? 'ok' : 'neutral'}>
          {t('orbs.sources', { count: orb.contextSourceIds.length })}
        </Chip>
        <Chip tone="mono">{orb.model?.model ?? t('orbs.auto')}</Chip>
        <Link
          to={`/orbs/${orb.id}`}
          className={styles.editLink}
          aria-label={t('orbs.setUp', { name: orb.name })}
        >
          <Icon name="edit" size={18} />
        </Link>
      </div>
    </li>
  )
}

/** Home: every orb at a glance, plus a quick way to make a new one. */
export function OrbsPage() {
  const { t } = useTranslation()
  const orbs = useOrbs()
  const providers = useProviders()
  const sources = useContextSources()
  const client = useQueryClient()
  const navigate = useNavigate()
  const importTemplate = useMutation({
    mutationFn: async (file: File) => {
      let template: unknown
      try {
        template = JSON.parse(await file.text())
      } catch {
        throw new Error(t('orbs.notTemplate'))
      }
      return orbsApi.importTemplate(template)
    },
    onSuccess: async (result) => {
      await client.invalidateQueries({ queryKey: keys.orbs })
      void navigate(`/orbs/${result.orb.id}`)
    },
  })

  const summary = [
    t('orbs.summary.orbs', { count: orbs.data?.length ?? 0 }),
    t('orbs.summary.sources', { count: sources.data?.length ?? 0 }),
    t('orbs.summary.providers', { count: providers.data?.length ?? 0 }),
  ].join(' · ')

  return (
    <>
      <PageHeader
        title={t('shell.yourOrbs')}
        subtitle={summary}
        actions={
          <>
            <FileButton
              accept=".json,application/json"
              onFile={(file) => importTemplate.mutate(file)}
              disabled={importTemplate.isPending}
            >
              {t('orbs.import')}
            </FileButton>
            <ButtonLink to="/orbs/new" variant="primary">
              <Icon name="plus" size={18} /> {t('shell.newOrb')}
            </ButtonLink>
          </>
        }
      />
      <ErrorNotice error={importTemplate.error} />

      {providers.data && providers.data.length === 0 && (
        <div className={styles.banner}>
          <div>
            <h2>{t('orbs.brainTitle')}</h2>
            <p>{t('orbs.brainBody')}</p>
          </div>
          <ButtonLink to="/models" variant="primary">
            {t('orbs.connectModel')}
          </ButtonLink>
        </div>
      )}

      <ErrorNotice error={orbs.error} />
      {orbs.isPending && <Spinner />}

      {orbs.data?.length === 0 && (
        <EmptyState>
          <Orb size={96} appearance={{ eyes: 'sleepy' }} />
          <p>{t('orbs.empty')}</p>
          <ButtonLink to="/orbs/new" variant="primary">
            {t('orbs.createFirst')}
          </ButtonLink>
        </EmptyState>
      )}

      {orbs.data && orbs.data.length > 0 && (
        <ul className={styles.grid} aria-label={t('orbs.listLabel')}>
          {orbs.data.map((orb) => (
            <OrbCard key={orb.id} orb={orb} />
          ))}
          <li>
            <Link to="/orbs/new" className={styles.newCard}>
              <Icon name="plus" size={28} />
              <span className={styles.cardName}>{t('shell.newOrb')}</span>
              <span className={styles.cardDescription}>{t('orbs.newHint')}</span>
            </Link>
          </li>
        </ul>
      )}
    </>
  )
}
