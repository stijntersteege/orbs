import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_APPEARANCE } from '@/api/types'
import i18n from '@/i18n'
import { loadSettings } from '@/lib/settings'
import { mockApi, renderRoute } from '@/test/render'
import { AppShell, SettingsLayout } from './AppShell'

const account = (isAdmin: boolean) => ({
  user: { id: 'u1', email: 'me@example.com', displayName: 'Me', isAdmin, hasPassword: true },
  passkeys: [],
  sessions: [],
})

function renderShell(url = '/', isAdmin = true) {
  mockApi({
    'GET /api/orbs': [],
    'GET /api/context': [],
    'GET /api/account': account(isAdmin),
  })
  return renderRoute(
    [
      {
        path: '/',
        element: <AppShell background={[{ path: '/', element: <p>The chat</p> }]} />,
        children: [
          { index: true, element: <p>The chat</p> },
          {
            element: <SettingsLayout />,
            handle: { settings: true },
            children: [
              { path: 'settings', element: <h1>General page</h1> },
              { path: 'account', element: <h1>Account page</h1> },
            ],
          },
        ],
      },
    ],
    url,
  )
}

afterEach(() => void i18n.changeLanguage('en'))

describe('Settings and more', () => {
  it('opens the settings window from the menu', async () => {
    const user = userEvent.setup()
    const { router } = renderShell()

    await user.click(screen.getByRole('button', { name: 'Settings and more' }))
    await user.click(screen.getByRole('menuitem', { name: /^Settings/ }))

    expect(router.state.location.pathname).toBe('/settings')
    const dialog = await screen.findByRole('dialog', { name: 'Settings' })
    expect(within(dialog).getByRole('heading', { name: 'General page' })).toBeInTheDocument()
    // The chat stays behind the window.
    expect(screen.getByText('The chat')).toBeInTheDocument()
  })

  it('switches the language and remembers it', async () => {
    const user = userEvent.setup()
    renderShell()

    await user.click(screen.getByRole('button', { name: 'Settings and more' }))
    await user.click(screen.getByRole('menuitem', { name: /^Language/ }))
    await user.click(screen.getByRole('menuitemradio', { name: 'Deutsch' }))

    expect(await screen.findByRole('button', { name: 'Einstellungen und mehr' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('de')
    expect(loadSettings().language).toBe('de')
  })

  it('switches the theme', async () => {
    const user = userEvent.setup()
    renderShell()

    await user.click(screen.getByRole('button', { name: 'Settings and more' }))
    await user.click(screen.getByRole('radio', { name: 'Dark' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(loadSettings().theme).toBe('dark')
  })
})

describe('Settings window', () => {
  it('groups its sections, and shows server sections to admins only', async () => {
    renderShell('/account', false)

    const nav = await screen.findByRole('navigation', { name: 'Settings sections' })
    expect(within(nav).getByRole('link', { name: 'My account' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Manage orbs' })).toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: 'People' })).not.toBeInTheDocument()
  })

  it('closes back to the chat', async () => {
    const user = userEvent.setup()
    const { router } = renderShell('/settings')

    await user.click(await screen.findByRole('button', { name: 'Close settings' }))

    expect(router.state.location.pathname).toBe('/')
  })
})

describe('Your orbs', () => {
  const orb = (id: string, name: string) => ({
    id,
    name,
    description: `About ${name}`,
    instructions: '',
    appearance: DEFAULT_APPEARANCE,
    contextSourceIds: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  })
  const chat = (id: string, orbId: string, extra: object) => ({
    id,
    orbId,
    title: id,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...extra,
  })

  it('shows which orb is writing and which waits for you, and opens that chat', async () => {
    mockApi({
      'GET /api/orbs': [orb('pip', 'Pip'), orb('byte', 'Byte'), orb('echo', 'Echo')],
      'GET /api/context': [],
      'GET /api/account': account(true),
      'GET /api/conversations': [
        chat('c1', 'pip', { replying: true }),
        chat('c2', 'byte', { waitingForApproval: true }),
      ],
    })
    renderRoute([{ path: '/', element: <AppShell />, children: [{ index: true, element: <p>The chat</p> }] }])

    const pip = await screen.findByRole('link', { name: /Pip Writing…/ })
    expect(pip).toHaveAttribute('href', '/orbs/pip/chat/c1')
    expect(await screen.findByRole('link', { name: /Byte Waiting for you/ })).toHaveAttribute(
      'href',
      '/orbs/byte/chat/c2',
    )
    expect(screen.getByRole('link', { name: /Echo About Echo/ })).toHaveAttribute('href', '/orbs/echo/chat')
  })
})
