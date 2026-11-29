import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, createHashRouter, RouterProvider, type RouteObject } from 'react-router'
import { useTranslation } from 'react-i18next'
import { AppShell, PageLayout, SettingsLayout } from '@/components/layout/AppShell'
import { ButtonLink, EmptyState } from '@/components/ui'
import { Orb } from '@/components/orb/Orb'
import { ChatsPage } from '@/features/chat/ChatsPage'
import { ChatPage } from '@/features/chat/ChatPage'
import { ContextSourcePage } from '@/features/context/ContextSourcePage'
import { ContextPage } from '@/features/context/ContextPage'
import { ModelsPage } from '@/features/models/ModelsPage'
import { OrbEditorPage } from '@/features/orbs/OrbEditorPage'
import { OrbsPage } from '@/features/orbs/OrbsPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { AccountPage } from '@/features/account/AccountPage'
import { NotificationsPage } from '@/features/account/NotificationsPage'
import { AuthGate } from '@/features/account/AuthGate'
import { UsersPage } from '@/features/account/UsersPage'
import { ToolsPage } from '@/features/tools/ToolsPage'
import { SchedulesPage } from '@/features/schedules/SchedulesPage'
import { SkillsPage } from '@/features/skills/SkillsPage'
import { ChannelsPage } from '@/features/channels/ChannelsPage'
import { IS_DEMO } from '@/demo/mode'
import { SettingsProvider } from './SettingsContext'

function NotFound() {
  const { t } = useTranslation()
  return (
    <EmptyState>
      <Orb size={96} appearance={{ eyes: 'wide', mouth: 'open', accessory: 'none' }} />
      <h1>{t('notFound.title')}</h1>
      <p>{t('notFound.body')}</p>
      <ButtonLink to="/" variant="primary">
        {t('notFound.back')}
      </ButtonLink>
    </EmptyState>
  )
}

/** The chat, also drawn behind the settings window. */
const chatRoutes: RouteObject[] = [
  { path: '/', element: <ChatPage /> },
  { path: '/orbs/:orbId/chat', element: <ChatPage /> },
  { path: '/orbs/:orbId/chat/:conversationId', element: <ChatPage /> },
]

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell background={chatRoutes} />,
    children: [
      // Chatting is the home screen. Everything else opens in the settings window.
      { index: true, element: <ChatPage /> },
      { path: 'orbs/:orbId/chat', element: <ChatPage /> },
      { path: 'orbs/:orbId/chat/:conversationId', element: <ChatPage /> },
      {
        element: <SettingsLayout />,
        handle: { settings: true },
        children: [
          { path: 'orbs', element: <OrbsPage /> },
          { path: 'orbs/new', element: <OrbEditorPage /> },
          { path: 'orbs/:orbId', element: <OrbEditorPage /> },
          { path: 'orbs/:orbId/chats', element: <ChatsPage /> },
          { path: 'context', element: <ContextPage /> },
          { path: 'context/:sourceId', element: <ContextSourcePage /> },
          { path: 'models', element: <ModelsPage /> },
          { path: 'tools', element: <ToolsPage /> },
          { path: 'skills', element: <SkillsPage /> },
          { path: 'schedules', element: <SchedulesPage /> },
          { path: 'channels', element: <ChannelsPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'account', element: <AccountPage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: 'users', element: <UsersPage /> },
        ],
      },
      {
        element: <PageLayout />,
        children: [{ path: '*', element: <NotFound /> }],
      },
    ],
  },
]

export function createQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, retry: 1 } } })
}

// The demo is static hosting without server-side routing, so it keeps the route in the URL hash.
const router = IS_DEMO ? createHashRouter(routes) : createBrowserRouter(routes)
const queryClient = createQueryClient()

export function App() {
  return (
    <SettingsProvider>
      <QueryClientProvider client={queryClient}>
        <AuthGate>
          <RouterProvider router={router} />
        </AuthGate>
      </QueryClientProvider>
    </SettingsProvider>
  )
}
