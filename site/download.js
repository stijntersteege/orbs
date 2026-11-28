// Shows the download for the visitor's computer: Windows on Windows, Mac on a Mac.
// Phones, tablets and other systems keep both buttons with a short note.
// On Chromium-based browsers an Intel Mac also gets the Intel download straight away.
;(() => {
  const blocks = document.querySelectorAll('[data-download]')
  if (!blocks.length) return

  const ua = navigator.userAgent
  const platform = navigator.userAgentData?.platform || navigator.platform || ''
  const touchMac = /Mac/.test(platform) && navigator.maxTouchPoints > 1 // an iPad asking for the desktop site
  const os = /Android|iPhone|iPad|iPod/.test(ua) || touchMac
    ? 'other'
    : /Win/.test(platform) || /Windows/.test(ua)
      ? 'windows'
      : /Mac/.test(platform) || /Macintosh/.test(ua)
        ? 'mac'
        : 'other'

  for (const block of blocks) block.dataset.detected = os

  if (os === 'mac' && navigator.userAgentData?.getHighEntropyValues) {
    navigator.userAgentData
      .getHighEntropyValues(['architecture'])
      .then(({ architecture }) => {
        if (architecture !== 'x86') return
        for (const block of blocks) {
          const intel = block.querySelector('[data-show="mac"] a')
          const main = block.querySelector('.dl-button[data-os="mac"]')
          if (intel && main) main.href = intel.href
          block.dataset.detected = 'mac-intel'
        }
      })
      .catch(() => {})
  }
})()
