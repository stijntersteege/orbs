import type { IconName } from '@/components/ui/icons'

export type SectionKey =
  | 'account'
  | 'notifications'
  | 'general'
  | 'orbs'
  | 'models'
  | 'context'
  | 'tools'
  | 'skills'
  | 'schedules'
  | 'channels'
  | 'people'

export interface SettingsSection {
  key: SectionKey
  to: string
  icon: IconName
  /** Also highlighted on pages below it, such as /orbs/new under /orbs. */
  prefix?: boolean
}

/**
 * The sidebar of the settings window, in groups: things about you, your orbs, and the server.
 * Labels and hints live in the language files under nav.<key>.
 */
export const SETTINGS_GROUPS: {
  key: 'you' | 'orbs' | 'server'
  admin?: boolean
  items: SettingsSection[]
}[] = [
  {
    key: 'you',
    items: [
      { key: 'account', to: '/account', icon: 'user' },
      { key: 'notifications', to: '/notifications', icon: 'bell' },
      { key: 'general', to: '/settings', icon: 'settings' },
    ],
  },
  {
    key: 'orbs',
    items: [
      { key: 'orbs', to: '/orbs', icon: 'orbs', prefix: true },
      { key: 'models', to: '/models', icon: 'models' },
      { key: 'context', to: '/context', icon: 'context', prefix: true },
      { key: 'tools', to: '/tools', icon: 'plug' },
      { key: 'skills', to: '/skills', icon: 'note' },
      { key: 'schedules', to: '/schedules', icon: 'clock' },
      { key: 'channels', to: '/channels', icon: 'chat' },
    ],
  },
  {
    key: 'server',
    admin: true,
    items: [{ key: 'people', to: '/users', icon: 'users' }],
  },
]
