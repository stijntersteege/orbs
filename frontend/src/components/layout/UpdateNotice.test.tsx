import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { UpdateStatus } from '@/api/types'
import { UpdatesCard } from '@/features/settings/UpdatesCard'
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from '@/lib/settings'
import { mockApi, renderPage } from '@/test/render'
import { UpdateNotice } from './UpdateNotice'

const account = (isAdmin: boolean) => ({
  user: { id: 'u1', email: 'me@example.com', displayName: 'Me', isAdmin, hasPassword: true },
  passkeys: [],
  sessions: [],
})

const newer: UpdateStatus = {
  enabled: true,
  currentVersion: '1.2.0',
  install: 'desktop',
  latestVersion: '1.3.0',
  updateAvailable: true,
  releaseUrl: 'https://github.com/stijntersteege/orbs/releases/tag/v1.3.0',
  downloadUrl: 'https://github.com/stijntersteege/orbs/releases/download/v1.3.0/Orbs-Windows-x64-setup.exe',
  checkedAt: '2026-11-29T10:00:00Z',
  checkFailed: false,
}

describe('UpdateNotice', () => {
  it('offers the installer for this computer when a newer version is out', async () => {
    mockApi({ 'GET /api/account': account(true), 'GET /api/updates': newer })
    renderPage(<UpdateNotice />)

    expect(await screen.findByText('Orbs 1.3.0 is available')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('href', newer.downloadUrl)
    expect(screen.getByRole('link', { name: "What's new" })).toHaveAttribute('href', newer.releaseUrl)
  })

  it('stays quiet about a version after Later', async () => {
    mockApi({ 'GET /api/account': account(true), 'GET /api/updates': newer })
    const user = userEvent.setup()
    renderPage(<UpdateNotice />)

    await user.click(await screen.findByRole('button', { name: 'Later' }))

    expect(screen.queryByText('Orbs 1.3.0 is available')).not.toBeInTheDocument()
    expect(loadSettings().skippedUpdate).toBe('1.3.0')
  })

  it('does not ask when automatic checks are off, or for people who cannot install updates', async () => {
    const fetch = mockApi({ 'GET /api/account': account(false), 'GET /api/updates': newer })
    renderPage(<UpdateNotice />)
    await screen.findByText(() => true).catch(() => undefined)

    expect(fetch.mock.calls.some(([url]) => String(url).includes('/api/updates'))).toBe(false)
    expect(screen.queryByText('Orbs 1.3.0 is available')).not.toBeInTheDocument()
  })

  it('points servers to the upgrade guide', async () => {
    mockApi({
      'GET /api/account': account(true),
      'GET /api/updates': { ...newer, install: 'container', downloadUrl: undefined },
    })
    renderPage(<UpdateNotice />)

    expect(await screen.findByRole('link', { name: 'How to update' })).toHaveAttribute(
      'href',
      expect.stringContaining('self-hosting'),
    )
  })
})

describe('UpdatesCard', () => {
  it('checks by hand when automatic checks are off', async () => {
    saveSettings({ ...DEFAULT_SETTINGS, updateChecks: false })
    const fetch = mockApi({
      'GET /api/account': account(true),
      'GET /api/updates': { ...newer, latestVersion: '1.2.0', updateAvailable: false },
    })
    const user = userEvent.setup()
    renderPage(<UpdatesCard />)

    expect(await screen.findByText('Not checked yet.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Check now' }))

    expect(await screen.findByText(/You have the latest version/)).toBeInTheDocument()
    expect(fetch.mock.calls.some(([url]) => String(url).includes('/api/updates?refresh=true'))).toBe(true)
  })

  it('turns automatic checks off', async () => {
    mockApi({ 'GET /api/account': account(true), 'GET /api/updates': newer })
    const user = userEvent.setup()
    renderPage(<UpdatesCard />)

    await user.click(await screen.findByRole('switch', { name: /Check for updates automatically/ }))

    expect(loadSettings().updateChecks).toBe(false)
  })
})
