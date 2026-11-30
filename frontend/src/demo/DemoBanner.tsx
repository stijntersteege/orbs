import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/icons'
import { DEMO_STORAGE_KEY, IS_DEMO, REPOSITORY_URL } from './mode'
import styles from './DemoBanner.module.css'

const COLLAPSED_KEY = 'orbs.demo.bannerCollapsed'

function reset() {
  try {
    localStorage.removeItem(DEMO_STORAGE_KEY)
  } catch {
    // Storage blocked: a reload still starts from the sample data.
  }
  location.reload()
}

function remembered(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

function remember(collapsed: boolean) {
  try {
    if (collapsed) localStorage.setItem(COLLAPSED_KEY, '1')
    else localStorage.removeItem(COLLAPSED_KEY)
  } catch {
    // Storage blocked: it stays folded for this visit only.
  }
}

/**
 * Tells people they are in the live demo. Renders nothing in real installs.
 * It folds into a small "Live demo" chip, and stays folded on the next visit, so it does not eat a phone screen.
 */
export function DemoBanner() {
  const { t } = useTranslation()
  const [collapsed, setCollapsed] = useState(remembered)
  if (!IS_DEMO) return null
  const fold = (value: boolean) => {
    remember(value)
    setCollapsed(value)
  }
  if (collapsed)
    return (
      <div className={styles.folded} role="note">
        <button type="button" className={styles.chip} aria-expanded="false" onClick={() => fold(false)}>
          {t('demo.label')}
        </button>
      </div>
    )
  return (
    <div className={styles.banner} role="note">
      <span>
        <Trans i18nKey="demo.banner" components={{ strong: <strong /> }} />
      </span>
      <span className={styles.actions}>
        <button type="button" className={styles.link} onClick={reset}>
          {t('demo.reset')}
        </button>
        <a className={styles.link} href={REPOSITORY_URL}>
          {t('demo.get')}
        </a>
        <button
          type="button"
          className={styles.hide}
          aria-label={t('demo.hide')}
          title={t('demo.hide')}
          onClick={() => fold(true)}
        >
          <Icon name="close" size={16} />
        </button>
      </span>
    </div>
  )
}
