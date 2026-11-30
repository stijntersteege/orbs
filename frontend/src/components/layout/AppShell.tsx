import { useState } from 'react'
import {
  Link,
  Outlet,
  useLocation,
  useMatch,
  useMatches,
  useNavigate,
  useOutletContext,
  useRoutes,
  type RouteObject,
} from 'react-router'
import { useTranslation } from 'react-i18next'
import { useContextSources, useConversations, useOrbs } from '@/api/queries'
import type { ContextSource, Orb as OrbModel } from '@/api/types'
import { Orb } from '@/components/orb/Orb'
import { Icon, type IconName } from '@/components/ui/icons'
import { DemoBanner } from '@/demo/DemoBanner'
import { useSettings } from '@/app/SettingsContext'
import { LANGUAGES, resolveLanguage, type LanguagePreference } from '@/i18n'
import type { ThemePreference } from '@/lib/settings'
import { usePopover } from '@/lib/usePopover'
import { SettingsDialog } from './SettingsDialog'
import { UpdateNotice } from './UpdateNotice'
import styles from './AppShell.module.css'

type OrbTone = 'ok' | 'warn' | 'err'

/** Green when everything the orb knows is ready, amber while a source syncs, red when one failed. */
function statusOf(orb: OrbModel, sources: ContextSource[] | undefined): OrbTone {
  const linked = sources?.filter((s) => orb.contextSourceIds.includes(s.id)) ?? []
  if (linked.some((s) => s.status === 'failed')) return 'err'
  if (linked.some((s) => s.status === 'pending')) return 'warn'
  return 'ok'
}

export const THEMES: { id: ThemePreference; icon: IconName }[] = [
  { id: 'light', icon: 'sun' },
  { id: 'dark', icon: 'moon' },
  { id: 'system', icon: 'monitor' },
]

const LANGUAGE_CHOICES: LanguagePreference[] = ['system', ...LANGUAGES.map((l) => l.code)]

/** "Settings and more": opens the settings window, and switches language and theme right here. */
function SettingsMenu() {
  const { t } = useTranslation()
  const { open, setOpen, ref, toggle } = usePopover()
  const { settings, update } = useSettings()
  const navigate = useNavigate()
  const [languages, setLanguages] = useState(false)
  const nameOf = (code: LanguagePreference) =>
    code === 'system' ? t('menu.systemLanguage') : LANGUAGES.find((l) => l.code === code)?.name
  const themeIcon = THEMES.find((theme) => theme.id === settings.theme)?.icon ?? 'monitor'

  const close = () => {
    setOpen(false)
    setLanguages(false)
  }

  return (
    <div className={styles.menuWrap} ref={ref}>
      {open && (
        <div className={styles.menu} role="menu" aria-label={t('menu.button')}>
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => {
              close()
              navigate('/settings')
            }}
          >
            <Icon name="settings" />
            <span className={styles.menuText}>
              <span>{t('menu.settings')}</span>
              <span className={styles.menuHint}>{t('menu.settingsHint')}</span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            aria-expanded={languages}
            onClick={() => setLanguages((v) => !v)}
          >
            <Icon name="globe" />
            <span className={styles.menuText}>
              <span>{t('menu.language')}</span>
              <span className={styles.menuHint}>{nameOf(resolveLanguage(settings.language))}</span>
            </span>
            <span className={[styles.menuChevron, languages && styles.turned].filter(Boolean).join(' ')}>
              <Icon name="forward" size={16} />
            </span>
          </button>
          {languages && (
            <div className={styles.subMenu}>
              {LANGUAGE_CHOICES.map((code) => (
                <button
                  key={code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={settings.language === code}
                  className={styles.subItem}
                  lang={code === 'system' ? undefined : code}
                  onClick={() => {
                    update({ language: code })
                    close()
                  }}
                >
                  <span>{nameOf(code)}</span>
                  {settings.language === code && <Icon name="check" size={16} />}
                </button>
              ))}
            </div>
          )}

          <fieldset className={styles.themeRow}>
            <legend className="visually-hidden">{t('menu.theme')}</legend>
            <span className={styles.themeLabel} aria-hidden="true">
              <Icon name={themeIcon} />
              <span>{t('menu.theme')}</span>
            </span>
            <span className={styles.themeSwitch}>
              {THEMES.map((theme) => (
                <label key={theme.id} className={styles.themeOption} title={t(`theme.${theme.id}`)}>
                  <input
                    type="radio"
                    name="menu-theme"
                    className="visually-hidden"
                    aria-label={t(`theme.${theme.id}`)}
                    checked={settings.theme === theme.id}
                    onChange={() => update({ theme: theme.id })}
                  />
                  <Icon name={theme.icon} size={16} />
                </label>
              ))}
            </span>
          </fieldset>
        </div>
      )}
      <button
        type="button"
        className={styles.menuButton}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          setLanguages(false)
          toggle()
        }}
      >
        <Icon name="settings" />
        <span>{t('menu.button')}</span>
      </button>
    </div>
  )
}

/**
 * Your orbs are always in the sidebar; pick one to talk to it. On phones the sidebar slides in.
 * Settings pages open in a window over the chat you came from; `background` holds the chat routes for that.
 */
