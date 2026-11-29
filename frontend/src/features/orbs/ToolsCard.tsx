import { useTools } from '@/api/queries'
import { useTranslation } from 'react-i18next'
import type { ToolAccess } from '@/api/types'
import { Card, Chip } from '@/components/ui'
import styles from './orbs.module.css'

const ACCESS: ToolAccess[] = ['allow', 'ask', 'block']

interface ToolsCardProps {
  name: string
  step: number
  permissions: Record<string, ToolAccess>
  onChange: (permissions: Record<string, ToolAccess>) => void
}

/** Per tool: may the orb use it freely, ask first (the default), or never. */
export function ToolsCard({ name, step, permissions, onChange }: ToolsCardProps) {
  const { t } = useTranslation()
  const { data: tools } = useTools()

  const set = (tool: string, access: ToolAccess) => onChange({ ...permissions, [tool]: access })

  return (
    <Card>
      <div className={styles.sectionHead}>
        <span className={styles.step}>{step}</span>
        <h2>{t('orbs.tools.title', { name })}</h2>
      </div>
      <p className={styles.muted} style={{ marginBottom: 16 }}>
        {t('orbs.tools.intro', { name })}
      </p>
      {tools?.length === 0 && <p className={styles.muted}>{t('orbs.tools.none')}</p>}
      <ul className={styles.checkList} aria-label={t('nav.tools.label')}>
        {tools?.map((tool) => {
          const access = permissions[tool.name] ?? (tool.allowedByDefault ? 'allow' : 'ask')
          return (
            <li key={tool.name} className={styles.toolRow}>
              <span className={styles.checkText}>
                <strong>
                  {tool.displayName} {tool.risk === 'write' && <Chip tone="warn">{t('tools.acts')}</Chip>}
                </strong>
                <span className={styles.muted}>{tool.description}</span>
              </span>
              <select
                aria-label={t('orbs.tools.access', { tool: tool.displayName })}
                className={styles.accessSelect}
                value={access}
                onChange={(e) => set(tool.name, e.target.value as ToolAccess)}
              >
                {ACCESS.map((a) => (
                  <option key={a} value={a}>
                    {t(`orbs.tools.${a}`)}
                  </option>
                ))}
              </select>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
