import { downloadButtons, brandIcon } from '../lib/download.mjs'
import { icon, REPO } from '../lib/layout.mjs'
import { orb } from '../lib/orb.mjs'

// For people who run Orbs on a server. Kept at the bottom of the page, folded away.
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

export function get({ root }) {
  const steps = [
    ['1', '#C9B8FF', 'Install it', 'Open the file you downloaded and follow the steps, like any other app.'],
    ['2', '#2EE59D', 'Say hi to Pip', 'A sample orb called Pip is waiting for you, so you can look around straight away.'],
    ['3', '#FF7AC6', 'Pick an AI', 'Go to Models and add the AI you want to use, such as ChatGPT, Claude or Gemini. Or use free AI on your own computer.'],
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
      <h1 class="display-2">Download Orbs</h1>
      <p class="lead">Free for Windows and Mac. Install it like any other app and chat with your first orb in a few minutes. Everything stays on your own computer.</p>
      <div id="download">${downloadButtons()}</div>
    </div>
    ${orb({ color: 'mint', shape: 'blob', eyes: 'happy', mouth: 'open', accessory: 'sprout', size: 150, floating: true })}
  </div>

  <section aria-labelledby="steps-title" class="stack">
    <h2 id="steps-title" class="h3">Up and running in three steps</h2>
    <div class="grid-3">
      ${steps
        .map(
          ([n, c, t, d]) =>
            `<div class="card"><span class="step-num" style="background:${c}">${n}</span><strong class="card-title">${t}</strong><span class="muted">${d}</span></div>`,
        )
        .join('')}
    </div>
  </section>

  <section id="warning" class="card stack" aria-labelledby="warning-title">
    <div>
      <h2 id="warning-title" class="h3">Seeing a warning when you open it?</h2>
      <p class="muted">That is normal. Orbs is free and made by volunteers, and being recognised by Microsoft and Apple costs money every year. So the first time, your computer asks if you trust it. Here is how to continue:</p>
    </div>
    <div class="grid-2">
      <div class="os-help">
        <strong class="card-title">${brandIcon('windows')} On Windows</strong>
        <ol class="muted">
          <li>When you see <em>Windows protected your PC</em>, click <strong>More info</strong>.</li>
          <li>Click <strong>Run anyway</strong>.</li>
        </ol>
      </div>
      <div class="os-help">
        <strong class="card-title">${brandIcon('apple')} On a Mac</strong>
        <ol class="muted">
          <li>Drag Orbs into your Applications folder and open it. When the Mac says it can't check the app, click <strong>Done</strong>.</li>
          <li>Open <strong>System Settings</strong>, go to <strong>Privacy &amp; Security</strong>, scroll down and click <strong>Open Anyway</strong>.</li>
        </ol>
      </div>
    </div>
    <p class="muted small">You only need to do this once. Want to know more? Read the <a href="${root}docs/guides/desktop-app/">step-by-step guide</a>.</p>
  </section>

  <div class="grid-2 wide-cards">
    <section class="card">
      <h2 class="h3">What you need</h2>
      <ul class="checks">
        <li>${icon('check')}A Windows 10 or 11 computer, or a Mac with macOS 11 (Big Sur) or newer</li>
        <li>${icon('check')}An account with an AI service, such as OpenRouter, OpenAI (ChatGPT), Anthropic (Claude) or Google (Gemini). Many charge a few cents per day of use.</li>
        <li>${icon('check')}Or free AI that runs on your own computer, with Ollama or LM Studio. This works best on a newer, fast computer.</li>
      </ul>
    </section>
    <section class="card wash-sky borderless">
      <h2 class="h3">Just want a look?</h2>
      <p class="muted">Try Orbs right here in your browser first. Nothing to install, and nothing you type is saved.</p>
      <a class="button inverse" href="${root}demo/">Try the live demo</a>
    </section>
  </div>

  <details id="server" class="card server-details">
    <summary><strong>Running Orbs on a server?</strong> <span class="muted">For tech-savvy users: use it from any device, with your family or team.</span></summary>
    <div class="stack">
      <p class="muted">Orbs also runs on a home server or cloud machine with Docker. Everyone then opens it in their browser and gets their own account, and you can add it to your phone's home screen. The <a href="${root}docs/guides/self-hosting/">self-hosting guide</a> covers backups, HTTPS and updates.</p>
      <section class="tabs" aria-label="Install method">
        <div class="tab-list">${tabs}</div>
        ${panels}
      </section>
    </div>
  </details>

  <section class="help-row">
    <div>
      <strong>Need help?</strong>
      <span class="muted">Orbs is made by volunteers, so answers can take a little while, but every question is welcome.</span>
    </div>
    <div class="actions">
      <a class="button ghost" href="${root}docs/guides/desktop-app/">Read the guide</a>
      <a class="button ghost" href="${REPO}/discussions">Ask a question</a>
      <a class="button ghost" href="${REPO}/issues/new/choose">Report a problem</a>
    </div>
  </section>
</div>
`
}
