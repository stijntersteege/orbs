import { downloadButtons } from '../lib/download.mjs'
import { escapeHtml, icon, REPO } from '../lib/layout.mjs'
import { OPTIONS, orb, PALETTE } from '../lib/orb.mjs'

// Small orbs used in lists. Same options as the app's appearance fields.
const mini = (color, eyes, shape, size = 30) =>
  orb({ color, eyes, shape, accessory: 'none', blush: false, glow: false, size })

/** The crew above the headline: [look, size, x %, y %, depth (px of pointer/scroll drift), bob delay (s)]. */
const HERO_ORBS = [
  [{ color: 'sky', eyes: 'sleepy', accessory: 'headphones', blush: true }, 76, 9, 66, 34, -0.4],
  [{ color: 'sun', shape: 'blob', eyes: 'wide', mouth: 'open', accessory: 'halo', blush: false }, 100, 24, 34, 22, -0.9],
  [{ color: 'coral', eyes: 'dots', accessory: 'none', blush: false }, 52, 34, 80, 40, -1.9],
  [{ color: 'plasma', eyes: 'happy', accessory: 'antenna', blush: true }, 176, 50, 50, 10, 0],
  [{ color: 'ocean', eyes: 'happy', accessory: 'ring', blush: false }, 58, 66, 82, 38, -1.2],
  [{ color: 'mint', shape: 'squircle', eyes: 'visor', mouth: 'flat', accessory: 'sprout', blush: false }, 88, 76, 32, 26, -1.6],
  [{ color: 'bubblegum', shape: 'drop', eyes: 'wink', mouth: 'grin', accessory: 'crown', blush: false }, 78, 91, 64, 30, -2.2],
]

/** The face builder starts as Pip, the app's sample orb. */
const DEFAULT_LOOK = { color: 'plasma', shape: 'circle', eyes: 'happy', mouth: 'smile', accessory: 'antenna' }

/**
 * The landing page. `root` points at the site root (docs, demo, assets), `home` at the home of the page's
 * language (its download and open-source pages), `t` translates.
 */
