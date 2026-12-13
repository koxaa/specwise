// Registers the content scripts on the user's custom addresses (saved by the
// options page). The built-in match in manifest.json keeps working on its own.
// Chrome runs this as a service worker and loads patterns.js here; the Firefox
// build is an event page whose manifest lists patterns.js before this file.
if (typeof importScripts === "function") {
  importScripts("patterns.js");
}

const STORAGE_KEY = "customUrls";
const SCRIPT_IDS = ["sca-content", "sca-bridge"];

async function syncScripts() {
  const { [STORAGE_KEY]: urls = [] } = await chrome.storage.sync.get(
    STORAGE_KEY
  );

  // Only register patterns the user actually granted access to.
  const matches = [];
  for (const p of urls) {
    const origin = toOrigin(p);
    if (origin && (await chrome.permissions.contains({ origins: [origin] }))) {
      matches.push(p);
    }
  }

  const registered = await chrome.scripting.getRegisteredContentScripts({
    ids: SCRIPT_IDS,
  });
  if (registered.length > 0) {
    await chrome.scripting.unregisterContentScripts({
      ids: registered.map((s) => s.id),
    });
  }

  if (matches.length === 0) {
    return;
  }

  await chrome.scripting.registerContentScripts([
    {
      id: "sca-content",
      matches,
      js: ["json-repair.js", "content.js"],
      runAt: "document_idle",
    },
    {
      id: "sca-bridge",
      matches,
      js: ["auth-bridge.js"],
      runAt: "document_idle",
      world: "MAIN",
    },
  ]);
}

const safeSync = () =>
  syncScripts().catch((e) => console.error("Specwise sync failed", e));

chrome.runtime.onInstalled.addListener(safeSync);
chrome.runtime.onStartup.addListener(safeSync);
chrome.permissions.onAdded.addListener(safeSync);
chrome.permissions.onRemoved.addListener(safeSync);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && STORAGE_KEY in changes) {
    safeSync();
  }
});
