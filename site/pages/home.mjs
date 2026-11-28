import { downloadButtons } from '../lib/download.mjs'
import { escapeHtml, icon, REPO } from '../lib/layout.mjs'
import { orb } from '../lib/orb.mjs'

const FAQ = [
  [
    'Is Orbs really free?',
    'Yes, Orbs itself is free, now and later. Most AI services ask a small fee for each question (often a few cents a day). You can also use free AI that runs on your own computer.',
  ],
  [
    'Do I need to be good with computers?',
    'No. Download the app, install it like any other program and start chatting. Orbs shows you how to connect an AI service the first time.',
  ],
  [
    'Which AI can I use?',
    'ChatGPT (OpenAI), Claude (Anthropic), Gemini (Google) and hundreds more with one OpenRouter account. Or free AI on your own computer with Ollama or LM Studio. Every orb can use a different one.',
  ],
  [
    'Where does my data go?',
    'Your orbs, chats and files stay on your computer. Only your question, and what an orb needs to answer it, goes to the AI service you picked. We never see any of it: no tracking, no data collection.',
  ],
  [
    'My computer warns me when I open Orbs. Is it safe?',
    'Yes. Orbs is free and made by volunteers, and being recognised by Microsoft and Apple costs money every year. So your computer asks once if you trust it. The download page shows how to continue.',
  ],
  [
    'Can my orbs do things for me?',
    'Yes. They can search the web, look at your calendar, read your email and more. Whenever something would change, they ask you first.',
  ],
  [
    'Can I use Orbs on my phone?',
    'The app is for Windows and Mac computers. If someone sets Orbs up on a home server, you can also open it on your phone.',
  ],
]

// Small orbs used in lists. Same options as the app's appearance fields.
const mini = (color, eyes, shape, size = 30) =>
  orb({ color, eyes, shape, accessory: 'none', blush: false, glow: false, size })

const features = [
  ['Helps out, asks first', 'Search the web, check your calendar, read your email or switch on the lights. Orbs ask before they change anything.'],
  ['Remembers', 'Orbs remember what matters to you. You can see and change everything they remember.'],
  ['Talk out loud', 'Talk to an orb and hear it answer, each one in its own voice.'],
  ['Works on its own', 'A weekly summary, a heads-up when a website changes, a reply to a new email: orbs can do things on a schedule and let you know.'],
  ['In your chat apps', 'Chat with your orbs in Telegram, Discord, Signal or by email.'],
  ['Team up', 'Mention another orb with @ and let them answer together.'],
  ['Routines', 'Teach a routine once, and every orb can follow it.'],
  ['Private by design', 'No account with us, no ads, no tracking. Your orbs live on your computer.'],
]

