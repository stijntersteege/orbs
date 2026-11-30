import { StrictMode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MediaImage } from './MediaImage'

afterEach(() => vi.unstubAllGlobals())

it('shows a picture whose address is still valid when it opens again from the cache', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('png', { status: 200, headers: { 'Content-Type': 'image/png' } })),
  )
  let made = 0
  const released = new Set<string>()
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:picture-${++made}`)
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => void released.add(url))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const id = '0b9f6c1e-2a8d-4c55-9c2f-2f6a8d1b7e10'
  // Already loaded once, as when a finished reply shows the picture its live version showed.
  client.setQueryData(['media', id], new Blob(['png']))

  render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <MediaImage id={id} alt="Screenshot" />
      </QueryClientProvider>
    </StrictMode>,
  )

  const picture = await screen.findByRole('img', { name: 'Screenshot' })
  expect(released.has(picture.getAttribute('src')!)).toBe(false)
})
