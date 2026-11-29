# Translations

The app and the website are available in English, Dutch, German, French and Spanish. English is the source language: every text is written in English first, and English is shown for anything a translation is missing.

## In the app

The app uses [i18next](https://www.i18next.com) with [react-i18next](https://react.i18next.com).

- Texts live in `frontend/src/i18n/locales/<code>.json`, one file per language, grouped by screen (`chat`, `models`, `people`, ...).
- `frontend/src/i18n/index.ts` lists the languages and sets everything up. English is bundled with the app; every other language is a separate file that loads the first time someone picks it.
- Keys are typed: `t('settings.title')` fails the type check when the key is not in `en.json`.
- People pick a language under **Settings and more → Language**, or in **Settings → General**. "Match my device" follows the browser or phone language. The choice is stored on the device, together with the theme.

Writing a component:

```tsx
import { Trans, useTranslation } from 'react-i18next'

function Example({ name, count }: { name: string; count: number }) {
  const { t } = useTranslation()
  return (
    <>
      <h2>{t('memory.listLabel', { name })}</h2>
      {/* Plurals: memory.items_one and memory.items_other in the language file. */}
      <p>{t('people.count', { count })}</p>
      {/* A link inside a sentence: "Pick a model under <a>Models</a>." */}
      <Trans i18nKey="chat.voice.noModel" values={{ name }} components={{ a: <Link to="/models" /> }} />
    </>
  )
}
```

- Outside React (a helper that builds an error message), import `i18n` from `@/i18n` and call `i18n.t(...)`.
- Dates and numbers go through `src/lib/format.ts`, which formats them for the current language.
- Never glue sentences together from pieces (`'Used by ' + names`): word order differs per language. Give the whole sentence a key with placeholders.
- Tag names in `<Trans>` texts must not be HTML void elements such as `link` or `img`; use `a`, `strong`, `code` or your own name.

## On the website

The landing, download and open-source pages are built once per language by `site/build.mjs`: English at the site root, the other languages under `/nl/`, `/de/`, `/fr/` and `/es/`. Each page links to its other language versions (`hreflang`) for search engines. Docs, the changelog and the policies are written in English in the repository and stay English only.

- Texts live in `site/locales/<code>.json`; `site/lib/i18n.mjs` lists the languages and provides `t()`.
- The language menu in the header remembers the choice in the same place as the app, so the live demo opens in the same language, and a later visit to an English page goes straight to the chosen language.

## Adding or changing a language

1. Copy `en.json` to `<code>.json` (in `frontend/src/i18n/locales` and `site/locales`) and translate the values. Keep the keys, the `{{placeholders}}` and the `<tags>` exactly as they are.
2. Add the language to `LANGUAGES` in `frontend/src/i18n/index.ts` and `site/lib/i18n.mjs`, with its name written in that language.
3. Run `pnpm test` in `frontend` and `site`. The tests fail when a language file misses a text, has one too many, or changed a placeholder or tag.

When you add an English text, add it to every language file in the same change. If you cannot translate it, copy the English text; a translator can improve it later.
