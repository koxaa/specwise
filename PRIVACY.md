# Privacy policy

**Specwise** is a browser extension for Swagger UI / OpenAPI documentation pages.

_Last updated: 2026-12-13_

## Summary

Specwise does not collect, transmit, sell or share any personal data. It has no servers, no analytics, no advertising, and makes no network requests of its own. Everything stays in your browser.

## What the extension stores, and where

| Data | Where | Why |
| --- | --- | --- |
| Which Swagger groups and operations are open or collapsed, the chosen theme | The visited site's own `localStorage` | To restore the page the way you left it |
| Authorization (login/password or token), **only if you tick "Remember auth"** | The visited site's own `localStorage`, in plain text | To re-apply your authorization after a page reload |
| Your list of custom Swagger addresses | `chrome.storage.sync` / `browser.storage.sync` | To run the extension on those addresses. If you are signed in to browser sync, your browser (Google or Mozilla), not this extension's author, may sync this list between your devices |

You can clear all of it at any time: untick "Remember auth" (this deletes the saved authorization), remove addresses in the extension popup, or clear the site's data in your browser settings.

## What the extension reads

Only on pages where it runs (`/swagger/index.html` by default, plus addresses you add), it reads the Swagger UI page itself: endpoint names, parameters and request bodies, to filter them, build "copy URL / curl" text and format JSON. When you click "URL" or "curl", the text is placed on your clipboard. None of this leaves your device.

## Permissions

- `storage`: save your custom address list.
- `scripting` and optional access to websites: run the extension on the Swagger addresses you add. Access to a site is requested from you, one site at a time, when you add its address.
- `activeTab`: the "Add this tab's address" button in the popup.

## Third parties

There are none. The extension contains no third-party code or remote code, and does not contact any third-party service.

## Children

The extension is a developer tool and is not directed at children.

## Changes and contact

If this policy changes, the updated version will be published in this repository with a new date. Questions or concerns: open an issue at https://github.com/koxaa/specwise/issues.
