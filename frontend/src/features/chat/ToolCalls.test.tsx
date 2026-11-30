import { screen } from '@testing-library/react'
import { vi } from 'vitest'
import { mockApi, renderPage } from '@/test/render'
import { ToolCalls } from './ToolCalls'

const shot = '11111111-2222-3333-4444-555555555555'

describe('ToolCalls', () => {
  it('says plainly what the orb did and shows screenshots as pictures', async () => {
    mockApi({ [`GET /api/media/${shot}`]: {} })
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:shot', revokeObjectURL: () => undefined }),
    )
    renderPage(
      <ToolCalls
        calls={[
          {
            callId: '1',
            tool: 'fetch_page',
            arguments: '{"url":"https://example.com/a"}',
            result: 'Title: Example',
          },
          {
            callId: '2',
            tool: 'screenshot_page',
            arguments: '{"url":"example.com"}',
            result: `Took a screenshot.\n\n![Screenshot of https://example.com/](media:${shot})`,
          },
          { callId: '3', tool: 'web_search', arguments: '{"query":"orbs"}' },
        ]}
      />,
    )

    expect(screen.getByText('Read example.com')).toBeInTheDocument()
    expect(screen.getByText('Took a screenshot of example.com')).toBeInTheDocument()
    expect(screen.getByText('Searching for “orbs”…')).toBeInTheDocument()
    expect(await screen.findByAltText('Screenshot of https://example.com/')).toHaveAttribute(
      'src',
      'blob:shot',
    )
  })

  it('says plainly when a tool did not work', () => {
    renderPage(
      <ToolCalls
        calls={[
          {
            callId: '1',
            tool: 'fetch_page',
            arguments: '{"url":"https://example.com"}',
            result: 'Refused',
            isError: true,
          },
          { callId: '2', tool: 'calculator', arguments: '{}', result: 'Bad sum', isError: true },
        ]}
      />,
    )
    expect(screen.getByText('Could not read example.com')).toBeInTheDocument()
    expect(screen.queryByText('Read example.com')).not.toBeInTheDocument()
    expect(screen.getAllByText('failed')).toHaveLength(1)
  })

  it('marks a declined tool call', () => {
    renderPage(
      <ToolCalls
        calls={[{ callId: '1', tool: 'fetch_page', arguments: '{}', result: 'no', decision: 'denied' }]}
      />,
    )
    expect(screen.getByText('declined')).toBeInTheDocument()
  })
})
