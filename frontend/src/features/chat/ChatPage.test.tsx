import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Orb, Provider } from '@/api/types'
import { DEFAULT_APPEARANCE } from '@/api/types'
import { mockApi, renderRoute } from '@/test/render'
import { ChatPage, keepsFollowing } from './ChatPage'

const pip: Orb = {
  id: 'o1',
  name: 'Pip',
  description: 'Work sidekick',
  instructions: '',
  appearance: DEFAULT_APPEARANCE,
  contextSourceIds: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

const echo: Provider = {
  id: 'p1',
  name: 'Echo',
  kind: 'echo',
  hasApiKey: false,
  defaultModel: 'echo-1',
  isEnabled: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

const routes = [
  { path: '/', element: <ChatPage /> },
  { path: '/orbs/:orbId/chat', element: <ChatPage /> },
  { path: '/orbs/:orbId/chat/:conversationId', element: <ChatPage /> },
]

describe('ChatPage', () => {
  it('opens on a new chat with the model picker on top', async () => {
    mockApi({
      'GET /api/orbs': [pip],
      'GET /api/providers': [echo],
      'GET /api/context-sources': [],
      'GET /api/providers/p1/models': [{ id: 'echo-1' }, { id: 'echo-2' }],
    })

    renderRoute(routes, '/')

    expect(await screen.findByRole('heading', { name: 'What can Pip help with?' })).toBeInTheDocument()
    expect(screen.getByLabelText('Message Pip')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Model: Auto' })).toBeInTheDocument()
  })

  it('switches the orb to the model people pick', async () => {
    const save = vi.fn<(init?: RequestInit) => Orb>((_init) => ({
      ...pip,
      model: { providerId: 'p1', model: 'echo-2' },
    }))
    mockApi({
      'GET /api/orbs': [pip],
      'GET /api/providers': [echo],
      'GET /api/context-sources': [],
      'GET /api/providers/p1/models': [{ id: 'echo-1' }, { id: 'echo-2' }],
      'PUT /api/orbs/o1': save,
    })

    renderRoute(routes, '/orbs/o1/chat')

    await userEvent.click(await screen.findByRole('button', { name: 'Model: Auto' }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /echo-2/ }))

    expect(save).toHaveBeenCalled()
    const body = JSON.parse(String(save.mock.calls[0]?.[0]?.body)) as { model: unknown }
    expect(body.model).toEqual({ providerId: 'p1', model: 'echo-2' })
  })

  it('asks people to connect a model first', async () => {
    mockApi({ 'GET /api/orbs': [pip], 'GET /api/providers': [], 'GET /api/context-sources': [] })

    renderRoute(routes, '/')

    const links = await screen.findAllByRole('link', { name: 'Connect a model' })
    expect(links[0]).toHaveAttribute('href', '/models')
  })

  it('offers starter prompts made from what the orb reads', async () => {
    mockApi({
      'GET /api/orbs': [{ ...pip, contextSourceIds: ['s1'] }],
      'GET /api/providers': [],
      'GET /api/context-sources': [
        {
          id: 's1',
          name: 'Roadmap',
          kind: 'text',
          status: 'ready',
          location: '',
          input: '',
          contentLength: 10,
        },
      ],
    })

    renderRoute(routes, '/orbs/o1/chat')

    const ideas = await screen.findByRole('list', { name: 'Ideas to ask Pip' })
    // Without a model nothing can be sent yet, so the idea goes into the message box.
    await userEvent.click(within(ideas).getByRole('button', { name: 'Summarize Roadmap' }))
    expect(screen.getByLabelText('Message Pip')).toHaveValue('Summarize Roadmap')
  })

  it('shows an activity panel with what the orb can read', async () => {
    mockApi({
      'GET /api/orbs': [{ ...pip, contextSourceIds: ['s1'] }],
      'GET /api/providers': [echo],
      'GET /api/context-sources': [
        {
          id: 's1',
          name: 'Roadmap',
          kind: 'text',
          status: 'ready',
          location: '',
          input: '',
          contentLength: 10,
        },
      ],
      'GET /api/conversations': [],
      'GET /api/providers/p1/models': [{ id: 'echo-1' }],
    })

    renderRoute(routes, '/orbs/o1/chat')

    // On narrow screens (jsdom is 1024 px wide) the panel opens from the header.
    await userEvent.click(await screen.findByRole('button', { name: 'Activity', expanded: false }))
    const panel = await screen.findByRole('complementary', { name: 'Activity' })
    expect(panel).toHaveTextContent('When Pip answers, you see here what it read')
    expect(await within(panel).findByText('Roadmap')).toBeInTheDocument()
  })

  it('loads earlier messages of a long chat on request', async () => {
    const message = (id: string, content: string, minute: number) => ({
      id,
      role: 'user' as const,
      content,
      createdAt: `2026-01-01T00:0${minute}:00Z`,
    })
    mockApi({
      'GET /api/orbs': [pip],
      'GET /api/providers': [echo],
      'GET /api/context-sources': [],
      'GET /api/conversations': [],
      'GET /api/providers/p1/models': [{ id: 'echo-1' }],
      'GET /api/conversations/c1': {
        id: 'c1',
        orbId: 'o1',
        title: 'Long chat',
        createdAt: '',
        updatedAt: '',
        messages: [message('m2', 'Second', 2)],
        hasMoreMessages: true,
      },
      'GET /api/conversations/c1/messages': { messages: [message('m1', 'First', 1)], hasMore: false },
    })

    renderRoute(routes, '/orbs/o1/chat/c1')
    expect(await screen.findByText('Second')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Load earlier messages' }))

    expect(await screen.findByText('First')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load earlier messages' })).not.toBeInTheDocument()
  })

  it('offers to read replies aloud when a provider can speak', async () => {
    mockApi({
      'GET /api/orbs': [pip],
      'GET /api/providers': [echo],
      'GET /api/context-sources': [],
      'GET /api/providers/p1/models': [{ id: 'echo-1' }],
      'GET /api/voice': { canListen: false, canSpeak: true, voices: ['alloy'] },
    })
    renderRoute(routes, '/orbs/o1/chat')

    const toggle = await screen.findByRole('button', { name: 'Read replies aloud' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })

  it('always shows the microphone and explains how to set up talking', async () => {
    vi.stubGlobal('MediaRecorder', function MediaRecorder() {})
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn<() => Promise<MediaStream>>() },
      configurable: true,
    })
    mockApi({
      'GET /api/orbs': [pip],
      'GET /api/providers': [echo],
      'GET /api/context-sources': [],
      'GET /api/providers/p1/models': [{ id: 'echo-1' }],
      'GET /api/voice': { canListen: false, canSpeak: false, voices: [] },
    })
    renderRoute(routes, '/orbs/o1/chat')

    await userEvent.click(await screen.findByRole('button', { name: 'Talk (not set up yet)' }))

    expect(screen.getByText(/choose a speech-to-text model/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Models' })).toHaveAttribute('href', '/models')
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'mediaDevices')
  })

  it('says why the microphone is off on an address that is not secure', async () => {
    vi.stubGlobal('isSecureContext', false)
    mockApi({
      'GET /api/orbs': [pip],
      'GET /api/providers': [echo],
      'GET /api/context-sources': [],
      'GET /api/providers/p1/models': [{ id: 'echo-1' }],
      'GET /api/voice': { canListen: true, canSpeak: false, voices: [] },
    })
    renderRoute(routes, '/orbs/o1/chat')

    await userEvent.click(await screen.findByRole('button', { name: 'Talk (not set up yet)' }))

    expect(screen.getByText(/only allow the microphone on a secure address/)).toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('attaches picked files and offers to remember them', async () => {
    mockApi({
      'GET /api/orbs': [pip],
      'GET /api/providers': [echo],
      'GET /api/context-sources': [],
      'GET /api/providers/p1/models': [{ id: 'echo-1' }],
    })
    const user = userEvent.setup()
    const { container } = renderRoute(routes, '/orbs/o1/chat')

    expect(await screen.findByRole('button', { name: 'Attach files' })).toBeInTheDocument()
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
    await user.upload(input, new File(['Soup on Friday'], 'menu.md'))

    expect(screen.getByRole('list', { name: 'Files to send' })).toHaveTextContent('menu.md')
    expect(screen.getByRole('checkbox', { name: 'Remember for Pip, in every chat' })).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Remove menu.md' }))
    expect(screen.queryByRole('list', { name: 'Files to send' })).not.toBeInTheDocument()
  })
})

describe('keepsFollowing', () => {
  it('stops following when you scroll up, and follows again at the bottom', () => {
    expect(keepsFollowing(true, false, 400, 900)).toBe(false)
    expect(keepsFollowing(false, true, 1200, 400)).toBe(true)
  })

  it('keeps following when a big piece of the reply arrives at once', () => {
    // The page grew by far more than the bottom margin, but you did not move.
    expect(keepsFollowing(true, false, 900, 900)).toBe(true)
  })

  it('stays put when you are reading higher up and the reply grows', () => {
    expect(keepsFollowing(false, false, 400, 400)).toBe(false)
  })
})