export function home({ root, home, t, release = null }) {
  const app = (key) => t(`home.app.${key}`)
  const rosterText = app('roster')
  const roster = [
    ['plasma', 'happy', 'circle', 'Pip', '#2EE59D', true],
    ['mint', 'visor', 'squircle', 'Byte', '#2EE59D'],
    ['sun', 'wide', 'blob', 'Sunny', '#FFC53D'],
    ['sky', 'sleepy', 'circle', 'Echo', '#2EE59D'],
    ['bubblegum', 'wink', 'drop', 'Inky', '#2EE59D'],
  ].map(([c, eyes, shape, n, dot, active], i) => [c, eyes, shape, n, rosterText[i], dot, active])
  // [mark, tone, step of the scripted exchange at which it ticks (home.js)]
  const activity = [
    ['✓', 'ok', 2],
    ['✓', 'ok', 3],
    ['✓', 'ok', 5],
    ['·', 'dim', 6],
  ].map(([mark, tone, step], i) => [mark, ...app('acts')[i], tone, step])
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
  const presets = [
    { color: 'sun', eyes: 'wide', mouth: 'open', accessory: 'halo', shape: 'blob' },
    { color: 'mint', eyes: 'visor', mouth: 'flat', accessory: 'sprout', shape: 'squircle' },
    { color: 'coral', eyes: 'wink', mouth: 'grin', accessory: 'crown', shape: 'drop' },
    { color: 'sky', eyes: 'sleepy', mouth: 'smile', accessory: 'headphones', shape: 'circle' },
    { color: 'bubblegum', eyes: 'dots', mouth: 'open', accessory: 'none', shape: 'circle' },
    { color: 'ocean', eyes: 'happy', mouth: 'smile', accessory: 'ring', shape: 'circle' },
  ]
  const builder = (key) => t(`home.faces.builder.${key}`)
  const part = (name, render) => {
    const { label, options } = builder('parts')[name]
    const choices = OPTIONS[name]
      .map((value) => {
        const checked = value === DEFAULT_LOOK[name] ? ' checked' : ''
        return `<label class="bd-option"><input type="radio" name="${name}" value="${value}"${checked} />${render(value, options[value])}</label>`
      })
      .join('')
    return `<fieldset class="bd-part"><legend>${label}</legend><div class="bd-options${name === 'color' ? ' bd-swatches' : ''}">${choices}</div></fieldset>`
  }
  const swatch = (value, name) =>
    `<span class="bd-swatch" style="--tint:${PALETTE[value].tint}" title="${escapeHtml(name)}"><span class="sr-only">${name}</span></span>`
  const chip = (value, label) => `<span class="bd-chip">${label}</span>`
  const preview = escapeHtml(builder('preview'))
  const demoButton = `<a class="v2-btn v2-btn-quiet v2-btn-large dl-demo" href="${root}demo/">${t('home.demo')}${icon('arrow', 18)}</a>`
  const buttons = downloadButtons({
    t,
    buttonClass: 'v2-btn v2-btn-primary v2-btn-large',
    details: false,
    align: 'center',
    extra: demoButton,
  })
  const privacy = (key) => t(`home.privacy.${key}`)
  const [lead, ...features] = t('home.features.items')
  const ask = (key) => t(`home.features.ask.${key}`)

  return `
<section class="v2-hero">
  <div class="hero-stage" data-hero-stage aria-hidden="true">
    ${HERO_ORBS.map(
      ([look, size, x, y, depth, delay]) =>
        `<span class="hero-orb" style="--x:${x}%;--y:${y}%;--d:${depth};--delay:${delay}s">${orb({ glow: size > 100, floating: true, size, ...look })}</span>`,
    ).join('\n    ')}
  </div>
  ${
    release
      ? `<a class="release-pill" href="${root}changelog/#${release.anchor}"><span class="release-tag">${t('home.release.tag')}</span><span class="release-text">${t('home.release.text', { version: release.version })}</span><span class="release-link">${t('home.release.link')}${icon('arrow', 14)}</span></a>`
      : ''
  }
  <h1 class="v2-display">${t('home.title')}</h1>
  <p class="v2-lead">${t('home.lead')}</p>
  ${buttons}
  <span class="v2-fine">${t('home.fine')}</span>
</section>

<section class="v2-wrap v2-pad">
  <div class="v2-showcase">
    <div class="v2-app" role="img" aria-label="${escapeHtml(app('label'))}" data-showcase>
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
          <div class="v2-bubble" data-step="1">${app('question')}</div>
          <div class="v2-answer" data-step="4">
            ${mini('plasma', 'happy', 'circle')}
            <span class="v2-typing"><span></span><span></span><span></span></span>
            <div class="v2-answer-body" data-step="5">
              <span data-stream>${app('answer')}</span>
              <div class="v2-draft" data-step="6">${app('draft')}</div>
              <div class="v2-cites" data-step="6">${app('cites')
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
            ([i, title, d, tone, step]) =>
              `<div class="v2-act" data-step="${step}"><span class="v2-act-icon is-${tone}">${i}</span><span><span class="v2-strong-text">${title}</span><br /><span class="v2-dim">${d}</span></span></div>`,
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
        ([c, title, d, look, wash], i) => `<div class="v2-card v2-job${i === 0 ? ' v2-job-hero' : i === 7 ? ' v2-job-wide' : ''}">
      <div class="v2-wash v2-wash-${wash}">${orb({ color: c, glow: false, floating: i === 0, size: i === 0 ? 168 : 84, ...look })}</div>
      <div class="v2-job-copy"><span class="v2-job-title">${title}</span>
      <span class="v2-job-text">${d}</span></div>
    </div>`,
      )
      .join('')}
  </div>
</section>

<section id="features" class="v2-wrap v2-section">
  <div class="v2-section-head">
    <div class="v2-head-stack">
      <span class="v2-eyebrow">${t('home.features.eyebrow')}</span>
      <h2 class="v2-h2">${t('home.features.title')}</h2>
    </div>
    <p class="v2-sub">${t('home.features.sub')}</p>
  </div>
  <div class="feat-grid">
    <div class="v2-card feat-lead">
      <span class="v2-feature-title">${escapeHtml(lead[0])}</span>
      <span class="v2-feature-text">${escapeHtml(lead[1])}</span>
      <div class="ask-card" aria-hidden="true">
        <div class="ask-head">${mini('plasma', 'happy', 'circle', 28)}<span><span class="v2-strong-text">${ask('who')}</span><br /><span class="v2-dim">${ask('tool')}</span></span></div>
        <p class="ask-action">${ask('action')}</p>
        <div class="ask-buttons"><span class="ask-allow">${ask('allow')}</span><span class="ask-deny">${ask('deny')}</span></div>
      </div>
    </div>
    <ol class="feat-list">
      ${features
        .map(
          ([title, text], i) =>
            `<li><span class="feat-num" aria-hidden="true">${String(i + 2).padStart(2, '0')}</span><span class="feat-copy"><span class="v2-feature-title">${escapeHtml(title)}</span><span class="v2-feature-text">${escapeHtml(text)}</span></span></li>`,
        )
        .join('')}
    </ol>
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

<section id="faces" class="v2-wrap v2-section">
  <div class="v2-faces">
    <div class="faces-text">
      <span class="v2-eyebrow">${t('home.faces.eyebrow')}</span>
      <h2 class="v2-h2">${t('home.faces.title')}</h2>
      <p class="v2-body">${t('home.faces.body')}</p>
      <form class="builder" data-builder aria-label="${escapeHtml(builder('title'))}" hidden>
        ${part('color', swatch)}
        ${['shape', 'eyes', 'mouth', 'accessory'].map((name) => part(name, chip)).join('\n        ')}
        <div class="bd-actions">
          <button type="button" class="v2-btn v2-btn-quiet" data-shuffle>${builder('shuffle')}</button>
          <span class="bd-try">${t('home.faces.builder.try', { demo: `${root}demo/` })}</span>
        </div>
      </form>
    </div>
    <div class="faces-stage">
      <div class="bd-stage" data-builder-orb>${orb({ ...DEFAULT_LOOK, glow: true, floating: true, size: 200, label: preview })}</div>
      <div class="bd-presets" data-presets>
        ${presets
          .map(
            (look) =>
              `<button type="button" class="bd-preset" data-look='${JSON.stringify(look)}' aria-label="${escapeHtml(builder('preset'))}" hidden>${orb({ ...look, blush: false, glow: false, size: 52 })}</button>`,
          )
          .join('')}
      </div>
    </div>
  </div>
</section>

<section id="privacy" class="v2-band privacy">
  <div class="v2-wrap privacy-inner">
    <div class="privacy-text">
      <span class="v2-eyebrow">${privacy('eyebrow')}</span>
      <h2 class="v2-h2">${privacy('title')}</h2>
      <p class="v2-body">${privacy('body')}</p>
    </div>
    <div class="pv-map">
      <div class="pv-node pv-home">
        <span class="pv-kicker">${icon('lock', 16)}${privacy('homeTitle')}</span>
        <ul class="pv-list">${privacy('homeItems')
          .map((item) => `<li>${icon('check', 16)}${item}</li>`)
          .join('')}</ul>
      </div>
      <div class="pv-flow">
        <span class="pv-line" aria-hidden="true"><span class="pv-packet"></span></span>
        <span class="pv-flow-label">${privacy('flow')}</span>
      </div>
      <div class="pv-out">
        <div class="pv-node">
          <span class="pv-kicker">${privacy('aiTitle')}</span>
          <span class="pv-text">${privacy('aiText')}</span>
        </div>
        <div class="pv-node">
          <span class="pv-kicker">${privacy('localTitle')}</span>
          <span class="pv-text">${privacy('localText')}</span>
        </div>
      </div>
      <div class="pv-node pv-us">
        <span class="pv-kicker"><span class="pv-x" aria-hidden="true">×</span>${privacy('usTitle')}</span>
        <span class="pv-text">${privacy('usText')}</span>
      </div>
    </div>
    <p class="pv-note">${t('home.privacy.note', { privacy: `${root}privacy/` })}</p>
  </div>
</section>

<section class="v2-wrap v2-section v2-section-top v2-platforms">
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
      <a class="v2-btn v2-btn-invert" href="${REPO}">${t('home.open.github')}</a>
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
