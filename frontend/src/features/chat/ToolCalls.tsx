import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '@/components/ui/icons'
import { MediaImage } from '@/components/media/MediaImage'
import { mediaIn, withoutMedia } from '@/components/media/media'
import type { ToolActivity } from './useChat'
import styles from './chat.module.css'

/** Reads one string argument from a tool call's JSON arguments. */
function argument(json: string, name: string): string | undefined {
  try {
    const value = (JSON.parse(json) as Record<string, unknown>)[name]
    return typeof value === 'string' ? value : undefined
  } catch {
    return undefined
  }
}

const withScheme = (url: string) => (url.includes('://') ? url : `https://${url}`)

/** The site in an address, for short labels. */
function site(url: string | undefined): string {
  if (!url) return ''
  try {
    return new URL(withScheme(url)).host
  } catch {
    return url
  }
}

const ICONS: Record<string, IconName> = {
  fetch_page: 'globe',
  screenshot_page: 'camera',
  web_search: 'search',
}

/** Tools whose label already says when they did not work, so they need no "failed" tag. */
const SAYS_FAILED = new Set(['fetch_page', 'screenshot_page', 'web_search'])

/**
 * What the orb did, said plainly: "Read example.com", "Took a screenshot of example.com", or "Could not read
 * example.com" when it did not work.
 */
function useLabel() {
  const { t } = useTranslation()
  return (call: ToolActivity, failed: boolean) => {
    const running = call.result === undefined
    const pick = <K extends string>(doing: K, done: K, notDone: K): K =>
      running ? doing : failed ? notDone : done
    const url = argument(call.arguments, 'url')
    switch (call.tool) {
      case 'fetch_page':
        return t(pick('chat.tools.reading', 'chat.tools.read', 'chat.tools.readFailed'), { site: site(url) })
      case 'screenshot_page':
        return t(pick('chat.tools.screenshotting', 'chat.tools.screenshot', 'chat.tools.screenshotFailed'), {
          site: site(url),
        })
      case 'web_search':
        return t(pick('chat.tools.searching', 'chat.tools.searched', 'chat.tools.searchFailed'), {
          query: argument(call.arguments, 'query') ?? '',
        })
      default:
        return t(running ? 'activity.using' : 'activity.used', { tool: call.tool })
    }
  }
}

/**
 * The tools an orb used for a reply, shown in the chat: one line each with the details folded away,
 * and screenshots right there as pictures.
 */
export function ToolCalls({ calls }: { calls: ToolActivity[] }) {
  const { t } = useTranslation()
  const label = useLabel()
  if (calls.length === 0) return null
  return (
    <div className={styles.toolCalls}>
      {calls.map((call) => {
        const running = call.result === undefined
        const failed = !running && (call.isError === true || call.decision === 'denied')
        const pictures = failed ? [] : mediaIn(call.result)
        const url = argument(call.arguments, 'url')
        return (
          <div
            key={call.callId}
            className={styles.toolCall}
            data-state={running ? 'running' : failed ? 'failed' : 'done'}
          >
            <details>
              <summary>
                <Icon name={ICONS[call.tool] ?? 'tool'} size={14} />
                <span className={styles.toolLabel}>{label(call, failed)}</span>
                {running && <span className={styles.toolSpinner} aria-hidden="true" />}
                {failed && (call.decision === 'denied' || !SAYS_FAILED.has(call.tool)) && (
                  <span className={styles.toolFailed}>
                    {call.decision === 'denied' ? t('chat.tools.declined') : t('chat.tools.failed')}
                  </span>
                )}
              </summary>
              <div className={styles.toolDetail}>
                {url && (
                  <a href={withScheme(url)} target="_blank" rel="noopener noreferrer nofollow">
                    {url}
                  </a>
                )}
                {!url && call.arguments && call.arguments !== '{}' && <code>{call.arguments}</code>}
                {call.result !== undefined && <pre>{withoutMedia(call.result).slice(0, 2000)}</pre>}
              </div>
            </details>
            {pictures.map((p) => (
              <MediaImage key={p.id} id={p.id} alt={p.caption} />
            ))}
          </div>
        )
      })}
    </div>
  )
}