export function home({ root }) {
  const roster = [
    ['plasma', 'happy', 'circle', 'Pip', 'Work sidekick', '#2EE59D', true],
    ['mint', 'visor', 'squircle', 'Byte', 'Explains websites', '#2EE59D'],
    ['sun', 'wide', 'blob', 'Sunny', 'Recipes and groceries', '#FFC53D'],
    ['sky', 'sleepy', 'circle', 'Echo', 'Study buddy', '#2EE59D'],
    ['bubblegum', 'wink', 'drop', 'Inky', 'Writes like you', '#2EE59D'],
  ]
  const activity = [
    ['✓', 'Read the Roadmap note', 'Note · just now', 'ok'],
    ['✓', 'Read docs.acme.dev', 'Web page · just now', 'ok'],
    ['✓', 'Answered with claude-opus-5-5', 'OpenRouter · 2.1 s', 'ok'],
    ['·', 'Sources shown with the answer', 'Always on', 'dim'],
  ]
  const jobs = [
    ['plasma', 'Project sidekick', 'Knows the roadmap and your notes. Writes your status updates.', { eyes: 'happy', accessory: 'antenna', shape: 'circle', blush: true }, 1],
    ['mint', 'Website explainer', 'Reads a website for you and answers in plain words.', { eyes: 'visor', mouth: 'flat', accessory: 'sprout', shape: 'squircle', blush: false }, 2],
    ['sun', 'Kitchen buddy', 'Plans dinners from what’s in the fridge and your recipes.', { eyes: 'wide', mouth: 'open', accessory: 'halo', shape: 'blob', blush: false }, 3],
    ['sky', 'Study buddy', 'Quizzes you on your notes until it sticks.', { eyes: 'sleepy', accessory: 'headphones', shape: 'circle', blush: true }, 4],
    ['bubblegum', 'Ghostwriter', 'Drafts posts and emails in your voice, from your notes.', { eyes: 'wink', mouth: 'grin', accessory: 'crown', shape: 'drop', blush: false }, 5],
    ['coral', 'Homework helper', 'Explains your schoolbooks step by step, without just giving the answer.', { eyes: 'dots', accessory: 'headphones', shape: 'squircle', blush: false }, 5],
    ['ocean', 'Research scout', 'Reads the pages you add and shows where each answer came from.', { eyes: 'wide', accessory: 'ring', shape: 'circle', blush: false }, 1],
    ['mint', 'Meeting prep', 'Turns your meeting notes into a short brief.', { eyes: 'happy', accessory: 'none', shape: 'blob', blush: true }, 2],
  ]
  const models = [
    ['OpenRouter', '300+ models', '#7C4DFF'],
    ['Claude', 'Anthropic', '#FF6B5B'],
    ['GPT', 'OpenAI', '#2EE59D'],
    ['Grok', 'xAI', 'var(--text)'],
    ['Gemini', 'Google', '#4CC9FF'],
    ['Mistral', 'from Europe', '#FFC53D'],
    ['Llama', 'free, on your computer', '#3D5BFF'],
    ['LM Studio', 'free, on your computer', '#FF7AC6'],
    ['And more', 'new ones every month', '#A9A1CC'],
  ]
  const note = 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h4'
  const globe = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18'
  const sources = [
    ['Roadmap', 'Note · shared with Pip', '#E8E3FF', note, true],
    ['Team handbook', 'Note · shared with Pip and Inky', '#C9B8FF', note, true],
    ['docs.acme.dev', 'Web page · synced', '#B5E9FF', globe, true],
    ['Family recipes', 'Note · shared with Sunny only', '#A8F7D6', note, false],
    ['Weather forecast', 'Web page · synced', '#FFB3A8', globe, true],
  ]
  const faces = [
    ['sun', { eyes: 'wide', mouth: 'open', accessory: 'halo', shape: 'blob', blush: false }, 76],
    ['mint', { eyes: 'visor', mouth: 'flat', accessory: 'sprout', shape: 'squircle', blush: false }, 88],
    ['coral', { eyes: 'wink', mouth: 'grin', accessory: 'crown', shape: 'drop', blush: false }, 96],
    ['plasma', { eyes: 'happy', accessory: 'antenna', shape: 'circle', blush: true }, 120],
    ['sky', { eyes: 'sleepy', accessory: 'headphones', shape: 'circle', blush: true }, 96],
    ['bubblegum', { eyes: 'dots', mouth: 'open', accessory: 'none', shape: 'circle', blush: false }, 88],
    ['ocean', { eyes: 'happy', accessory: 'ring', shape: 'circle', blush: false }, 76],
  ]

  return `
<section class="v2-hero">
  <div class="v2-hero-orbs" aria-hidden="true">
    ${orb({ color: 'sun', shape: 'blob', eyes: 'wide', mouth: 'open', accessory: 'none', blush: false, glow: false, floating: true, size: 52 })}
    ${orb({ size: 76, glow: false, floating: true })}
    ${orb({ color: 'mint', shape: 'squircle', eyes: 'visor', mouth: 'flat', accessory: 'none', blush: false, glow: false, floating: true, size: 52 })}
  </div>
  <h1 class="v2-display">Your own AI helpers, right on your computer</h1>
  <p class="v2-lead">Orbs are friendly AI assistants that know your notes, documents and favourite websites. Give each one a job and a face of its own. Free, private and yours to keep.</p>
  ${downloadButtons({ buttonClass: 'v2-btn v2-btn-primary v2-btn-large', details: false, align: 'center' })}
  <span class="v2-fine">Free · Windows and Mac · Your data stays with you · <a href="${root}demo/">Try it in your browser</a></span>
</section>

<section class="v2-wrap v2-pad">
  <div class="v2-showcase">
    <div class="v2-app" role="img" aria-label="The Orbs app: a list of orbs, a chat with Pip and what Pip read to answer">
      <aside class="v2-app-side" aria-hidden="true">
        <span class="v2-label">Your orbs</span>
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
        <div class="v2-app-head"><span class="v2-strong">Pip</span><span class="v2-tag">claude-opus-5-5</span><span class="v2-dim">· Roadmap, Team handbook</span></div>
        <div class="v2-app-chat">
          <div class="v2-bubble">Anything blocking the Q1 launch? Draft a short update for the team.</div>
          <div class="v2-answer">
            ${mini('plasma', 'happy', 'circle')}
            <div class="v2-answer-body">
              <span>Two things are open. The billing migration is still in review, and 3 issues on the roadmap are marked <span class="v2-code">launch-blocker</span>.</span>
              <div class="v2-draft"><b>Draft:</b> Q1 is on track pending billing review (owner: finance) and 3 fixes. ETA next Thursday.</div>
              <div class="v2-cites"><span>Note · Roadmap</span><span>Note · Team handbook</span></div>
            </div>
          </div>
        </div>
        <div class="v2-app-input"><span>Message Pip…</span><span class="v2-send">${icon('up', 16)}</span></div>
      </div>
      <aside class="v2-app-activity" aria-hidden="true">
        <span class="v2-label">Activity</span>
        ${activity
          .map(
            ([i, t, d, tone]) =>
              `<div class="v2-act"><span class="v2-act-icon is-${tone}">${i}</span><span><span class="v2-strong-text">${t}</span><br /><span class="v2-dim">${d}</span></span></div>`,
          )
          .join('')}
      </aside>
    </div>
  </div>
</section>

<section id="jobs" class="v2-wrap v2-section">
  <div class="v2-section-head">
    <h2 class="v2-h2">Give each orb a job</h2>
    <p class="v2-sub">One orb per task works best. Each one gets its own AI, its own things to read and its own face.</p>
  </div>
  <div class="v2-jobs">
    ${jobs
      .map(
        ([c, t, d, look, wash]) => `<div class="v2-card v2-job">
      <div class="v2-wash v2-wash-${wash}">${orb({ color: c, glow: false, size: 84, ...look })}</div>
      <span class="v2-job-title">${t}</span>
      <span class="v2-job-text">${d}</span>
    </div>`,
      )
      .join('')}
  </div>
</section>

<section id="models" class="v2-band">
  <div class="v2-wrap v2-split">
    <div class="v2-split-text">
      <span class="v2-eyebrow">01 · Any AI</span>
      <h2 class="v2-h2">Pick the AI you like</h2>
      <p class="v2-body">Use ChatGPT, Claude, Gemini and hundreds more with one OpenRouter account, or with the account you already have. Prefer free and fully private? Run AI on your own computer. Every orb can use a different one, and you can switch whenever something better comes out.</p>
    </div>
    <div class="v2-models">
      ${models
        .map(([n, t, c]) => `<span class="v2-model"><span class="v2-dot" style="background:${c}"></span>${n}<span class="v2-dim">${t}</span></span>`)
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
    <span class="v2-eyebrow">02 · Your stuff</span>
    <h2 class="v2-h2">It knows your stuff. Only what you allow.</h2>
    <p class="v2-body">Add notes, websites and files like PDFs, Word documents and photos. Choose for each orb what it may read, or drop a file into a single chat. Every answer shows where it came from.</p>
  </div>
</section>

<section class="v2-wrap v2-section">
  <div class="v2-faces">
    <span class="v2-eyebrow">03 · Any face</span>
    <h2 class="v2-h2">Make it unmistakably yours</h2>
    <div class="v2-faces-row" aria-hidden="true">
      ${faces.map(([c, look, size]) => orb({ color: c, glow: false, floating: true, size, ...look })).join('')}
    </div>
    <p class="v2-body v2-faces-text">Pick a shape, eyes, a mouth, a hat and a colour. Tell your work orb from your kitchen orb at a glance.</p>
  </div>
</section>

<section id="features" class="v2-wrap v2-section">
  <div class="v2-section-head">
    <span class="v2-eyebrow">04 · Does things</span>
    <h2 class="v2-h2">More than a chat box</h2>
    <p class="v2-sub">Orbs remember, help out, keep an eye on things and show up where you already chat. Whenever something would change, they ask you first.</p>
  </div>
  <div class="v2-features">
    ${features
      .map(
        ([title, text]) =>
          `<div class="v2-card v2-feature"><span class="v2-feature-title">${escapeHtml(title)}</span><span class="v2-feature-text">${escapeHtml(text)}</span></div>`,
      )
      .join('')}
  </div>
</section>

<section class="v2-wrap v2-section v2-platforms">
  <div class="v2-card v2-platform">
    <span class="v2-platform-kicker">On your computer</span>
    <span class="v2-platform-title">Windows and Mac</span>
    <span class="v2-platform-text">Download the app, and everything runs and stays on your own computer. <a href="${root}get/">Download Orbs</a></span>
  </div>
  <div class="v2-card v2-platform">
    <span class="v2-platform-kicker">In your browser</span>
    <span class="v2-platform-title">Try it first</span>
    <span class="v2-platform-text">Not ready to install? Try the live demo right here, with nothing to download. <a href="${root}demo/">Open the demo</a></span>
  </div>
  <div class="v2-card v2-platform">
    <span class="v2-platform-kicker">For tech-savvy folks</span>
    <span class="v2-platform-title">On a home server</span>
    <span class="v2-platform-text">Run Orbs on a server and use it from any device, with your family or team. <a href="${root}get/#server">How it works</a></span>
  </div>
</section>

<section class="v2-wrap v2-section">
  <div class="v2-invert">
    <div class="v2-invert-text">
      <span class="v2-eyebrow v2-invert-kicker">Free and open</span>
      <h2 class="v2-h2">Free for everyone. No catch.</h2>
      <p class="v2-body v2-invert-body">Orbs is made by volunteers and shared openly, so anyone can see how it works. No subscription, no ads, no account with us. Use it at home or at work.</p>
    </div>
    <div class="v2-invert-actions">
      <a class="v2-btn v2-btn-invert" href="${REPO}">Star on GitHub</a>
      <a class="v2-btn v2-btn-invert-quiet" href="${root}open-source/">Help make Orbs better</a>
    </div>
  </div>
</section>

<section class="v2-wrap v2-section v2-faq">
  <h2 class="v2-h2">Questions</h2>
  <div class="v2-faq-list">
    ${FAQ.map(
      ([q, a], i) =>
        `<details${i === 0 ? ' open' : ''}><summary>${escapeHtml(q)}<span class="v2-faq-sign" aria-hidden="true"></span></summary><p>${escapeHtml(a)}</p></details>`,
    ).join('')}
  </div>
</section>

<section class="v2-final">
  ${orb({ color: 'sky', eyes: 'happy', mouth: 'open', accessory: 'headphones', glow: false, floating: true, size: 96 })}
  <h2 class="v2-final-title">Meet your first orb</h2>
  <p class="v2-final-text">Free, private and ready in a few minutes.</p>
  ${downloadButtons({ buttonClass: 'v2-btn v2-btn-primary v2-btn-large', details: false, align: 'center' })}
</section>
`
}
