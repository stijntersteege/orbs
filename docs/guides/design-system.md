# Design system

Orbs is **playful, never childish**: the joy lives in the orbs and the color, while the interface around them stays calm, legible and fast.

## Tokens

All colors, radii, spacing and motion live in `frontend/src/styles/tokens.css` as CSS custom properties. Components never hard-code interface colors.

### Orb palette (same in both themes)

| Name | Tint | Highlight | Use |
| --- | --- | --- | --- |
| Plasma | `#7C4DFF` | `#C9B8FF` | Brand, primary actions |
| Ocean | `#3D5BFF` | `#A9B7FF` | Links, focus rings |
| Sky | `#4CC9FF` | `#B5E9FF` | Info |
| Mint | `#2EE59D` | `#A8F7D6` | Success, connected |
| Sun | `#FFC53D` | `#FFE7A3` | Highlights, warnings |
| Coral | `#FF6B5B` | `#FFB3A8` | Errors, stop |
| Bubblegum | `#FF7AC6` | `#FFC4E6` | Delight, new things |

Text on an orb color is white (Plasma, Ocean) or Void `#1A1033` (all others) for contrast.

### Theme tokens

`--bg`, `--side`, `--surface`, `--card`, `--raised`, `--sel`, `--chip`, `--line`, `--line2`, `--muted`, `--faint`, `--text`, `--accent-text`, status colors (`--ok`, `--warn`, `--err`, `--info` and their `-bg` variants) and orb washes. Both themes are clean neutrals with a hint of violet, so the orb colors are the only real accents: the light theme is near-white (`#FDFDFD`), the dark theme near-black ink (`#0B0A12`). The theme is set with `data-theme` on `<html>`.

`--muted` and `--faint` are both text colors and pass 4.5:1 on `--bg`, `--card` and `--surface` in both themes; `--faint` is the quieter of the two (placeholders, hints), never a decoration-only grey.

A few fixed values read the same in both themes: `--on-accent` (text and icons on Plasma), `--scrim` and `--scrim-soft` (behind dialogs and the phone drawer) and `--lift` (the one-pixel shadow under a selected segment).

## Type

| Family | Use |
| --- | --- |
| **Geist** | Headings (600, tight tracking), interface and reading |
| **Geist Mono** | Model ids, context locations, code, section numbers |

Fonts are bundled with the app (Fontsource), so nothing loads from third-party servers.

## Shape and motion

- Soft but quiet: buttons and inputs 12 px (`--radius-button`, `--radius-input`), list rows, nav items and small icon buttons 10 px (`--radius-item`), menu options and inline code 8 px (`--radius-sm`), cards 20 px, large panels 24 px, small chips and tags pills. Orbs are the only true circles. Nested shapes use the outer radius minus the padding, written as `calc()` on a token, never a bare number.
- One-pixel borders in `--line`; shadows only on large showcase panels. Quotes in replies sit on a `--surface` panel, not behind a colored side stripe.
- Spacing on a 4 px grid.
- Motion: `bob` 2.8 s float for idle orbs, `think` 1.2 s glow pulse while a model streams, `pop` 240 ms for creation, `settle` 160 ms for everything else.
- Reduced motion (device setting or the in-app switch) turns movement off; the glow stays.
- The orb glow is a radial gradient, not `filter: blur()`, and the think pulse animates only its opacity, so a sidebar full of orbs stays cheap to paint.

## The orb mascot

`frontend/src/components/orb/Orb.tsx` draws an orb from its appearance: color, shape (circle, blob, squircle, drop), eyes (dots, happy, wide, sleepy, wink, visor), mouth (smile, open, flat, grin, none), accessory (none, antenna, halo, sprout, ring, headphones, crown), plus blush, glow and float. Pass `label` when the orb is meaningful on its own; otherwise it is decorative.

In a chat the face carries what the orb is doing: wide eyes and a ring while it listens, a pulsing glow while it thinks, reads a source or uses a tool, a moving mouth while it writes or speaks, and a question mark while it waits for your approval. A short caption next to its name says the same in words.

## Accessibility rules

- Use real elements: `button`, `a`, `label` + `input`. Never click handlers on `div`s.
- Icon-only buttons need an `aria-label`, and a `title` so pointer users get a tooltip.
- Text contrast at least 4.5:1, also for small grey labels.
- Touch targets at least 44 px (`--hit`). A control that looks smaller keeps its look and gets an invisible `::after` hit area of that size.
- Colors that must be told apart also differ in lightness, not hue alone.
- Replies are announced politely through one visually hidden live region: that the orb is working, then the finished reply. Never put `aria-live` on the message list, so screen readers do not read every streamed word.
- Every empty list says what to do next, with a button or link to do it.

## App layout

The app has three columns, like the product preview on the website:

- **Your orbs** on the left, always visible. A dot shows if everything an orb reads is ready (green), still syncing (amber) or failed (red). **New orb** sits at the end of the list. **Settings and more** at the bottom opens a short menu: **Settings**, **Language** and a light, dark or automatic **Theme**.
- **Settings** open in one window over the chat, with a sidebar in three groups: *You* (My account, Notifications, General), *Orbs* (Manage orbs, Models, Context, Tools, Skills, Schedules, Channels) and, for admins, *This server* (People). Every section keeps its own address, so links and the back button work; Escape or the close button returns to the chat.
- **The chat** in the middle. The header shows the orb, its model picker (one click to switch models) and the sources it can read. Earlier chats with this orb are under **Chats**, so the screen stays simple. A new chat offers three or four starter prompts made from what the orb is for and what it can read.
- **Activity** on the right: for every reply, which sources the orb read and which model and provider wrote it, and how long it took. Each answer also lists the sources it read. Before the first reply it previews the model, what the orb reads and the tools it may use. Below that, everything the orb can read.

On narrow screens the orbs slide in from a menu button and Activity opens from the header.
