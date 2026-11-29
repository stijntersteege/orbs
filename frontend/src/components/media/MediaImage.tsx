import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMedia } from '@/api/queries'
import styles from './MediaImage.module.css'

/** Shows a picture a tool made, loaded with the signed-in session. Click it to see it full size. */
export function MediaImage({ id, alt }: { id: string; alt: string }) {
  const { t } = useTranslation()
  const media = useMedia(id)
  const [large, setLarge] = useState(false)
  const url = useMemo(() => (media.data ? URL.createObjectURL(media.data) : undefined), [media.data])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  useEffect(() => {
    if (!large) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLarge(false)
    }
    globalThis.addEventListener('keydown', onKey)
    return () => globalThis.removeEventListener('keydown', onKey)
  }, [large])

  if (media.error) return <span className={styles.missing}>{t('chat.mediaMissing')}</span>
  if (!url)
    return (
      <span className={styles.loading}>
        <span className="visually-hidden">{t('chat.mediaLoading')}</span>
      </span>
    )
  return (
    <>
      <button
        type="button"
        className={styles.thumb}
        onClick={() => setLarge(true)}
        title={t('chat.mediaEnlarge')}
      >
        <img src={url} alt={alt} />
      </button>
      {large && (
        <button
          type="button"
          className={styles.overlay}
          onClick={() => setLarge(false)}
          aria-label={t('common.close')}
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- the full-size view takes focus so Escape and Enter close it
          autoFocus
        >
          <img src={url} alt={alt} />
        </button>
      )}
    </>
  )
}
