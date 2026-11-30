// The landing page's moving parts: the orbs in the hero follow the pointer and the scroll a little, the app preview
// plays a short scripted exchange, and the face builder redraws its orb with the same code as the build (orb.mjs).
// Without JavaScript or with reduced motion, the page shows the finished exchange and the orbs sit still.
import { OPTIONS, orb } from './orb.mjs'

const calm = matchMedia('(prefers-reduced-motion: reduce)')

// Hero: each orb drifts by its own depth (--d), so the cluster feels three-dimensional.
function hero() {
  const stage = document.querySelector('[data-hero-stage]')
  if (!stage) return
  let px = 0
  let py = 0
  let frame = 0
  const draw = () => {
    frame = 0
    const scroll = Math.min(window.scrollY, 600) / 600
    stage.style.setProperty('--px', px.toFixed(3))
    stage.style.setProperty('--py', (py - scroll * 1.6).toFixed(3))
  }
  const queue = () => {
    if (!frame && !calm.matches) frame = requestAnimationFrame(draw)
  }
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return
      px = (event.clientX / window.innerWidth - 0.5) * 2
      py = (event.clientY / window.innerHeight - 0.5) * 2
      queue()
    },
    { passive: true },
  )
  window.addEventListener('scroll', queue, { passive: true })
  calm.addEventListener('change', () => {
    stage.style.removeProperty('--px')
    stage.style.removeProperty('--py')
  })
}

// Showcase: question → Pip reads → typing → the answer streams in → draft, sources and the last activity row.
function showcase() {
  const app = document.querySelector('[data-showcase]')
  if (!app || calm.matches) return
  const steps = [...app.querySelectorAll('[data-step]')]
  const stream = app.querySelector('[data-stream]')
  const words = []
  // Wrap every word of the answer (keeping its markup) so it can appear word by word.
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = child.textContent.split(/(\s+)/)
        const fragment = document.createDocumentFragment()
        for (const part of parts) {
          if (!part) continue
          if (/^\s+$/.test(part)) fragment.append(part)
          else {
            const span = document.createElement('span')
            span.className = 'w'
            span.textContent = part
            words.push(span)
            fragment.append(span)
          }
        }
        child.replaceWith(fragment)
      } else walk(child)
    }
  }
  if (stream) walk(stream)

  // [time in ms, step]
  const script = [
    [500, 1],
    [1400, 2],
    [2200, 3],
    [2900, 4],
    [3800, 5],
    [3800 + words.length * 70 + 300, 6],
  ]
  const end = script.at(-1)[0] + 6500
  let timers = []
  let running = false

  const show = (step) => {
    app.dataset.at = String(step)
    for (const el of steps) el.classList.toggle('is-on', Number(el.dataset.step) <= step)
    if (step === 5) words.forEach((word, i) => timers.push(setTimeout(() => word.classList.add('is-on'), i * 70)))
  }
  const play = () => {
    running = true
    show(0)
    for (const word of words) word.classList.remove('is-on')
    for (const [time, step] of script) timers.push(setTimeout(() => show(step), time))
    timers.push(setTimeout(play, end))
  }
  const stop = () => {
    running = false
    timers.forEach(clearTimeout)
    timers = []
  }

  app.classList.add('is-scripted')
  show(0)
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !running && !document.hidden) play()
    else if (!entry.isIntersecting && running) stop()
  }, { threshold: 0.35 }).observe(app)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  calm.addEventListener('change', () => {
    if (!calm.matches) return
    stop()
    app.classList.remove('is-scripted')
  })
}

// Face builder: radio groups for each part; presets and "Surprise me" fill them in.
function builder() {
  const form = document.querySelector('[data-builder]')
  const stage = document.querySelector('[data-builder-orb]')
  if (!form || !stage) return
  form.hidden = false
  for (const preset of document.querySelectorAll('.bd-preset')) preset.hidden = false
  const label = stage.querySelector('.orb')?.getAttribute('aria-label') ?? ''

  const look = () => Object.fromEntries(Object.keys(OPTIONS).map((part) => [part, form.elements[part].value]))
  const describe = () =>
    [...form.querySelectorAll('input:checked')].map((input) => input.closest('label').textContent.trim()).join(', ')
  const render = () => {
    stage.innerHTML = orb({ ...look(), blush: true, glow: true, floating: true, size: 200, label: `${label}: ${describe()}` })
    stage.classList.remove('is-pop')
    void stage.offsetWidth
    stage.classList.add('is-pop')
  }
  const set = (values) => {
    for (const [part, value] of Object.entries(values)) {
      const input = form.querySelector(`input[name="${part}"][value="${value}"]`)
      if (input) input.checked = true
    }
    render()
  }

  form.addEventListener('change', render)
  form.addEventListener('submit', (event) => event.preventDefault())
  form.querySelector('[data-shuffle]')?.addEventListener('click', () => {
    const pick = (list) => list[Math.floor(Math.random() * list.length)]
    set(Object.fromEntries(Object.entries(OPTIONS).map(([part, list]) => [part, pick(list)])))
  })
  document.querySelector('[data-presets]')?.addEventListener('click', (event) => {
    const preset = event.target.closest('[data-look]')
    if (preset) set(JSON.parse(preset.dataset.look))
  })
  render()
}

hero()
showcase()
builder()
