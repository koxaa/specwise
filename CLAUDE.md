# Specwise

(Formerly "SwaggerCollapseAll"; the folder name is unchanged. The localStorage keys keep the old `swaggerCollapseAll:` prefix on purpose so users' saved state survives the rename. Don't put the word "Swagger" in the product name: it is SmartBear's trademark; use "Swagger UI / OpenAPI" only descriptively.)

Chrome extension (Manifest V3) that adds a "Collapse / Expand" toggle button to Swagger UI pages, which collapses or expands all operations and the Models section in one click.

## Structure

- `manifest.json` — MV3 manifest (permissions: `storage`, `scripting`, `activeTab`; optional host permissions requested per custom address). Two content scripts on `http(s)://*:*/swagger/index.html`.
- `content.js` — main logic (isolated world). No build step, no dependencies, no tests.
- `background.js` — service worker: registers content.js + auth-bridge.js via `chrome.scripting.registerContentScripts` on the user's custom addresses (`customUrls` in `chrome.storage.sync`), only for origins with granted host permission. 
- `popup.html` — toolbar-icon popup (`action.default_popup`): same UI/logic as the options page (loads `options.js`) plus "Add this tab's address" (uses `activeTab`). Addresses are saved *before* the permission prompt because Chrome may close the popup while it is shown; entries without access show a Grant button.
- `options.html` / `options.js` — settings page (also reachable via right-click → Options) (list of custom addresses; requests/removes optional host permissions per origin).
- `patterns.js` — `toPattern` / `toOrigin`, shared by options page and service worker, unit-testable in node.
- `json-repair.js` — pure tolerant JSON parser/pretty-printer (`repairJson`), loaded before content.js (manifest + `background.js` registration both list it). Unit-testable in node via `module.exports`.
- `auth-bridge.js` — runs in the page's MAIN world (needs Chrome 111+) to reach `window.ui`; talks to content.js via `window.postMessage` (`sca` / `sca-main`).

## How content.js works

1. On `window.onload` it polls (every 800 ms, no timeout) until `.expand-operation` elements appear (Swagger UI renders asynchronously).
2. Grabs the Models toggle (`.models-control`).
3. Creates a `<button class="btn" id="collapseButtonId">` and mounts it using a fallback chain: `.auth-wrapper` → `section.schemes` → `.scheme-container` → `div > .information-container`, creating the missing wrapper elements as needed.
4. On click it flips the `expanded` flag (initial value `true`) and clicks every operation button and the models button whose `ariaExpanded` differs from the target state.

## Behavior notes

- Toggles are looked up on every click (Swagger re-renders); state is derived from `aria-expanded`: if anything is open the click collapses all, otherwise expands all.
- `aria-expanded` updates asynchronously after `.click()`, so the label is set from the target state, not re-read from the DOM.
- Polling for operations gives up after 30 s.

## Known issues / TODO

- URL match only covers `/swagger/index.html` (no custom paths, no `/swagger-ui/`, no `file://`).
- Verified by the author (2026-12-18) on a real Swagger UI with the store-installed extension: everything works. Which browser(s) that covered was not recorded; before this the code had only been tested by injecting it into demo pages.
- State persistence (P1) done: tag groups, open operations and Models are saved to localStorage under `swaggerCollapseAll:state`. Roadmap: search/filter, copy URL/curl, remember auth token, deprecated highlight, options page with custom URLs, dark theme.
- Search/filter (P2) done: input + method chips (GET/POST/PUT/PATCH/DELETE) above the operations. An active filter force-opens all groups (stashing their state, restored on clear) and hides non-matching ops with `data-sca-hidden`. Runs are queued via `filterQueue`. State saving is suppressed while a filter is active.
- Copy URL/curl (P3) done: "URL" and "curl" buttons in every `.opblock-summary`, injected by a MutationObserver (operations render lazily). Base URL comes from `.servers select` else `location.origin` (Swagger 2 `basePath` is not handled). Uses path/query/header values and request body typed or shown in the operation; `copy` falls back to execCommand on non-secure origins.
- Remember auth (P4) done: opt-in checkbox next to Authorize (`swaggerCollapseAll:rememberAuth`); the authorized state from `ui.authSelectors.authorized()` is stored in plain text in localStorage (`swaggerCollapseAll:auth`), re-applied via `ui.authActions.authorize` on load and cleared on logout/untick.
- Deprecated highlight (P5) done, CSS only: Swagger adds `.opblock-deprecated` to deprecated operations; we override its fading with an amber dashed border, striped background and a DEPRECATED badge (`::after` on `.opblock-summary-path-description-wrapper`). The current test API has no deprecated operations, so it was verified by adding the class manually. Possible extension: a "Deprecated" filter chip.
- Custom addresses (P6) done: options page + dynamic registration. Overlap with the built-in match can inject twice (second content.js run throws on redeclared consts, harmless). Verified only with a stubbed `chrome.*` and node tests for `patterns.js`; the service worker was not run in real Chrome.
- "Remember auth" checkbox sits under Authorize via a CSS grid (`.sca-auth-grid` on `.auth-wrapper`).
- Dark theme (P7) done: "Dark theme" toggle at the right of the filter bar, saved as `swaggerCollapseAll:theme`, applied at the very start of `init` (no white flash). Implemented as `filter: invert(1) hue-rotate(180deg)` on `<html>` with a second identical filter on elements that must keep their look (`img`, `.topbar`, method badges, `.highlight-code`, `.microlight` outside `.highlight-code`). Gotcha: re-inverting a nested element inside an already re-inverted one flips it back, hence the `:not(.highlight-code .microlight)`. Fixed-position modals still work.
- JSON helper (P8) done: "Format JSON" + "Undo" toolbar inserted before each editable `textarea.body-param__text` (after "Try it out"; hidden when the content type isn't JSON), Ctrl+Shift+F in the textarea. Repairs comments, trailing/missing commas, single/smart quotes, unquoted keys, True/None, loose numbers; keeps key order and big-number digits. On failure shows message + line/column, selects the spot, leaves the text untouched. Value is written via native setter + `input` event (React-controlled); verified Swagger's redux state receives it. Test: node script against `json-repair.js` (26 cases passed).

## Visual identity

Name: **Specwise**. Direction A, indigo: primary `#4F46E5`, soft `#C7D2FE`, deep `#1E1B4B`, hover `#4338CA`. Icon: indigo rounded square with white `{ }` braces and a lilac dot (`icons/icon.svg` is the source; `icon-16/32/48/128.png` were rasterized from it in a browser canvas). HTTP-method chips keep Swagger's own method colors on purpose, and deprecated rows keep amber; indigo is used for the extension's own controls (filter, copy buttons, theme toggle, Collapse button, JSON bar, popup/options). Don't introduce green (reads as Swagger) or more accent colors.

## Publication status

- **Chrome Web Store:** version 1.7.0 submitted 2026-12-14 and **published** (listed by 2026-12-18): https://chromewebstore.google.com/detail/bjkgkabloaggbbadglfdmkikcgagaoip. The dashboard had warned about broad host permissions (in-depth review). Contact email (public, verified): the author's personal address. Publisher display name: "Krukhmalov Dev".
- **Firefox Add-ons (AMO):** version 1.7.0 submitted 2026-12-14 and **published**: https://addons.mozilla.org/en-US/firefox/addon/specwise/ (submitted with the source archive (`git archive`, see `docs/amo-submission.md`). Add-on id `specwise-ext@koxaa.github.io`; never delete the add-on on AMO and never change this id.
- Next release: bump `version` in `manifest.json`, `node scripts/build.js`, upload the chrome zip to the Chrome dashboard (Package -> Upload new package) and the firefox zip plus a fresh source archive to the existing AMO add-on (Upload a New Version). Re-take screenshots if the UI changed.

## Publishing plan (Chrome Web Store + Firefox Add-ons)

Order: 1) prepare files, 2) first publication by hand, 3) automate updates.

