import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import type { UpdateStatus } from '@/api/types'
import { UpdatesCard } from '@/features/settings/UpdatesCard'
import { DESKTOP_BRIDGE, type DesktopBridge } from '@/lib/desktop'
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

type Invoke = DesktopBridge['invoke']

/** Pretends to run inside the desktop app. */
const inDesktopApp = (invoke: Invoke) => Object.assign(window, { [DESKTOP_BRIDGE]: { invoke } })

/** Never settles, like a successful install: the app restarts before it could answer. */
const restarting = () => vi.fn<Invoke>(() => new Promise<never>(() => undefined))

afterEach(() => {
  Reflect.deleteProperty(window, DESKTOP_BRIDGE)
})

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

  describe('in the desktop app', () => {
    it('installs the update in place and restarts', async () => {
      const invoke = restarting()
      inDesktopApp(invoke)
      mockApi({ 'GET /api/account': account(true), 'GET /api/updates': newer })
      const user = userEvent.setup()
      renderPage(<UpdateNotice />)

      await user.click(await screen.findByRole('button', { name: 'Install and restart' }))

      expect(invoke).toHaveBeenCalledWith('install_update')
      expect(await screen.findByText(/Orbs closes for a moment/)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Install and restart' })).toBeDisabled()
      expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('href', newer.downloadUrl)
    })

    it('says what went wrong when the install fails', async () => {
      inDesktopApp(vi.fn<Invoke>(() => Promise.reject(new Error('Could not download Orbs 1.3.0'))))
      mockApi({ 'GET /api/account': account(true), 'GET /api/updates': newer })
      const user = userEvent.setup()
      renderPage(<UpdateNotice />)

      await user.click(await screen.findByRole('button', { name: 'Install and restart' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not install the update: Could not download Orbs 1.3.0',
      )
    })
  })

  it('only offers the download in a browser', async () => {
    mockApi({ 'GET /api/account': account(true), 'GET /api/updates': newer })
    renderPage(<UpdateNotice />)

    expect(await screen.findByRole('link', { name: 'Download' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Install and restart' })).not.toBeInTheDocument()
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

  it('installs in place from the desktop app', async () => {
    const invoke = restarting()
    inDesktopApp(invoke)
    mockApi({ 'GET /api/account': account(true), 'GET /api/updates': newer })
    const user = userEvent.setup()
    renderPage(<UpdatesCard />)

    await user.click(await screen.findByRole('button', { name: 'Install and restart' }))

    expect(invoke).toHaveBeenCalledWith('install_update')
  })

  it('turns automatic checks off', async () => {
    mockApi({ 'GET /api/account': account(true), 'GET /api/updates': newer })
    const user = userEvent.setup()
    renderPage(<UpdatesCard />)

    await user.click(await screen.findByRole('switch', { name: /Check for updates automatically/ }))

    expect(loadSettings().updateChecks).toBe(false)
  })
})
