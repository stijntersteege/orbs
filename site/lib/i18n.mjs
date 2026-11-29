// Website translations. The hand-made pages (home, download, open source) exist in every language:
// English at the site root, the others under /<code>/ (for example /nl/get/). Docs, the changelog and the
// policies are written in English in the repository and stay English only.
//
// Texts live in site/locales/<code>.json; English is the source and the fallback for anything missing.
// Adding a language: copy locales/en.json, translate the values, and add the language to LANGUAGES.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

/** Same languages, codes and names as the app (frontend/src/i18n). */
export const LANGUAGES = [
  { code: 'en', name: 'English', locale: 'en_US' },
  { code: 'nl', name: 'Nederlands', locale: 'nl_NL' },
  { code: 'de', name: 'Deutsch', locale: 'de_DE' },
  { code: 'fr', name: 'Français', locale: 'fr_FR' },
  { code: 'es', name: 'Español', locale: 'es_ES' },
]

export const DEFAULT_LANGUAGE = 'en'

const cache = new Map()

/** The parsed language file for a code. */
export function messages(code) {
  if (!cache.has(code)) cache.set(code, JSON.parse(readFileSync(join(here, '..', 'locales', `${code}.json`), 'utf8')))
  return cache.get(code)
}

const lookup = (tree, key) => key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), tree)

/**
 * A translate function for one language: t('home.title'), t('download.alsoMac', { mac: '<a…>' }).
 * Values may be strings or arrays (lists of items); `{{name}}` placeholders are filled from `vars`.
 * Texts are trusted repository content and may contain HTML; placeholder values are inserted as given.
 */
export function translator(code) {
  const own = messages(code)
  const fallback = messages(DEFAULT_LANGUAGE)
  return (key, vars = {}) => {
    const value = lookup(own, key) ?? lookup(fallback, key)
    if (value === undefined) throw new Error(`Missing website text: ${key}`)
    if (typeof value !== 'string') return value
    return value.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => (name in vars ? String(vars[name]) : match))
  }
}

/** Path prefix of a language from the site root: "" for English, "nl/" for Dutch. */
export const prefixOf = (code) => (code === DEFAULT_LANGUAGE ? '' : `${code}/`)