export function AppShell({ background = [] }: { background?: RouteObject[] }) {
  const { t } = useTranslation()
  const { data: orbs } = useOrbs()
  const { data: sources } = useContextSources()
  const { data: chats } = useConversations()
  // The chat each orb is busy in: answering, or waiting for your approval. Picking that orb opens it, so a reply
  // you left, or a question it asked you there, is easy to find. Answering wins over waiting.
  const busyIn = new Map<string, { chatId: string; replying: boolean }>()
  for (const c of chats ?? []) {
    if (c.replying) busyIn.set(c.orbId, { chatId: c.id, replying: true })
    else if (c.waitingForApproval && !busyIn.has(c.orbId))
      busyIn.set(c.orbId, { chatId: c.id, replying: false })
  }
  const { settings } = useSettings()
  // The layout sits above the chat route, so it reads the orb from the URL itself.
  const orbId = useMatch('/orbs/:orbId/*')?.params.orbId
  const [drawer, setDrawer] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const inSettings = useMatches().some((m) => (m.handle as { settings?: boolean } | undefined)?.settings)

  // The last chat address: the settings window shows it behind and goes back to it when it closes.
  // Updated while rendering (React's pattern for state that follows a prop), so the chat is right on the first paint.
  const [lastChat, setLastChat] = useState('/')
  if (!inSettings && lastChat !== location.pathname) setLastChat(location.pathname)
  const behind = useRoutes(background, lastChat)

  // On the home screen the chat opens with the orb you used last.
  const chatOrbId = inSettings ? lastChat.match(/^\/orbs\/([^/]+)\/chat/)?.[1] : orbId
  const activeId = chatOrbId ?? (orbs?.find((o) => o.id === settings.lastOrbId) ?? orbs?.[0])?.id

  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skip}>
        {t('shell.skip')}
      </a>

      <header className={styles.topBar}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label={t('shell.openMenu')}
          aria-expanded={drawer}
          onClick={() => setDrawer(true)}
        >
          <Icon name="menu" />
        </button>
        <Link to="/" className={styles.brand}>
          <span className={styles.wordmark}>orbs</span>
        </Link>
        <Link to="/orbs/new" className={styles.iconButton} aria-label={t('shell.newOrb')}>
          <Icon name="plus" />
        </Link>
      </header>

      {drawer && <div className={styles.scrim} onClick={() => setDrawer(false)} aria-hidden="true" />}

      {/* Following a link or opening settings from the drawer closes it. */}
      <aside
        className={[styles.sidebar, drawer && styles.open].filter(Boolean).join(' ')}
        onClickCapture={(e) => {
          if ((e.target as Element).closest('a, [role="menuitem"]:not([aria-expanded])')) setDrawer(false)
        }}
      >
        <div className={styles.sidebarHead}>
          <Link to="/" className={styles.brand}>
            <Orb
              size={28}
              appearance={{ eyes: 'dots', accessory: 'none', blush: false, glow: false, floating: false }}
            />
            <span className={styles.wordmark}>orbs</span>
          </Link>
          <button
            type="button"
            className={[styles.iconButton, styles.closeDrawer].join(' ')}
            aria-label={t('shell.closeMenu')}
            onClick={() => setDrawer(false)}
          >
            <Icon name="close" />
          </button>
        </div>

        <nav aria-label={t('shell.yourOrbs')} className={styles.roster}>
          <span className={styles.sectionLabel}>{t('shell.yourOrbs')}</span>
          {orbs?.map((orb) => {
            const tone = statusOf(orb, sources)
            const statusLabel = t(`shell.status.${tone}`)
            const active = orb.id === activeId
            const busy = busyIn.get(orb.id)
            return (
              <Link
                key={orb.id}
                to={busy ? `/orbs/${orb.id}/chat/${busy.chatId}` : `/orbs/${orb.id}/chat`}
                className={[styles.orbItem, active && styles.active].filter(Boolean).join(' ')}
                aria-current={active ? 'page' : undefined}
              >
                <Orb
                  size={32}
                  state={busy ? (busy.replying ? 'thinking' : 'waiting') : 'idle'}
                  appearance={{ ...orb.appearance, glow: false, floating: false, accessory: 'none' }}
                />
                <span className={styles.orbText}>
                  <span className={styles.orbName}>{orb.name}</span>
                  {busy ? (
                    <span className={styles.orbDescription} data-waiting={!busy.replying || undefined}>
                      {busy.replying ? t('chats.replying') : t('chats.waiting')}
                    </span>
                  ) : (
                    orb.description && <span className={styles.orbDescription}>{orb.description}</span>
                  )}
                </span>
                <span className={styles.dot} data-tone={tone} title={statusLabel}>
                  <span className="visually-hidden">{statusLabel}</span>
                </span>
              </Link>
            )
          })}
          <Link to="/orbs/new" className={styles.newOrb}>
            <span className={styles.newOrbIcon}>
              <Icon name="plus" size={16} />
            </span>
            {t('shell.newOrb')}
          </Link>
        </nav>

        <SettingsMenu />
      </aside>

      <main id="main" className={styles.main}>
        <DemoBanner />
        {inSettings ? (
          <>
            {behind}
            <Outlet context={{ close: () => navigate(lastChat) }} />
          </>
        ) : (
          <Outlet />
        )}
        <UpdateNotice />
      </main>
    </div>
  )
}

/** The pages behind "Settings": they open in the settings window over the chat. */
export function SettingsLayout() {
  const context = useOutletContext<{ close: () => void } | undefined>()
  const navigate = useNavigate()
  return <SettingsDialog onClose={context?.close ?? (() => navigate('/'))} />
}

/** Padding and a readable width for a page on its own, such as "not found". */
export function PageLayout() {
  return (
    <div className={styles.page}>
      <Outlet />
    </div>
  )
}
