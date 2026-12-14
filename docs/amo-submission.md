# addons.mozilla.org submission texts

Everything to paste into the AMO "Submit a New Add-on" flow, in the order the screens appear. Files are in `dist/` after `node scripts/build.js` and `git archive` (see below).

## Order of the screens

1. How to distribute: **On this site**.
2. Upload `dist/specwise-firefox-1.7.0.zip` (the Firefox one, not the Chrome one). Validation should pass with only two version warnings (`data_collection_permissions` needs Firefox 140 / Android 142; older versions ignore it).
3. **Describe Add-on** form (texts below). The reviewer notes are on this screen and cannot be edited later in the flow, so paste the final version now.
4. **Do you need to submit source code?** Answer **Yes** (the build script derives the Firefox manifest from the Chrome one) and upload `dist/specwise-source-1.7.0.zip`.
5. Submit the version.

Source archive: `git archive --format=zip --prefix=specwise/ -o dist/specwise-source-<version>.zip HEAD`

## Describe Add-on form

- **Name:** Specwise
- **Add-on URL:** specwise
- **Summary:** Collapse all, search and filter endpoints, copy curl, remember auth, dark theme and JSON fixer for Swagger UI / OpenAPI docs.
- **Experimental / requires payment:** leave both unticked.
- **Categories:** Web Development (optionally Appearance).
- **Support website:** https://github.com/koxaa/specwise/issues
- **Homepage:** https://github.com/koxaa/specwise
- **Support email:** optional (it is shown publicly).
- **License:** MIT License.

### Description

```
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
```

### Privacy policy (tick "This add-on has a Privacy Policy", paste as plain text)

```
Privacy policy for Specwise

Last updated: 2026-12-13

Summary
Specwise does not collect, transmit, sell or share any personal data. It has no servers, no analytics, no advertising, and makes no network requests of its own. Everything stays in your browser.

What the extension stores, and where
- Which Swagger groups and operations are open or collapsed, and the chosen theme: stored in the visited site's own localStorage, to restore the page the way you left it.
- Authorization (login/password or token), only if you tick "Remember auth": stored in the visited site's own localStorage, in plain text, to re-apply your authorization after a page reload.
- Your list of custom Swagger addresses: stored in browser.storage.sync, to run the extension on those addresses. If you are signed in to browser sync, your browser (Mozilla or Google), not this extension's author, may sync this list between your devices.

You can clear all of it at any time: untick "Remember auth" (this deletes the saved authorization), remove addresses in the extension popup, or clear the site's data in your browser settings.

What the extension reads
Only on pages where it runs (/swagger/index.html by default, plus addresses you add), it reads the Swagger UI page itself: endpoint names, parameters and request bodies, to filter them, build "copy URL / curl" text and format JSON. When you click "URL" or "curl", the text is placed on your clipboard. None of this leaves your device.

Permissions
- storage: save your custom address list.
- scripting and optional access to websites: run the extension on the Swagger addresses you add. Access to a site is requested from you, one site at a time, when you add its address.
- activeTab: the "Add this tab's address" button in the popup.

Third parties
There are none. The extension contains no third-party code or remote code, and does not contact any third-party service.

Children
The extension is a developer tool and is not directed at children.

Changes and contact
If this policy changes, the updated version will be published at https://github.com/koxaa/specwise/blob/main/PRIVACY.md with a new date. Questions or concerns: https://github.com/koxaa/specwise/issues
```

### Notes to Reviewer

```
Build instructions (Node.js 18+, nothing to install):
1. Unzip the source archive.
2. Run: node scripts/build.js
3. The submitted package is dist/specwise-firefox-1.7.0.zip. The build is deterministic, so it should be byte-identical to the uploaded file.
The only processing is deriving the Firefox manifest.json from the Chrome one (background.scripts instead of service_worker, no port in match patterns, browser_specific_settings). No code is minified, bundled or generated; all other files are copied as they are.

To test: open any Swagger UI page served at /swagger/index.html (the extension runs on that path by default). Other addresses can be added from the toolbar popup (the browser asks for access to each site separately).
"Remember auth" is opt-in and stores the Authorize state only in the page's localStorage.
Source: https://github.com/koxaa/specwise
```

## Screenshots

Upload the five files from `docs/screenshots/` in order 01 to 05.
