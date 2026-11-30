// Shared page chrome for the website: header, footer, policy sidebar and the HTML document.
import { LANGUAGES, prefixOf, translator } from './i18n.mjs'
import { orb } from './orb.mjs'

export const REPO = 'https://github.com/stijntersteege/orbs'
export const BRANCH = 'main'
export const EMAIL = 'mail@stijntersteege.com'
/** Public address of the website; CI passes the one GitHub Pages reports (SITE_URL). Ends with "/". */
export const SITE_URL = (process.env.SITE_URL || 'https://stijntersteege.github.io/orbs/').replace(/\/?$/, '/')

export function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const ICONS = {
  star: '<path d="M12 3l2.8 5.6 6.2.9-4.5 4.4 1 6.1L12 17.1 6.5 20l1-6.1L3 9.5l6.2-.9z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  server: '<path d="M3 5h18v11H3z M8 20h8 M12 16v4"/>',
  lock: '<path d="M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/>',
  shield: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
}

/** An inline stroke icon. Decorative unless a label is given. */
export function icon(name, size = 18) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`
}

/** Header links: [text key, link, link on the home page itself, 'root' for pages that are English only]. */
const NAV = [
  ['chrome.nav.ideas', '#jobs', '#jobs'],
  ['chrome.nav.features', '#features', '#features'],
  ['chrome.nav.models', '#models', '#models'],
  ['chrome.nav.help', 'docs/guides/desktop-app/', null, 'root'],
  ['chrome.nav.openSource', 'open-source/'],
]

/** Links to this page in every language. Pages that are English only link to each language's home instead. */
function languageMenu({ root, lang, page, t }) {
  const items = LANGUAGES.map(({ code, name }) => {
    const href = `${root}${prefixOf(code)}${page ?? ''}`
    const current = code === lang ? ' aria-current="true"' : ''
    return `<a href="${href}" hreflang="${code}" lang="${code}" data-lang="${code}"${current}>${escapeHtml(name)}</a>`
  }).join('')
  const note = page === undefined ? `<span class="lang-note">${escapeHtml(t('chrome.englishOnly'))}</span>` : ''
  const label = escapeHtml(t('chrome.language'))
  return `<details class="lang-menu">
        <summary aria-label="${label}" title="${label}">${icon('globe', 17)}<span class="lang-code">${lang.toUpperCase()}</span></summary>
        <div class="lang-list">${note}${items}</div>
      </details>`
}

function header(ctx) {
  const { root, home, current, t } = ctx
  const links = NAV.map(([key, href, homeHref, base]) => {
    const target = current === 'home' && homeHref ? homeHref : `${base === 'root' ? root : home}${href}`
    const active = current && current !== 'home' && href.startsWith(current) ? ' aria-current="page"' : ''
    return `<a href="${target}"${active}>${t(key)}</a>`
  }).join('')
  // On small screens the header download makes way for the menu, which then carries the download and the demo.
  const extras = `<a class="nav-extra" href="${home}get/">${t('chrome.download')}</a><a class="nav-extra" href="${root}demo/">${t('chrome.footer.liveDemo')}</a>`
  return `<header class="site-header" data-header>
  <div class="header-inner">
    <a class="brand" href="${home}">${orb({ eyes: 'dots', accessory: 'none', blush: false, glow: false, size: 30 })}<span>orbs</span></a>
    <nav id="main-nav" class="main-nav" aria-label="${escapeHtml(t('chrome.nav.label'))}">${links}${extras}</nav>
    <div class="header-actions">
      ${languageMenu(ctx)}
      <button type="button" class="theme-toggle" data-theme-toggle aria-label="${escapeHtml(t('chrome.themeToggle'))}" data-label-light="${escapeHtml(t('chrome.toLight'))}" data-label-dark="${escapeHtml(t('chrome.toDark'))}">${icon('sun', 18).replace('class="icon"', 'class="icon icon-sun"')}${icon('moon', 18).replace('class="icon"', 'class="icon icon-moon"')}</button>
      <a class="v2-btn v2-btn-small v2-btn-quiet ghost" href="${REPO}">${icon('star', 15)}${t('chrome.star')}</a>
      <a class="v2-btn v2-btn-small v2-btn-solid header-download" href="${home}get/">${icon('download', 15)}${t('chrome.download')}</a>
      <button type="button" class="nav-toggle" data-nav-toggle aria-expanded="false" aria-controls="main-nav" aria-label="${escapeHtml(t('chrome.menu'))}">${icon('menu', 20)}</button>
    </div>
  </div>
</header>`
}

function footer({ root, home, t }) {
  const col = (title, links) =>
    `<nav class="footer-col" aria-label="${escapeHtml(title)}"><span class="footer-title">${title}</span>${links
      .map(([label, href]) => `<a href="${href}">${label}</a>`)
      .join('')}</nav>`
  return `<footer class="site-footer">
  <div class="footer-inner">
    <div class="footer-cols">
      <div class="footer-about">
        <span class="footer-brand">orbs</span>
        <p>${t('chrome.footer.tagline')}</p>
      </div>
      ${col(t('chrome.footer.orbs'), [
        [t('chrome.download'), `${home}get/`],
        [t('chrome.footer.liveDemo'), `${root}demo/`],
        [t('chrome.nav.help'), `${root}docs/guides/desktop-app/`],
        [t('chrome.footer.whatsNew'), `${root}changelog/`],
      ])}
      ${col(t('chrome.footer.openSource'), [
        ['GitHub', REPO],
        [t('chrome.footer.contribute'), `${home}open-source/`],
        [t('chrome.footer.docs'), `${root}docs/`],
        [t('chrome.footer.license'), `${root}license/`],
        [t('chrome.footer.security'), `${root}security/`],
      ])}
      ${col(t('chrome.footer.legal'), [
        [t('chrome.footer.privacy'), `${root}privacy/`],
        [t('chrome.footer.conduct'), `${root}code-of-conduct/`],
        [t('chrome.footer.contributing'), `${root}contributing/`],
      ])}
    </div>
    <div class="footer-bottom">
      <span>© 2026 Orbs contributors · <a href="${root}license/">${t('chrome.footer.mit')}</a></span>
      <span>${t('chrome.footer.madeWith')} <a href="https://stijntersteege.nl/">Stijn ter Steege</a></span>
    </div>
  </div>
