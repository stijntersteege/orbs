// The desktop download buttons. Every page renders both the Windows and the Mac button;
// download.js then shows only the one for the visitor's computer and offers the others below it.
// Without JavaScript, both stay visible.
import { translator } from './i18n.mjs'
import { REPO } from './layout.mjs'

const latest = (file) => `${REPO}/releases/latest/download/${file}`

/** Files on every GitHub release, named by .github/workflows/desktop.yml. */
export const DOWNLOADS = {
  windows: latest('Orbs-Windows-x64-setup.exe'),
  mac: latest('Orbs-macOS-AppleSilicon.dmg'),
  macIntel: latest('Orbs-macOS-Intel.dmg'),
}

const BRANDS = {
  windows:
    '<path d="M3 5.6 10.4 4.6v6.9H3zM11.4 4.4 21 3v8.5h-9.6zM3 12.5h7.4v6.9L3 18.4zM11.4 12.5H21V21l-9.6-1.4z"/>',
  apple:
    '<path d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.9-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.5 1.3-2.6-.1 0-2.5-1-2.5-3.7zM14.1 5.9c.6-.8 1.1-1.8 1-2.9-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.7-1 2.7 1 .1 2-.5 2.7-1.2z"/>',
}

/** A filled platform logo (Windows or Apple). */
export function brandIcon(name, size = 20) {
  return `<svg class="icon brand-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${BRANDS[name]}</svg>`
}

/**
 * The download buttons and the line with the other versions.
 * `buttonClass` styles the main buttons; `details` adds the small line under each button label;
 * `extra` is more markup for the row of buttons (the landing page's demo button).
 */
export function downloadButtons({
  t = translator('en'),
  buttonClass = 'button primary large',
  details = true,
  align = 'start',
  extra = '',
} = {}) {
  const button = (os, logo, label, detail, href) =>
    `<a class="${buttonClass} dl-button" data-os="${os}" href="${href}">${brandIcon(logo, 22)}<span class="dl-label"><strong>${label}</strong>${details ? `<small>${detail}</small>` : ''}</span></a>`
  const link = (href, text) => `<a href="${href}">${text}</a>`
  const alsoMac = t('download.alsoMac', { mac: link(DOWNLOADS.mac, 'Mac') })
  const alsoWindows = t('download.alsoWindows', { windows: link(DOWNLOADS.windows, 'Windows') })
  const intel = t('download.intelMac', { link: link(DOWNLOADS.macIntel, t('download.intelLink')) })
  return `<div class="dl dl-${align}" data-download>
  <div class="dl-buttons">
    ${button('windows', 'windows', t('download.windows'), t('download.windowsDetail'), DOWNLOADS.windows)}
    ${button('mac', 'apple', t('download.mac'), t('download.macDetail'), DOWNLOADS.mac)}${extra}
  </div>
  <p class="dl-other">
    <span data-show="windows">${alsoMac}</span>
    <span data-show="mac">${intel} ${alsoWindows}</span>
    <span data-show="mac-intel">${alsoWindows}</span>
    <span data-show="any">${intel}</span>
    <span data-show="other">${t('download.other')}</span>
  </p>
</div>`
}
