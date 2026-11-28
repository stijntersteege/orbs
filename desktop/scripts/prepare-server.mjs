// Builds the Orbs server that the desktop app bundles, into desktop/server:
// a self-contained .NET build (no .NET install needed) with the web client in wwwroot.
//
//   node scripts/prepare-server.mjs [--rid win-x64|osx-arm64|osx-x64|linux-x64] [--skip-web]
//
// Without --rid it builds for this computer. --skip-web reuses an existing frontend/dist.

import { execSync } from 'node:child_process'
import { cpSync, existsSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repo = join(here, '..', '..')
const out = join(here, '..', 'server')
const args = process.argv.slice(2)
const rid = args.includes('--rid') ? args[args.indexOf('--rid') + 1] : hostRid()

function hostRid() {
  const os = { win32: 'win', darwin: 'osx', linux: 'linux' }[process.platform]
  const arch = { x64: 'x64', arm64: 'arm64' }[process.arch]
  if (!os || !arch) throw new Error(`No .NET runtime identifier for ${process.platform}/${process.arch}; pass --rid.`)
  return `${os}-${arch}`
}

function run(command, commandArgs, cwd) {
  // One command line, so pnpm.cmd works on Windows too. Every argument here is written in this file.
  const line = [command, ...commandArgs].map((a) => (/[\s"]/.test(a) ? `"${a}"` : a)).join(' ')
  console.log(`> ${line}`)
  execSync(line, { cwd, stdio: 'inherit' })
}

const web = join(repo, 'frontend', 'dist')
if (!args.includes('--skip-web')) run('pnpm', ['build'], join(repo, 'frontend'))
if (!existsSync(join(web, 'index.html'))) throw new Error('frontend/dist is missing; build the web client first.')

rmSync(out, { recursive: true, force: true })
run(
  'dotnet',
  [
    'publish',
    join('src', 'Orbs.Api', 'Orbs.Api.csproj'),
    '-c',
    'Release',
    '-r',
    rid,
    '--self-contained',
    '-o',
    out,
    '-p:DebugType=none',
    '-p:GenerateDocumentationFile=false',
  ],
  join(repo, 'backend'),
)

cpSync(web, join(out, 'wwwroot'), { recursive: true })
rmSync(join(out, 'appsettings.Development.json'), { force: true })
console.log(`Orbs server for ${rid} is ready in ${out}`)
