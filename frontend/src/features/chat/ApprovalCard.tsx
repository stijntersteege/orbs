import { Trans, useTranslation } from 'react-i18next'
import type { Approval, ApprovalDecision } from '@/api/types'
import { Button } from '@/components/ui'
import styles from './chat.module.css'

function pretty(json: string): string {
  try {
    return JSON.stringify(JSON.parse(json), null, 2)
  } catch {
    return json
  }
}

/** A tool call that waits for you. The reply continues once you answer. */
export function ApprovalCard({
  orbName,
  approval,
  onDecide,
}: {
  orbName: string
  approval: Approval
  onDecide: (decision: ApprovalDecision) => void
}) {
  const { t } = useTranslation()
  return (
    <section
      className={styles.approval}
      aria-label={t('approval.label', { name: orbName, tool: approval.tool })}
    >
      <strong>
        <Trans
          i18nKey="approval.title"
          values={{ name: orbName, tool: approval.tool }}
          components={{ tool: <span className="mono" /> }}
        />
      </strong>
      <pre>{pretty(approval.arguments)}</pre>
      <div className={styles.approvalActions}>
        <Button variant="primary" small onClick={() => onDecide('approve')}>
          {t('approval.once')}
        </Button>
        <Button small onClick={() => onDecide('always')}>
          {t('approval.always')}
        </Button>
        <Button small variant="ghost" onClick={() => onDecide('deny')}>
          {t('approval.decline')}
        </Button>
      </div>
    </section>
  )
}
