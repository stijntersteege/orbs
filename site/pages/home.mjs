import { downloadButtons } from '../lib/download.mjs'
import { escapeHtml, icon, REPO } from '../lib/layout.mjs'
import { orb } from '../lib/orb.mjs'

// Small orbs used in lists. Same options as the app's appearance fields.
const mini = (color, eyes, shape, size = 30) =>
  orb({ color, eyes, shape, accessory: 'none', blush: false, glow: false, size })

/**
 * The landing page. `root` points at the site root (docs, demo, assets), `home` at the home of the page's
 * language (its download and open-source pages), `t` translates.
 */
export function home({ root, home, t }) {
  const app = (key) => t(`home.app.${key}`)
  const rosterText = app('roster')
  const roster = [
    ['plasma', 'happy', 'circle', 'Pip', '#2EE59D', true],
    ['mint', 'visor', 'squircle', 'Byte', '#2EE59D'],
    ['sun', 'wide', 'blob', 'Sunny', '#FFC53D'],
    ['sky', 'sleepy', 'circle', 'Echo', '#2EE59D'],
    ['bubblegum', 'wink', 'drop', 'Inky', '#2EE59D'],
  ].map(([c, eyes, shape, n, dot, active], i) => [c, eyes, shape, n, rosterText[i], dot, active])
  const activity = [
    ['✓', 'ok'],
    ['✓', 'ok'],
    ['✓', 'ok'],
    ['·', 'dim'],
  ].map(([mark, tone], i) => [mark, ...app('acts')[i], tone])
  const jobText = t('home.jobs.items')
  const jobs = [
    ['plasma', { eyes: 'happy', accessory: 'antenna', shape: 'circle', blush: true }, 1],
    ['mint', { eyes: 'visor', mouth: 'flat', accessory: 'sprout', shape: 'squircle', blush: false }, 2],
    ['sun', { eyes: 'wide', mouth: 'open', accessory: 'halo', shape: 'blob', blush: false }, 3],
    ['sky', { eyes: 'sleepy', accessory: 'headphones', shape: 'circle', blush: true }, 4],
    ['bubblegum', { eyes: 'wink', mouth: 'grin', accessory: 'crown', shape: 'drop', blush: false }, 5],
    ['coral', { eyes: 'dots', accessory: 'headphones', shape: 'squircle', blush: false }, 5],
    ['ocean', { eyes: 'wide', accessory: 'ring', shape: 'circle', blush: false }, 1],
    ['mint', { eyes: 'happy', accessory: 'none', shape: 'blob', blush: true }, 2],
  ].map(([c, look, wash], i) => [c, ...jobText[i], look, wash])
  const tag = (key) => t(`home.models.tags.${key}`)
  const models = [
    ['OpenRouter', tag('openrouter'), '#7C4DFF'],
    ['Claude', 'Anthropic', '#FF6B5B'],
    ['GPT', 'OpenAI', '#2EE59D'],
    ['Grok', 'xAI', 'var(--text)'],
    ['Gemini', 'Google', '#4CC9FF'],
    ['Mistral', tag('europe'), '#FFC53D'],
    ['Llama', tag('local'), '#3D5BFF'],
    ['LM Studio', tag('local'), '#FF7AC6'],
    [tag('more'), tag('monthly'), '#A9A1CC'],
  ]
  const note = 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h4'
  const globe = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18'
  const sourceText = t('home.context.sources')
  const sources = [
    ['#E8E3FF', note, true],
    ['#C9B8FF', note, true],
    ['#B5E9FF', globe, true],
    ['#A8F7D6', note, false],
    ['#FFB3A8', globe, true],
  ].map(([c, path, on], i) => [...sourceText[i], c, path, on])
  const faces = [
    ['sun', { eyes: 'wide', mouth: 'open', accessory: 'halo', shape: 'blob', blush: false }, 76],
    ['mint', { eyes: 'visor', mouth: 'flat', accessory: 'sprout', shape: 'squircle', blush: false }, 88],
    ['coral', { eyes: 'wink', mouth: 'grin', accessory: 'crown', shape: 'drop', blush: false }, 96],
    ['plasma', { eyes: 'happy', accessory: 'antenna', shape: 'circle', blush: true }, 120],
    ['sky', { eyes: 'sleepy', accessory: 'headphones', shape: 'circle', blush: true }, 96],
    ['bubblegum', { eyes: 'dots', mouth: 'open', accessory: 'none', shape: 'circle', blush: false }, 88],
    ['ocean', { eyes: 'happy', accessory: 'ring', shape: 'circle', blush: false }, 76],
  ]
  const buttons = downloadButtons({ t, buttonClass: 'v2-btn v2-btn-primary v2-btn-large', details: false, align: 'center' })

  return `
<section class="v2-hero">
  <div class="v2-hero-orbs" aria-hidden="true">
    ${orb({ color: 'sun', shape: 'blob', eyes: 'wide', mouth: 'open', accessory: 'none', blush: false, glow: false, floating: true, size: 52 })}
    ${orb({ size: 76, glow: false, floating: true })}
    ${orb({ color: 'mint', shape: 'squircle', eyes: 'visor', mouth: 'flat', accessory: 'none', blush: false, glow: false, floating: true, size: 52 })}
  </div>
  <h1 class="v2-display">${t('home.title')}</h1>
  <p class="v2-lead">${t('home.lead')}</p>
  ${buttons}
  <span class="v2-fine">${t('home.fine', { demo: `${root}demo/` })}</span>
</section>

<section class="v2-wrap v2-pad">
  <div class="v2-showcase">
    <div class="v2-app" role="img" aria-label="${escapeHtml(app('label'))}">
      <aside class="v2-app-side" aria-hidden="true">
        <span class="v2-label">${app('yourOrbs')}</span>
        ${roster
          .map(
            ([c, eyes, shape, n, s, dot, active]) => `<div class="v2-roster${active ? ' is-active' : ''}">
          ${mini(c, eyes, shape)}
          <span class="v2-roster-text"><span>${n}</span><span>${s}</span></span>
          <span class="v2-dot" style="background:${dot}"></span>
        </div>`,
          )
          .join('')}
      </aside>
      <div class="v2-app-main" aria-hidden="true">
        <div class="v2-app-head"><span class="v2-strong">Pip</span><span class="v2-tag">claude-opus-5-5</span><span class="v2-dim">${app('head')}</span></div>
        <div class="v2-app-chat">
          <div class="v2-bubble">${app('question')}</div>
          <div class="v2-answer">
            ${mini('plasma', 'happy', 'circle')}
            <div class="v2-answer-body">
              <span>${app('answer')}</span>
              <div class="v2-draft">${app('draft')}</div>
              <div class="v2-cites">${app('cites')
                .map((c) => `<span>${c}</span>`)
                .join('')}</div>
            </div>
          </div>
        </div>
        <div class="v2-app-input"><span>${app('input')}</span><span class="v2-send">${icon('up', 16)}</span></div>
      </div>
      <aside class="v2-app-activity" aria-hidden="true">
        <span class="v2-label">${app('activity')}</span>
        ${activity
          .map(
            ([i, title, d, tone]) =>
              `<div class="v2-act"><span class="v2-act-icon is-${tone}">${i}</span><span><span class="v2-strong-text">${title}</span><br /><span class="v2-dim">${d}</span></span></div>`,
          )
          .join('')}
      </aside>
    </div>
  </div>
</section>

<section id="jobs" class="v2-wrap v2-section">
  <div class="v2-section-head">
    <h2 class="v2-h2">${t('home.jobs.title')}</h2>
    <p class="v2-sub">${t('home.jobs.sub')}</p>
  </div>
  <div class="v2-jobs">
    ${jobs
      .map(
        ([c, title, d, look, wash]) => `<div class="v2-card v2-job">
      <div class="v2-wash v2-wash-${wash}">${orb({ color: c, glow: false, size: 84, ...look })}</div>
      <span class="v2-job-title">${title}</span>
      <span class="v2-job-text">${d}</span>
    </div>`,
      )
      .join('')}
  </div>
</section>

<section id="models" class="v2-band">
  <div class="v2-wrap v2-split">
    <div class="v2-split-text">
      <span class="v2-eyebrow">${t('home.models.eyebrow')}</span>
      <h2 class="v2-h2">${t('home.models.title')}</h2>
      <p class="v2-body">${t('home.models.body')}</p>
    </div>
    <div class="v2-models">
      ${models
        .map(([n, d, c]) => `<span class="v2-model"><span class="v2-dot" style="background:${c}"></span>${n}<span class="v2-dim">${d}</span></span>`)
        .join('')}
    </div>
  </div>
</section>

<section id="context" class="v2-wrap v2-split v2-split-reverse v2-section-y">
  <div class="v2-sources">
    ${sources
      .map(
        ([n, d, c, path, on]) => `<div class="v2-source">
      <span class="v2-source-icon" style="background:${c}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#14121F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg></span>
      <span class="v2-source-text"><span>${n}</span><span>${d}</span></span>
      <span class="v2-switch${on ? ' is-on' : ''}" aria-hidden="true"><span></span></span>
    </div>`,
      )
      .join('')}
  </div>
  <div class="v2-split-text">
    <span class="v2-eyebrow">${t('home.context.eyebrow')}</span>
    <h2 class="v2-h2">${t('home.context.title')}</h2>
    <p class="v2-body">${t('home.context.body')}</p>
  </div>
</section>

<section class="v2-wrap v2-section">
  <div class="v2-faces">
    <span class="v2-eyebrow">${t('home.faces.eyebrow')}</span>
    <h2 class="v2-h2">${t('home.faces.title')}</h2>
    <div class="v2-faces-row" aria-hidden="true">
      ${faces.map(([c, look, size]) => orb({ color: c, glow: false, floating: true, size, ...look })).join('')}
    </div>
    <p class="v2-body v2-faces-text">${t('home.faces.body')}</p>
  </div>
</section>

<section id="features" class="v2-wrap v2-section">
  <div class="v2-section-head">
    <span class="v2-eyebrow">${t('home.features.eyebrow')}</span>
    <h2 class="v2-h2">${t('home.features.title')}</h2>
    <p class="v2-sub">${t('home.features.sub')}</p>
  </div>
  <div class="v2-features">
    ${t('home.features.items')
      .map(
        ([title, text]) =>
          `<div class="v2-card v2-feature"><span class="v2-feature-title">${escapeHtml(title)}</span><span class="v2-feature-text">${escapeHtml(text)}</span></div>`,
      )
      .join('')}
  </div>
</section>

<section class="v2-wrap v2-section v2-platforms">
  <div class="v2-card v2-platform">
    <span class="v2-platform-kicker">${t('home.platforms.computerKicker')}</span>
    <span class="v2-platform-title">${t('home.platforms.computerTitle')}</span>
    <span class="v2-platform-text">${t('home.platforms.computerText', { get: `${home}get/` })}</span>
  </div>
  <div class="v2-card v2-platform">
    <span class="v2-platform-kicker">${t('home.platforms.browserKicker')}</span>
    <span class="v2-platform-title">${t('home.platforms.browserTitle')}</span>
    <span class="v2-platform-text">${t('home.platforms.browserText', { demo: `${root}demo/` })}</span>
  </div>
  <div class="v2-card v2-platform">
    <span class="v2-platform-kicker">${t('home.platforms.serverKicker')}</span>
    <span class="v2-platform-title">${t('home.platforms.serverTitle')}</span>
    <span class="v2-platform-text">${t('home.platforms.serverText', { server: `${home}get/#server` })}</span>
  </div>
</section>

<section class="v2-wrap v2-section">
  <div class="v2-invert">
    <div class="v2-invert-text">
      <span class="v2-eyebrow v2-invert-kicker">${t('home.open.eyebrow')}</span>
      <h2 class="v2-h2">${t('home.open.title')}</h2>
      <p class="v2-body v2-invert-body">${t('home.open.body')}</p>
    </div>
    <div class="v2-invert-actions">
      <a class="v2-btn v2-btn-invert" href="${REPO}">${t('home.open.star')}</a>
      <a class="v2-btn v2-btn-invert-quiet" href="${home}open-source/">${t('home.open.help')}</a>
    </div>
  </div>
</section>

<section class="v2-wrap v2-section v2-faq">
  <h2 class="v2-h2">${t('home.faq.title')}</h2>
  <div class="v2-faq-list">
    ${t('home.faq.items')
      .map(
        ([q, a], i) =>
          `<details${i === 0 ? ' open' : ''}><summary>${escapeHtml(q)}<span class="v2-faq-sign" aria-hidden="true"></span></summary><p>${escapeHtml(a)}</p></details>`,
      )
      .join('')}
  </div>
</section>

<section class="v2-final">
  ${orb({ color: 'sky', eyes: 'happy', mouth: 'open', accessory: 'headphones', glow: false, floating: true, size: 96 })}
  <h2 class="v2-final-title">${t('home.final.title')}</h2>
  <p class="v2-final-text">${t('home.final.text')}</p>
  ${buttons}
</section>
`
}
