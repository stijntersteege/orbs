// Light/dark switch and language choice for the website. The choice is stored like the app stores it (orbs.settings.v1 → theme),
// so the website and the live demo, which share this origin, always follow the same setting.
// With no choice stored, the site follows the system preference.
;(() => {
  const KEY = 'orbs.settings.v1'
  const root = document.documentElement
  const lightQuery = matchMedia('(prefers-color-scheme: light)')

  const effective = () => root.dataset.theme || (lightQuery.matches ? 'light' : 'dark')

  function save(patch) {
    try {
      const settings = JSON.parse(localStorage.getItem(KEY) || '{}')
      localStorage.setItem(KEY, JSON.stringify({ ...settings, ...patch }))
    } catch {
      // Storage blocked: the switch still works for this page.
    }
  }

  function render() {
    const theme = effective()
    for (const button of document.querySelectorAll('[data-theme-toggle]')) {
      // The labels come from the page, in its own language.
      const label = theme === 'dark' ? button.dataset.labelLight : button.dataset.labelDark
      button.setAttribute('aria-label', label)
      button.title = label
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0B0A12' : '#FDFDFD')
  }

  function apply(theme) {
    root.dataset.theme = theme
    save({ theme })
    render()
    // The embedded demo reads the setting when it loads.
    for (const frame of document.querySelectorAll('iframe[data-follows-theme]')) {
      try {
        frame.contentWindow.location.reload()
      } catch {
        frame.src = frame.src
      }
    }
    document.dispatchEvent(new CustomEvent('orbs:theme', { detail: theme }))
  }

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-theme-toggle]')) apply(effective() === 'dark' ? 'light' : 'dark')
    // Picking a language remembers it, like the app does, so the next visit (and the demo) opens in it.
    const language = event.target.closest('[data-lang]')?.dataset.lang
    if (language) save({ language })
  })

  // The language menu closes on Escape or a click elsewhere.
  document.addEventListener('click', (event) => {
    for (const menu of document.querySelectorAll('.lang-menu[open]')) if (!menu.contains(event.target)) menu.open = false
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') for (const menu of document.querySelectorAll('.lang-menu[open]')) menu.open = false
  })
  lightQuery.addEventListener('change', render)
  render()
})()
