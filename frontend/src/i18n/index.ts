// Translations. English ships in the main bundle and is the fallback for anything missing; every other
// language is its own JSON file in ./locales, loaded the first time someone picks it.
// Adding a language: copy locales/en.json to locales/<code>.json, translate the values, add it to LANGUAGES.
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'

export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'nl', name: 'Nederlands' },
  { code: 'de', name: 'Deutsch' },
  { code: 'fr', name: 'Français' },
  { code: 'es', name: 'Español' },
] as const

export type LanguageCode = (typeof LANGUAGES)[number]['code']
/** What people choose in the menu. "system" follows the browser or phone language. */
export type LanguagePreference = 'system' | LanguageCode

const CODES: readonly string[] = LANGUAGES.map((l) => l.code)
const isSupported = (code: string): code is LanguageCode => CODES.includes(code)

// Vite turns each file into its own chunk; English is excluded because it is already bundled.
const loaders = import.meta.glob<{ default: typeof en }>(['./locales/*.json', '!./locales/en.json'])

/** The language to show for a preference: the choice itself, or the first supported browser language. */
export function resolveLanguage(
  preference: LanguagePreference | undefined,
  browserLanguages: readonly string[] = globalThis.navigator?.languages ?? [],
): LanguageCode {
  if (preference && preference !== 'system' && isSupported(preference)) return preference
  for (const tag of browserLanguages) {
    const base = tag.toLowerCase().split('-')[0] ?? ''
    if (isSupported(base)) return base
  }
  return 'en'
}

/** Loads a language when needed, then switches every translated text and the document language to it. */
export async function setLanguage(code: LanguageCode): Promise<void> {
  if (!i18n.hasResourceBundle(code, 'translation')) {
    const load = loaders[`./locales/${code}.json`]
    if (load) i18n.addResourceBundle(code, 'translation', (await load()).default)
  }
  await i18n.changeLanguage(code)
  document.documentElement.lang = code
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: CODES,
  interpolation: { escapeValue: false }, // React already escapes
  initAsync: false,
  returnNull: false,
})

export default i18n
