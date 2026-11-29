import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { LANGUAGES, messages, prefixOf, translator } from '../lib/i18n.mjs'

const here = dirname(fileURLToPath(import.meta.url))

/** Every text with its path, including the items of lists: "home.faq.items.0.1". */
function flatten(value, path = '') {
  if (typeof value === 'string') return [[path, value]]
  return Object.entries(value).flatMap(([key, child]) => flatten(child, path ? `${path}.${key}` : key))
}

const placeholders = (text) => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort().join()
const tags = (text) => [...text.matchAll(/<\/?([a-z]+)[\s>]/g)].map((m) => m[1]).sort().join()

const english = new Map(flatten(messages('en')))

test('every language in the menu has a file, and every file is in the menu', () => {
  const files = readdirSync(join(here, '..', 'locales')).map((f) => f.replace(/\.json$/, ''))
  assert.deepEqual(files.sort(), LANGUAGES.map((l) => l.code).sort())
})

for (const { code } of LANGUAGES.filter((l) => l.code !== 'en')) {
  const translated = new Map(flatten(messages(code)))

  test(`${code} has exactly the English texts`, () => {
    assert.deepEqual([...english.keys()].filter((k) => !translated.has(k)), [], 'missing')
    assert.deepEqual([...translated.keys()].filter((k) => !english.has(k)), [], 'not in English')
  })

  test(`${code} keeps the placeholders and HTML of the English texts`, () => {
    const problems = [...translated]
      .filter(([key, text]) => english.has(key))
      .flatMap(([key, text]) => [
        ...(placeholders(text) !== placeholders(english.get(key)) ? [`${key}: placeholders`] : []),
        ...(tags(text) !== tags(english.get(key)) ? [`${key}: tags`] : []),
      ])
    assert.deepEqual(problems, [])
  })
}

test('fills placeholders and falls back to English', () => {
  const t = translator('nl')
  assert.match(t('download.alsoMac', { mac: '<a>Mac</a>' }), /<a>Mac<\/a>/)
  assert.throws(() => t('no.such.text'), /Missing website text/)
})

test('English lives at the root, other languages in their own folder', () => {
  assert.equal(prefixOf('en'), '')
  assert.equal(prefixOf('de'), 'de/')
})
