import { icon, REPO } from '../lib/layout.mjs'
import { orb } from '../lib/orb.mjs'

const METHODS = [
  [
    'compose',
    'Docker Compose',
    `<span class="t-dim"># 1. Get the code and start Orbs with PostgreSQL</span>
<span class="t-ok">$</span> git clone https://github.com/stijntersteege/orbs.git && cd orbs
<span class="t-ok">$</span> cp .env.example .env   <span class="t-dim"># optional: change the password, set an API token</span>
<span class="t-ok">$</span> docker compose up -d
<span class="t-dim"># 2. Open it in your browser</span>
<span class="t-link">http://localhost:8080</span>`,
  ],
  [
    'container',
    'One container',
    `<span class="t-dim"># 1. Start Orbs with SQLite (data is kept in the "orbs-data" volume)</span>
<span class="t-ok">$</span> docker run -d --name orbs -p 8080:8080 -v orbs-data:/data ghcr.io/stijntersteege/orbs
<span class="t-dim"># 2. Open it in your browser</span>
<span class="t-link">http://localhost:8080</span>`,
  ],
  [
    'source',
    'From source',
    `<span class="t-dim"># Needs the .NET 10 SDK and Node.js 24 with pnpm</span>
<span class="t-ok">$</span> git clone https://github.com/stijntersteege/orbs.git && cd orbs
<span class="t-ok">$</span> make setup
<span class="t-ok">$</span> make dev-api   <span class="t-dim"># terminal 1: API on http://localhost:5080</span>
<span class="t-ok">$</span> make dev-web   <span class="t-dim"># terminal 2: web app on http://localhost:5173</span>`,
  ],
]

/** Desktop downloads: files on the latest GitHub release, named by .github/workflows/desktop.yml. */
const DOWNLOADS = [
  ['Orbs-Windows-x64-setup.exe', 'Download for Windows', 'Windows 10 and 11'],
  ['Orbs-macOS-AppleSilicon.dmg', 'Download for Mac', 'Apple silicon (M1 and newer)'],
  ['Orbs-macOS-Intel.dmg', 'Mac with Intel', 'macOS 11 or newer'],
]

export function get({ root }) {
  const steps = [
    ['1', '#C9B8FF', 'Say hi to Pip', 'A demo orb called Pip and the Echo model are ready, so you can try everything without a key.'],
    ['2', '#2EE59D', 'Connect a model', 'Under Models, add an OpenRouter or OpenAI key, or a local model from Ollama or LM Studio.'],
    ['3', '#FF7AC6', 'Make your first orb', 'Choose what it knows, give it a face and start chatting.'],
  ]
  const tabs = METHODS.map(
    ([id, label], i) =>
      `<input type="radio" name="install" id="install-${id}" class="tab-input"${i === 0 ? ' checked' : ''} /><label for="install-${id}" class="tab">${label}</label>`,
  ).join('')
  const panels = METHODS.map(
    ([id, , code]) => `<pre class="terminal tab-panel" data-for="install-${id}"><code>${code}</code></pre>`,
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
      <h1 class="display-2">Get Orbs running in two minutes</h1>
      <p class="lead">Download the app for your Windows PC or Mac and start chatting. Everything runs and stays on your own computer. Running a server? Use Docker instead.</p>
    </div>
    ${orb({ color: 'mint', shape: 'blob', eyes: 'happy', mouth: 'open', accessory: 'sprout', size: 150, floating: true })}
  </div>

  <section id="download" class="card download" aria-labelledby="download-title">
    <div class="download-text">
      <h2 id="download-title" class="h3">Download the desktop app</h2>
      <p class="muted">No Docker, no terminal: install it, open it, done. Your orbs, chats and keys stay on this computer.</p>
    </div>
    <div class="actions">
      ${DOWNLOADS.map(
        ([file, label, detail], i) =>
          `<a class="button${i < 2 ? ' primary' : ''} download-button" href="${REPO}/releases/latest/download/${file}">${icon('download')}<span><strong>${label}</strong><small>${detail}</small></span></a>`,
      ).join('')}
    </div>
    <p class="muted small">The app is free and not code-signed, so Windows or macOS warns the first time you open it. The <a href="${root}docs/guides/desktop-app/">desktop app guide</a> shows how to open it anyway. All versions are on the <a href="${REPO}/releases">releases page</a>.</p>
  </section>

  <h2 class="h3">Or run it on a server with Docker</h2>
  <section class="tabs" aria-label="Install method">
    <div class="tab-list">${tabs}</div>
    ${panels}
  </section>

  <div class="grid-3">
    ${steps
      .map(
        ([n, c, t, d]) =>
          `<div class="card"><span class="step-num" style="background:${c}">${n}</span><strong class="card-title">${t}</strong><span class="muted">${d}</span></div>`,
      )
      .join('')}
  </div>

  <div class="grid-2 wide-cards">
    <section class="card">
      <h2 class="h3">What you need</h2>
      <ul class="checks">
        <li>${icon('check')}A Windows 10 or 11 PC or a Mac with macOS 11 or newer, or a computer or server that runs Docker</li>
        <li>${icon('check')}A model: an API key from OpenRouter, OpenAI or another OpenAI-compatible provider, or Ollama or LM Studio for local models</li>
        <li>${icon('check')}HTTPS and an API token if Orbs is reachable from the internet</li>
      </ul>
      <p class="muted small">Running models locally needs more memory, depending on the model. The <a href="${root}docs/guides/self-hosting/">self-hosting guide</a> covers backups, HTTPS and updates.</p>
    </section>
    <section id="mobile" class="card wash-sky borderless">
      <h2 class="h3">Take your orbs along</h2>
      <p class="muted">Open your Orbs address on your phone and add it to your home screen. You can also build the iOS and Android apps yourself; they connect to your own server.</p>
      <a class="button inverse" href="${root}docs/guides/mobile/">Mobile guide</a>
    </section>
  </div>

  <section class="help-row">
    <div>
      <strong>Stuck?</strong>
      <span class="muted">Orbs is a hobby project, so answers can take a while, but questions are welcome.</span>
    </div>
    <div class="actions">
      <a class="button ghost" href="${root}docs/">Read the docs</a>
      <a class="button ghost" href="${REPO}/discussions">Ask in Discussions</a>
      <a class="button ghost" href="${REPO}/issues/new/choose">Report a bug</a>
    </div>
  </section>
</div>
`
}
