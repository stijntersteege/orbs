import { act, renderHook } from '@testing-library/react'
import type { Message } from '@/api/types'
import { ANNOUNCE_DELAY, useReplyAnnouncement } from './useReplyAnnouncement'

const message = (id: string, role: Message['role'], content: string): Message => ({
  id,
  role,
  content,
  createdAt: '2026-01-01T09:00:00Z',
})

type Props = Parameters<typeof useReplyAnnouncement>[0]

describe('useReplyAnnouncement', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const start = (props: Props) => renderHook((p: Props) => useReplyAnnouncement(p), { initialProps: props })
  const wait = () => act(() => vi.advanceTimersByTime(ANNOUNCE_DELAY))

  it('stays quiet about the history that loads with a chat', () => {
    const view = start({ messages: [], isStreaming: false, waiting: false, name: 'Pip' })
    view.rerender({
      messages: [message('1', 'user', 'Hi'), message('2', 'assistant', 'Hello!')],
      isStreaming: false,
      waiting: false,
      name: 'Pip',
    })
    wait()
    expect(view.result.current).toBe('')
  })

  it('says the orb is working once, then reads the finished reply instead of every token', () => {
    const asked = [message('1', 'user', 'Hi')]
    const view = start({ messages: asked, isStreaming: true, waiting: false, name: 'Pip' })
    wait()
    expect(view.result.current).toBe('Pip is working on a reply')

    view.rerender({ messages: asked, isStreaming: true, waiting: false, name: 'Pip' })
    view.rerender({
      messages: [...asked, message('2', 'assistant', 'Hello there')],
      isStreaming: false,
      waiting: false,
      name: 'Pip',
    })
    expect(view.result.current).toBe('Pip is working on a reply')
    wait()
    expect(view.result.current).toBe('Pip replied: Hello there')
  })

  it('tells when the orb waits for approval', () => {
    const view = start({ messages: [], isStreaming: false, waiting: true, name: 'Pip' })
    wait()
    expect(view.result.current).toBe('Pip is waiting for your approval')
  })
})
