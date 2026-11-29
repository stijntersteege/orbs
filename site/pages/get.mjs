import { downloadButtons, brandIcon } from '../lib/download.mjs'
import { icon, REPO } from '../lib/layout.mjs'
import { orb } from '../lib/orb.mjs'

// For people who run Orbs on a server. Kept at the bottom of the page, folded away.
const METHODS = [
  [
    'compose',
    `<span class="t-dim"># 1. Get the code and start Orbs with PostgreSQL</span>
<span class="t-ok">$</span> git clone https://github.com/stijntersteege/orbs.git && cd orbs
<span class="t-ok">$</span> cp .env.example .env   <span class="t-dim"># optional: change the password, set an API token</span>
<span class="t-ok">$</span> docker compose up -d
<span class="t-dim"># 2. Open it in your browser</span>
<span class="t-link">http://localhost:8080</span>`,
  ],
  [
    'container',
    `<span class="t-dim"># 1. Start Orbs with SQLite (data is kept in the "orbs-data" volume)</span>
<span class="t-ok">$</span> docker run -d --name orbs -p 8080:8080 -v orbs-data:/data ghcr.io/stijntersteege/orbs
<span class="t-dim"># 2. Open it in your browser</span>
<span class="t-link">http://localhost:8080</span>`,
  ],
  [
    'source',
    `<span class="t-dim"># Needs the .NET 10 SDK and Node.js 24 with pnpm</span>
<span class="t-ok">$</span> git clone https://github.com/stijntersteege/orbs.git && cd orbs
<span class="t-ok">$</span> make setup
<span class="t-ok">$</span> make dev-api   <span class="t-dim"># terminal 1: API on http://localhost:5080</span>
<span class="t-ok">$</span> make dev-web   <span class="t-dim"># terminal 2: web app on http://localhost:5173</span>`,
  ],
]

/** The download page. `root` points at the site root (docs, demo), `t` translates. */
export function get({ root, t }) {
  const stepText = t('get.steps')
  const steps = [
    ['1', '#C9B8FF'],
    ['2', '#2EE59D'],
    ['3', '#FF7AC6'],
  ].map(([n, c], i) => [n, c, ...stepText[i]])
  const tabs = METHODS.map(
    ([id], i) =>
      `<input type="radio" name="install" id="install-${id}" class="tab-input"${i === 0 ? ' checked' : ''} /><label for="install-${id}" class="tab">${t(`get.methods.${id}`)}</label>`,
  ).join('')
  const panels = METHODS.map(
    ([id, code]) => `<pre class="terminal tab-panel" data-for="install-${id}"><code>${code}</code></pre>`,
  ).join('')

  // CSS-only tabs: without :has() support, every install method simply shows.
  const tabCss = METHODS.map(
    ([id]) => `.tabs:has(#install-${id}:checked) .tab-panel[data-for="install-${id}"]{display:block}`,
  ).join('')

  return `
<style>.tabs:has(.tab-input:checked) .tab-panel{display:none}${tabCss}</style>
<div class="wrap page">
  <div class="page-hero">
    <div>
      <h1 class="display-2">${t('get.title')}</h1>
      <p class="lead">${t('get.lead')}</p>
      <div id="download">${downloadButtons({ t })}</div>
    </div>
    ${orb({ color: 'mint', shape: 'blob', eyes: 'happy', mouth: 'open', accessory: 'sprout', size: 150, floating: true })}
  </div>

  <section aria-labelledby="steps-title" class="stack">
    <h2 id="steps-title" class="h3">${t('get.stepsTitle')}</h2>
    <div class="grid-3">
      ${steps
        .map(
          ([n, c, title, d]) =>
            `<div class="card"><span class="step-num" style="background:${c}">${n}</span><strong class="card-title">${title}</strong><span class="muted">${d}</span></div>`,
        )
        .join('')}
    </div>
  </section>

  <section id="warning" class="card stack" aria-labelledby="warning-title">
    <div>
      <h2 id="warning-title" class="h3">${t('get.warningTitle')}</h2>
      <p class="muted">${t('get.warningIntro')}</p>
    </div>
    <div class="grid-2">
      <div class="os-help">
        <strong class="card-title">${brandIcon('windows')} ${t('get.onWindows')}</strong>
        <ol class="muted">${t('get.windowsSteps')
          .map((step) => `<li>${step}</li>`)
          .join('')}</ol>
      </div>
      <div class="os-help">
        <strong class="card-title">${brandIcon('apple')} ${t('get.onMac')}</strong>
        <ol class="muted">${t('get.macSteps')
          .map((step) => `<li>${step}</li>`)
          .join('')}</ol>
      </div>
    </div>
    <p class="muted small">${t('get.warningOnce', { guide: `${root}docs/guides/desktop-app/` })}</p>
  </section>

  <div class="grid-2 wide-cards">
    <section class="card">
      <h2 class="h3">${t('get.needTitle')}</h2>
      <ul class="checks">${t('get.needs')
        .map((need) => `<li>${icon('check')}${need}</li>`)
        .join('')}</ul>
    </section>
    <section class="card wash-sky borderless">
      <h2 class="h3">${t('get.lookTitle')}</h2>
      <p class="muted">${t('get.lookText')}</p>
      <a class="button inverse" href="${root}demo/">${t('get.lookButton')}</a>
    </section>
  </div>

  <details id="server" class="card server-details">
    <summary>${t('get.serverSummary')}</summary>
    <div class="stack">
      <p class="muted">${t('get.serverText', { guide: `${root}docs/guides/self-hosting/` })}</p>
      <section class="tabs" aria-label="${t('get.installMethod')}">
        <div class="tab-list">${tabs}</div>
        ${panels}
      </section>
    </div>
  </details>

  <section class="help-row">
    <div>
      <strong>${t('get.helpTitle')}</strong>
      <span class="muted">${t('get.helpText')}</span>
    </div>
    <div class="actions">
      <a class="button ghost" href="${root}docs/guides/desktop-app/">${t('get.readGuide')}</a>
      <a class="button ghost" href="${REPO}/discussions">${t('get.ask')}</a>
      <a class="button ghost" href="${REPO}/issues/new/choose">${t('get.report')}</a>
    </div>
  </section>
</div>
`
}
