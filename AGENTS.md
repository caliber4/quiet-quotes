# Quiet Quotes

Quiet Quotes is a zero-dependency static HTML/CSS/JS Free4Talk External App featuring 200 curated quotes across 10 fields, including 30 Bhagavad Gita verses, with calm editorial typography, light and dark themes, local favorites, search, and optional Free4Talk room spotlight synchronization.

## Commands

- Local preview server (matches Free4Talk dev port): `python3 -m http.server 3456`
- Syntax check: `node --check assets/free4talk.js && node --check assets/parlor-bridge.js && node --check assets/quotes.js && node --check assets/prompts.js && node --check assets/app.js`
- Integrity check: run the Node/Python checks described in `docs/QUOTES_DATA.md` (verifies 200 unique quotes, category counts, zero emojis, 48x48 `icon.png`, and metadata limits).

## Context Routing

| Path | Responsibility |
| --- | --- |
| `index.html` | Semantic app shell, quote stage, category rail, index sheet, participant popover |
| `assets/styles.css` | Light/dark design tokens, typography scale, motion, mobile and `MINIMIZED` layouts |
| `assets/free4talk.js` | Free4Talk `postMessage` iframe client and `external-app-client.html` profile helper |
| `assets/parlor-bridge.js` | Parlor (`gamegroup`) `parlor-bridge` v1 adapter (theme sync, header status, share to chat) |
| `assets/quotes.js` | `window.QUOTES_CATEGORIES` (10) and `window.QUOTES_DATA` (200 curated quotes) |
| `assets/prompts.js` | `window.QUOTES_PROMPTS` (200 one-line speaking prompts mapped by quote ID) |
| `assets/app.js` | State management, history-aware shuffle, search, favorites, theme, room sync |
| `icon.png` | Required 48x48 px PNG app icon for the Free4Talk External App Store |
| `docs/QUOTES_DATA.md` | Quote schema, exact category breakdown, curation and punctuation rules |
| `docs/EXTERNAL_SETUP.md` | External setup checklist (GitHub repo, GitHub Pages, Free4Talk review email) |
| `README.md` | Developer testing instructions, GitHub Pages deployment, publishing email template |

## Invariants

- **Free4Talk Origin Security:** Validate `event.source === window.parent` and `event.origin === PARENT_ORIGIN` (`https://www.free4talk.com`, or `http://localhost:6969` when served from `http://localhost:3456`). Always identify message senders via `from`, never via payload fields.
- **Privacy & Policy:** Zero login/auth, zero ads/monetization, zero tracking, zero external runtime dependencies or third-party font/script requests. Store only UI preferences (`theme`, `savedIds`, `lastQuoteId`, `showPrompt`) in `localStorage`.
- **Publishing Limits:** Keep `index.html` and `icon.png` (exact `48x48` PNG) in the app root directory. App Name max 20 chars (`Quiet Quotes`, 12 chars). App Description max 150 chars.
- **Minimized Mode:** When `DISPLAY_MODE === 'MINIMIZED'`, switch to compact floating layout (`body[data-display-mode="MINIMIZED"]`). The app produces no audio.
- **Content Hygiene:** Exactly 200 unique quotes, zero emojis anywhere, curly quotes inside passages where applicable, no em dashes in UI prose.
- **Parlor Bridge Compatibility:** `assets/parlor-bridge.js` speaks `parlor-bridge` v1 (`game:ready`, `game:status`, `game:chat`, `parlor:init`, `parlor:event`), pins the parent origin after the first valid `https://` or `localhost` message, and stays silent inside Free4Talk iframes.
