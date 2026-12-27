# Quiet Quotes

A minimalist typography app presenting 200 curated quotes across 10 fields (including 30 Bhagavad Gita verses) for the Free4Talk External App Store.

## Publishing Metadata

- **App Name:** `Quiet Quotes` (12 / 20 characters)
- **App Description:** `200 curated quotes across 10 fields, including Bhagavad Gita, with calm typography and shared room spotlight sync for Free4Talk.` (128 / 150 characters)

## Features

- 200 unique, attributed quotes across 10 fields (30 from the Bhagavad Gita).
- Calm serif display typography with system-native fonts (no external network requests).
- Light and dark themes honoring system preference with a manual toggle.
- Category filter rail, history-aware shuffle, live search index, and saved favorites in `localStorage`.
- Copy-to-clipboard with inline confirmation and full keyboard shortcuts.
- Free4Talk `postMessage` room sync (`OWNER` broadcasts spotlight quotes; `GUEST` follows automatically or browses freely with a one-click return to host).
- Participant popover using Free4Talk's official `external-app-client.html` profile iframes.
- Dedicated compact layout for Free4Talk `MINIMIZED` mode.

## Keyboard Shortcuts

- `ArrowRight` or `Space`: Next quote
- `ArrowLeft`: Previous quote
- `R`: Shuffle to a random quote
- `S`: Save or remove quote from favorites
- `C`: Copy active quote (includes discussion prompt when shown)
- `P`: Show or hide the one-line discussion prompt
- `/` or `Cmd/Ctrl + K`: Open search index
- `Escape`: Close open sheet or popover

## Local Preview

```bash
python3 -m http.server 3456
```

Open `http://localhost:3456` in a browser. Outside Free4Talk, the app runs seamlessly in standalone mode.

## Testing in Free4Talk Developer Mode

1. Open any Free4Talk room with developer mode enabled:
   `https://www.free4talk.com/room/<room-id>?app-store-dev=true`
2. Open **App Store** inside the room and select **Add New App**.
3. Point it at your HTTPS GitHub Pages URL containing `index.html` and `icon.png`.

## Publishing to Free4Talk App Store

1. Push this directory to a public GitHub repository and enable GitHub Pages.
2. Verify both `index.html` and `icon.png` (48x48 px PNG) are publicly accessible.
3. Email `free4talk.help@gmail.com`:

```text
Subject: Request to Publish an External App on Free4Talk

App Name: Quiet Quotes
App Description: 200 curated quotes across 10 fields, including Bhagavad Gita, with calm typography and shared room spotlight sync for Free4Talk.

GitHub Username: caliber4
GitHub Repository: quiet-quotes
App Path: .

Contact Email: <your-contact-email>
```
