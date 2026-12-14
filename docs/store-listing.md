# Store listing texts

Copy-paste material for the Chrome Web Store and addons.mozilla.org (AMO). Update it when features change.

## Basics

- **Name:** Specwise
- **Category:** Developer Tools (Chrome) / Developer Tools (Firefox)
- **Language:** English
- **Homepage / support:** https://github.com/koxaa/specwise (issues: https://github.com/koxaa/specwise/issues)
- **Privacy policy URL:** https://github.com/koxaa/specwise/blob/main/PRIVACY.md
- **Source code (AMO):** https://github.com/koxaa/specwise (the shipped code is not minified or built, only copied; `node scripts/build.js` produces the packages)

## Short description (Chrome: max 132 characters)

Collapse all, search and filter endpoints, copy curl, remember auth, dark theme and JSON fixer for Swagger UI / OpenAPI docs.

## Detailed description

Specwise makes Swagger UI / OpenAPI documentation easier to work with, especially for large APIs with hundreds of endpoints.

- Collapse or expand every group and the Models section with one click.
- Remembers what you had open after a reload.
- Search endpoints by path, description or tag, and filter by HTTP method.
- Copy the full URL or a ready-to-run curl command from any operation. It uses the parameter values and request body you already entered.
- Optional "Remember auth": keeps your authorization after a reload (off by default; stored locally in plain text, use it for development environments).
- Clearly highlights deprecated endpoints.
- Dark theme for Swagger UI.
- "Format JSON" and "Undo" for request bodies. Fixes trailing commas, comments, single or smart quotes, unquoted keys and Python-style True/None, and points to the exact line and column when it cannot.
- Works on /swagger/index.html out of the box. Add your own Swagger addresses from the toolbar popup; the browser asks for access to each site separately.

Private by design: everything runs locally in your browser. No accounts, no analytics, no network requests of its own.

Specwise is an independent project. It is not affiliated with, endorsed by, or sponsored by SmartBear Software or the Swagger / OpenAPI projects. "Swagger" is a trademark of SmartBear Software.

## Single purpose (Chrome)

Make Swagger UI / OpenAPI documentation pages easier to navigate and use: collapse, search, copy requests, and edit request bodies.

## Permission justifications

- **Content script on `*/swagger/index.html` (any host):** Swagger UI is served from the user's own servers (localhost, staging, internal hosts), so the host cannot be known in advance. The script only acts on pages at the standard Swagger path and adds the toolbar on the page.
- **`storage`:** saves the user's list of extra Swagger addresses.
- **`scripting`:** registers the content scripts on the extra addresses the user adds, so the extension also works there.
- **Optional host access (`http://*/*`, `https://*/*`):** never granted at install. It is requested for one site at a time, only when the user adds that site's address in the popup, and removed again when the user deletes the address.
- **`activeTab`:** lets the "Add this tab's address" button read the current tab's URL after the user clicks the toolbar icon.
- **Remote code:** none. All code is packaged in the extension.

## Data usage disclosures (Chrome "Privacy practices" tab)

- Does not collect or use any user data category. Tick the three certifications (not sold to third parties, not used for unrelated purposes, not used for creditworthiness).
- Firefox: `data_collection_permissions` is `none` in the manifest.

## Notes for the reviewer

- To see the extension work, open any Swagger UI page at `/swagger/index.html`, e.g. a local ASP.NET Core Swashbuckle app or the official Swagger UI dist served at that path with any OpenAPI file.
- "Remember auth" writes the Authorize state to the page's `localStorage`; it is opt-in and cleared on untick or logout.

## Still needed from the author (not in this repo)

- Screenshots are ready in `docs/screenshots/` (1280x800, 24-bit PNG, fictional "Bookstore API"): upload all five to Chrome (up to 5) and to AMO. They were generated with headless Chrome against a demo page that loads the extension files; re-take them after UI changes.
- Small promo tile 440x280 is REQUIRED by the Chrome dashboard (the large 1400x560 marquee is optional): `docs/store/promo-small-440x280.png` (24-bit PNG, no alpha). Source: `docs/store/promo-small.source.html`, rendered with headless Chrome at `--window-size=440,280`.
- Developer accounts: Chrome Web Store (one-time $5), AMO (free).