1. **Prepare** (done in the repo, see below; screenshots and accounts are still the author's job)
   - `scripts/build.js` (`node scripts/build.js`, no dependencies) writes `dist/chrome`, `dist/firefox` and `dist/specwise-{chrome,firefox}-<version>.zip`. `manifest.json` is the Chrome manifest and the source of truth; the Firefox one is derived: `background.scripts` (event page, `patterns.js` first) instead of `service_worker`, `*:*` removed from match patterns, `browser_specific_settings.gecko` (id `specwise-ext@koxaa.github.io` (the first id `specwise@koxaa.github.io` is burned: AMO keeps ids of deleted add-ons reserved forever, so never delete an AMO add-on and never change this id after publishing), min Firefox 128, `data_collection_permissions: none`). `background.js` guards `importScripts` so one file serves both.
   - Chrome limits: manifest `description` must be at most 132 characters (currently 125, same text as the short description in `docs/store-listing.md`).
   - Texts for the stores live in `docs/store-listing.md`; the privacy policy is `PRIVACY.md` (URL: https://github.com/koxaa/specwise/blob/main/PRIVACY.md).
   - Not yet verified: that Firefox accepts the derived manifest and runs the extension (load `dist/firefox` via `about:debugging`, or `npx web-ext lint --source-dir dist/firefox`), and that custom-address patterns with a port (`http://host:5001/...`) are valid for Firefox's `registerContentScripts`. `web-ext lint` earlier flagged the now-fixed `innerHTML` use and the missing gecko id / data-consent key.
   - Screenshots: `docs/screenshots/` (5 files, 1280x800, RGB). Made with headless Chrome (`--headless=new --window-size=1280,800 --virtual-time-budget`) on a throwaway demo page that loads the built extension files via script tags; the page scenarios (filter, copy, json, dark) were driven by a hash in the URL. Gotcha: classic scripts share one global scope, so a demo helper named like a top-level `const` in `content.js` (e.g. `sleep`) throws a SyntaxError and the scenario silently never runs.
   - Chrome dashboard requires the small promo tile (440x280, no alpha): `docs/store/promo-small-440x280.png` (the marquee is optional). Without it "Submit for review" stays disabled.
   - Still needed from the author: developer accounts (Chrome $5 once, AMO free).
2. **First publication** is manual in both stores (listing, screenshots, privacy). Firefox is free; AMO needs the source if the code is minified (ours is not).
3. **Automate** with GitHub Actions on a version tag (`vX.Y.Z`): set the manifest version from the tag, build both zips, attach them to a GitHub Release, upload to the Chrome Web Store API (Google Cloud project, OAuth client, refresh token) and to the AMO API (JWT issuer and secret). Secrets live in GitHub Secrets only; the repo is public, so restrict the workflow to tags pushed by the owner (forks and PRs get no secrets). Store review still happens after upload and can take days.

## Roadmap / ideas (not started)

- **Remember filters and endpoint inputs (opt-in checkbox).** One checkbox (off by default, like "Remember auth") that persists:
  - the last filter: search text and pressed method chips, restored on load (re-run `applyFilter` after `restoreState`);
  - what the user filled into endpoints: path/query/header parameter values and request bodies, keyed by operation id (`.opblock` id), restored when the operation is rendered (operations render lazily, so hook into the existing MutationObserver in `watchOperations`).
  - Notes: inputs are React-controlled, so write them with the native value setter + a bubbling `input` event (see `setTextareaValue`). Request bodies and parameters can contain sensitive data, so store in localStorage in plain text only when the box is ticked, and clear on untick (same pattern and warning as auth). Consider a size cap and a "Clear saved inputs" button. Keys keep the legacy `swaggerCollapseAll:` prefix.
- Possible: "Deprecated" filter chip, popup settings for the theme default, screenshots in the README.

## Development

No tooling. To run: open `chrome://extensions`, enable Developer mode, "Load unpacked", select this folder. After edits press reload on the extension card and refresh the Swagger page. Test against any Swagger UI served at `/swagger/index.html` (e.g. an ASP.NET Core Swashbuckle app on localhost).

## Release packaging

Run `node scripts/build.js` after bumping `version` in `manifest.json`; upload the two zips from `dist/` (git-ignored). Load `dist/chrome` or `dist/firefox` unpacked to test each build.

## Conventions

- Plain JavaScript, 2-space indent, double quotes, semicolons (as in existing code).
- Keep it dependency-free unless there is a strong reason.
