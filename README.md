# Specwise

A browser extension (Manifest V3) for Chrome and Firefox that makes Swagger UI / OpenAPI documentation easier to work with, especially for large APIs with hundreds of endpoints.

**Install:** [Chrome Web Store](https://chromewebstore.google.com/detail/bjkgkabloaggbbadglfdmkikcgagaoip) | [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/specwise/)

Plain JavaScript, no bundler, no dependencies.

## Features

- **Collapse / expand all** groups and the Models section with one click.
- **Remembers state.** Open groups and operations survive a page reload.
- **Search and filter.** Filter endpoints by path, description or tag, and by HTTP method (GET, POST, PUT, PATCH, DELETE).
- **Copy URL / curl.** One-click buttons on every operation. Uses the path, query and body values you already entered.
- **Remember auth** (opt-in). Keeps the authorization in the site's `localStorage` and re-applies it after a reload.
- **Deprecated endpoints** are clearly highlighted.
- **Dark theme** toggle for Swagger UI, which has none of its own.
- **JSON helper.** "Format JSON" and "Undo" above request bodies. Fixes trailing commas, comments, single or smart quotes, unquoted keys, `True` / `None`, and reports line and column when it can't.
- **Custom addresses.** Works on `/swagger/index.html` by default; add other Swagger URLs from the toolbar popup. The browser asks for access to each site separately.

## Screenshots

![Overview with the Specwise toolbar](docs/screenshots/01-overview.png)

| | |
| --- | --- |
| ![Search and deprecated highlight](docs/screenshots/02-search-and-deprecated.png) | ![Copy URL and curl](docs/screenshots/03-copy-url-curl.png) |
| ![Format JSON](docs/screenshots/04-format-json.png) | ![Dark theme](docs/screenshots/05-dark-theme.png) |

## Install

- Chrome / Chromium browsers: [Chrome Web Store](https://chromewebstore.google.com/detail/bjkgkabloaggbbadglfdmkikcgagaoip)
- Firefox (128 or newer): [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/specwise/)

### From source (Chrome)

1. Clone or download this repository.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select this folder.
4. Open any Swagger UI page at `/swagger/index.html` (or add its address in the extension popup).

Requires Chrome 111 or newer (one script runs in the page's own JavaScript world).

## Privacy

Everything runs locally in your browser. The extension makes no network requests of its own and sends no data anywhere. Saved state (open groups, theme, optional auth) lives in the visited site's `localStorage`; custom addresses live in `chrome.storage.sync`. If you enable "Remember auth", credentials are stored there in plain text, so only use it for development environments.

Permissions: `storage` (custom address list), `scripting` and optional per-site host access (to run on the addresses you add), `activeTab` (the "Add this tab's address" button).

## How it works

| File | Role |
| --- | --- |
| `content.js` | Main logic: toggle button, state persistence, filter, copy buttons, theme, JSON toolbar |
| `auth-bridge.js` | Runs in the page's own world to read and apply Swagger's auth via `window.ui`; talks to `content.js` over `postMessage` |
| `json-repair.js` | Tolerant JSON parser and pretty-printer (pure, unit-testable) |
| `background.js` | Service worker: registers the scripts on the user's custom addresses |
| `patterns.js` | Turns typed URLs into Chrome match patterns |
| `popup.html`, `options.html`, `options.js` | Settings UI |

More detail and design notes are in [CLAUDE.md](CLAUDE.md).

## Development

No tooling needed. After editing, press reload on the extension card in `chrome://extensions` and refresh the Swagger page. `json-repair.js` and `patterns.js` export their functions through `module.exports`, so they can be tested with plain `node`.

## Building store packages

Requires Node.js 18 or newer (developed with Node 22). There is nothing to install.

```
node scripts/build.js
```

This copies the source files into `dist/chrome` and `dist/firefox` and writes `dist/specwise-chrome-<version>.zip` and `dist/specwise-firefox-<version>.zip`. The only processing is deriving the Firefox `manifest.json` from the Chrome one (event-page background instead of a service worker, no port in match patterns, `browser_specific_settings`). No code is minified, bundled or generated: every other file is copied byte for byte. The output is deterministic (fixed zip timestamps), so building from the same source gives an identical zip.

Store texts are in [docs/store-listing.md](docs/store-listing.md); privacy policy: [PRIVACY.md](PRIVACY.md).

## Status

Personal project in active development. Built with Swagger UI 5 / OpenAPI 3 in mind.

## License

[MIT](LICENSE)