</footer>`
}

export const POLICIES = [
  ['privacy', 'Privacy', 'privacy/'],
  ['security', 'Security', 'security/'],
  ['code-of-conduct', 'Code of conduct', 'code-of-conduct/'],
  ['contributing', 'Contributing', 'contributing/'],
  ['license', 'License (MIT)', 'license/'],
]

/** Sidebar for the policy pages, with a contact box. */
export function policyNav(root, active) {
  const links = POLICIES.map(
    ([id, label, href]) =>
      `<a href="${root}${href}"${id === active ? ' aria-current="page"' : ''}>${label}</a>`,
  ).join('')
  return `<nav class="side-nav policy-nav" aria-label="Policies">
  <span class="side-title">Policies</span>${links}
  <div class="side-box"><strong>Questions?</strong><a href="mailto:${EMAIL}">${EMAIL}</a></div>
</nav>`
}

/**
 * A whole HTML document. `current` marks the active main-nav item ('home', 'docs/', ...).
 * `lang` is the page's language. `page` is its path inside a language ('', 'get/', ...) when the page exists in
 * every language; it is left out for pages that are English only (docs, changelog, policies), which pass their
 * site path as `path` instead. `siteUrl` is the public address of the site, for the canonical link, the links
 * between the language versions and the social preview image. `scripts` are extra module scripts for the page.
 */
export function layout({ title, description, body, root, current, mermaid = false, lang = 'en', page, path, siteUrl = SITE_URL, scripts = [] }) {
  const t = translator(lang)
  const ctx = { root, home: `${root}${prefixOf(lang)}`, current, t, lang, page }
  const base = siteUrl || root
  const alternates =
    page === undefined
      ? ''
      : [...LANGUAGES.map(({ code }) => [code, `${base}${prefixOf(code)}${page}`]), ['x-default', `${base}${page}`]]
          .map(([code, href]) => `\n    <link rel="alternate" hreflang="${code}" href="${href}" />`)
          .join('')
  const own = page === undefined ? path : `${prefixOf(lang)}${page}`
  const canonical = own === undefined ? '' : `${siteUrl}${own}`
  const canonicalTags = canonical
    ? `\n    <link rel="canonical" href="${canonical}" />\n    <meta property="og:url" content="${canonical}" />`
    : ''
  const image = `${siteUrl}og.png`
  const imageAlt = escapeHtml(t('meta.imageAlt'))
  const ogLocale = LANGUAGES.find((l) => l.code === lang)?.locale ?? 'en_US'
  // Diagrams render in the current theme and re-render when the switch changes it.
  const mermaidScript = mermaid
    ? `<script src="${root}assets/mermaid.min.js"></script>
    <script>
      ;(() => {
        const nodes = [...document.querySelectorAll('pre.mermaid')]
        for (const node of nodes) node.dataset.source = node.textContent
        const isLight = () =>
          (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')) === 'light'
        const draw = () => {
          mermaid.initialize({ startOnLoad: false, theme: isLight() ? 'neutral' : 'dark' })
          for (const node of nodes) {
            node.removeAttribute('data-processed')
            node.textContent = node.dataset.source
          }
          mermaid.run({ nodes })
        }
        draw()
        document.addEventListener('orbs:theme', draw)
      })()
    </script>`
    : ''
  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="theme-color" content="#0B0A12" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Orbs" />
    <meta property="og:locale" content="${ogLocale}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${imageAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${image}" />
    <meta name="twitter:image:alt" content="${imageAlt}" />${canonicalTags}${alternates}
    <script>
      document.documentElement.classList.add('js')
      // Apply a stored light/dark choice before the page paints (shared with the live demo).
      try {
        const settings = JSON.parse(localStorage.getItem('orbs.settings.v1') || '{}')
        if (settings.theme === 'light' || settings.theme === 'dark') document.documentElement.dataset.theme = settings.theme
        // A language picked on this site or in the live demo: go to that version of this page, if there is one.
        const lang = settings.language
        if (lang && lang !== 'system' && lang !== document.documentElement.lang) {
          const other = document.querySelector('link[rel="alternate"][hreflang="' + lang + '"]')
          if (other) location.replace(other.href)
        }
      } catch {}
    </script>
    <link rel="icon" type="image/svg+xml" href="${root}favicon.svg" />
    <link rel="preload" href="${root}fonts/geist.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="${root}style.css" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body>
    <a class="skip" href="#main">${t('chrome.skip')}</a>
    ${header(ctx)}
    <main id="main">
${body}
    </main>
    ${footer(ctx)}
    <script src="${root}theme.js" defer></script>
    <script src="${root}download.js" defer></script>${scripts.map((src) => `\n    <script type="module" src="${root}${src}"></script>`).join('')}
    ${mermaidScript}
  </body>
</html>
`
}
