import { icon, REPO, BRANCH } from '../lib/layout.mjs'
import { orb } from '../lib/orb.mjs'

/** The open-source page. `root` points at the site root (docs, policies), `t` translates. */
export function openSource({ root, t }) {
  const wayText = t('openSource.ways')
  const ways = [
    ['docs/guides/adding-a-model-provider/', { color: 'plasma', eyes: 'visor', accessory: 'antenna', shape: 'circle' }],
    ['docs/guides/adding-a-context-connector/', { color: 'mint', eyes: 'happy', accessory: 'sprout', shape: 'squircle' }],
    ['docs/', { color: 'sun', eyes: 'wide', accessory: 'halo', shape: 'blob' }],
    [`${REPO}/issues/new/choose`, { color: 'bubblegum', eyes: 'wink', accessory: 'crown', shape: 'drop' }],
  ].map(([h, look], i) => [...wayText[i], h, look])
  const fileText = t('openSource.files')
  const files = [
    ['LICENSE', 'license/'],
    ['README.md', `${REPO}#readme`],
    ['CONTRIBUTING.md', 'contributing/'],
    ['CODE_OF_CONDUCT.md', 'code-of-conduct/'],
    ['SECURITY.md', 'security/'],
    ['PRIVACY.md', 'privacy/'],
    ['CHANGELOG.md', 'changelog/'],
    ['docs/', 'docs/'],
  ].map(([n, h], i) => [n, fileText[i], h])
  const href = (h) => (h.startsWith('http') ? h : root + h)

  return `
<div class="wrap page narrow-page">
  <div class="page-head">
    <span class="eyebrow">${t('openSource.eyebrow')}</span>
    <h1 class="display-2">${t('openSource.title')}</h1>
    <p class="lead">${t('openSource.lead')}</p>
  </div>

  <section class="grid-3">
    <div class="card wash-mint borderless">
      <h2 class="h3">${t('openSource.canTitle')}</h2>
      <ul class="checks">${t('openSource.can')
        .map((item) => `<li>${icon('check')}${item}</li>`)
        .join('')}</ul>
    </div>
    <div class="card wash-plasma borderless">
      <h2 class="h3">${t('openSource.mustTitle')}</h2>
      ${t('openSource.must')
        .map((line) => `<p>${line}</p>`)
        .join('')}
    </div>
    <div class="card wash-sky borderless">
      <h2 class="h3">${t('openSource.knowTitle')}</h2>
      <p>${t('openSource.know')}</p>
      <a class="strong-link" href="${root}license/">${t('openSource.readLicense')}</a>
    </div>
  </section>

  <section class="stack">
    <h2 class="h2">${t('openSource.waysTitle')}</h2>
    <div class="grid-4">
      ${ways
        .map(
          ([title, d, h, look]) =>
            `<a class="card link-card" href="${href(h)}">${orb({ ...look, mouth: 'smile', blush: false, glow: false, size: 52 })}<strong class="card-title">${title}</strong><span class="muted">${d}</span></a>`,
        )
        .join('')}
    </div>
  </section>

  <section class="grid-2 wide-cards">
    <div class="card">
      <h2 class="h3">${t('openSource.prTitle')}</h2>
      <ol class="numbered">${t('openSource.pr')
        .map((step) => `<li>${step.replace('{{contributing}}', `${root}contributing/`)}</li>`)
        .join('')}</ol>
    </div>
    <div id="conduct" class="card">
      <h2 class="h3">${t('openSource.kindTitle')}</h2>
      <p class="muted">${t('openSource.kind')}</p>
      <a class="strong-link" href="${root}code-of-conduct/">${t('openSource.readConduct')}</a>
    </div>
  </section>

  <section class="panel">
    <h2 class="h3">${t('openSource.repoTitle')}</h2>
    <div class="file-grid">
      ${files
        .map(([n, d, h]) => `<a class="file" href="${href(h)}"><span class="mono">${n}</span><span class="muted">${d}</span></a>`)
        .join('')}
    </div>
    <p class="muted small">${t('openSource.browse', { github: `${REPO}/tree/${BRANCH}` })}</p>
  </section>
</div>
`
}
