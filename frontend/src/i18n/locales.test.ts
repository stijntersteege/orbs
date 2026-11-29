import { LANGUAGES, resolveLanguage } from '.'
import en from './locales/en.json'

type Tree = { [key: string]: string | Tree }

const files = import.meta.glob<{ default: Tree }>('./locales/*.json', { eager: true })

/** "a.b.c" -> text, for every leaf. */
function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>()
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') out.set(path, value)
    else for (const [k, v] of flatten(value, path)) out.set(k, v)
  }
  return out
}

// Plural forms differ per language (English has one/other, others may add few/many), so compare the base key.
const base = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, '')
const placeholders = (text: string) => [...text.matchAll(/\{\{\s*([\w.]+)[^}]*\}\}/g)].map((m) => m[1]).sort()
const tags = (text: string) => [...text.matchAll(/<(\/?\w+)>/g)].map((m) => m[1]).sort()

const english = flatten(en as Tree)

describe('language files', () => {
  it('has a file for every language in the menu, and nothing else', () => {
    const codes = Object.keys(files).map((path) => path.match(/\/(\w+)\.json$/)![1])
    expect(codes.sort()).toEqual(LANGUAGES.map((l) => l.code).sort())
  })

  for (const [path, file] of Object.entries(files)) {
    if (path.endsWith('/en.json')) continue
    const translated = flatten(file.default)

    it(`${path} has every English text and no leftovers`, () => {
      const expected = new Set([...english.keys()].map(base))
      const actual = new Set([...translated.keys()].map(base))
      expect([...expected].filter((k) => !actual.has(k))).toEqual([])
      expect([...actual].filter((k) => !expected.has(k))).toEqual([])
    })

    it(`${path} keeps the placeholders and tags of the English text`, () => {
      const problems: string[] = []
      for (const [key, text] of translated) {
        const source = english.get(key) ?? english.get(`${base(key)}_other`)
        if (source === undefined) continue
        if (placeholders(source).join() !== placeholders(text).join()) problems.push(`${key}: placeholders`)
        if (tags(source).join() !== tags(text).join()) problems.push(`${key}: tags`)
      }
      expect(problems).toEqual([])
    })
  }
})

describe('resolveLanguage', () => {
  it('uses the chosen language', () => {
    expect(resolveLanguage('de', ['nl-NL'])).toBe('de')
  })

  it('follows the first supported browser language when set to match the device', () => {
    expect(resolveLanguage('system', ['pt-BR', 'nl-BE', 'en'])).toBe('nl')
  })

  it('falls back to English', () => {
    expect(resolveLanguage('system', ['ja-JP'])).toBe('en')
  })
})
