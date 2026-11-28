// The desktop app calls this when the Orbs server could not start.
window.showProblem = (message) => {
  document.body.classList.add('failed')
  document.querySelector('h1').textContent = 'Orbs could not start'
  document.getElementById('status').textContent =
    'Quit Orbs and open it again. If that does not help, report a bug on GitHub and include the details below.'
  const problem = document.getElementById('problem')
  problem.textContent = message
  problem.hidden = false
}
