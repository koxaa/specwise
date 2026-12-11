const STORAGE_KEY = "customUrls";

const form = document.getElementById("form");
const input = document.getElementById("url");
const msg = document.getElementById("msg");
const list = document.getElementById("list");

function say(text, kind = "") {
  msg.textContent = text;
  msg.className = kind;
}

async function load() {
  const { [STORAGE_KEY]: urls = [] } = await chrome.storage.sync.get(
    STORAGE_KEY
  );
  return urls;
}

async function render() {
  const urls = await load();
  list.replaceChildren();

  if (urls.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "No custom addresses yet.";
    list.appendChild(empty);
    return;
  }

  for (const pattern of urls) {
    const li = document.createElement("li");

    const code = document.createElement("code");
    code.textContent = pattern;

    const state = document.createElement("span");
    state.className = "state";
    const origin = toOrigin(pattern);
    const granted =
      origin !== null && (await chrome.permissions.contains({ origins: [origin] }));
    state.textContent = granted ? "active" : "no access";

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => removePattern(pattern));

    li.append(code, state);
    if (!granted) {
      const grant = document.createElement("button");
      grant.type = "button";
      grant.textContent = "Grant";
      grant.title = "Allow the extension to run on this site";
      grant.addEventListener("click", () => requestAccess(pattern));
      li.appendChild(grant);
    }
    li.appendChild(remove);
    list.appendChild(li);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  let pattern;
  try {
    pattern = toPattern(input.value);
  } catch (err) {
    say(err.message, "error");
    return;
  }

  await addPattern(pattern);
});

// Saved before the permission prompt: Chrome may close the toolbar popup while
// the prompt is open, which would kill this script. The entry then stays in the
// list as "no access" with a Grant button.
async function addPattern(pattern) {
  const urls = await load();
  if (urls.includes(pattern)) {
    say("That address is already in the list.", "error");
    return;
  }
  await chrome.storage.sync.set({ [STORAGE_KEY]: [...urls, pattern] });
  input.value = "";
  await render();

  if (await requestAccess(pattern)) {
    say("Added. Reload the Swagger tab to see the changes.", "ok");
  } else {
    await removePattern(pattern, { quiet: true });
    say("Access was not granted, so the address was not added.", "error");
  }
}

async function requestAccess(pattern) {
  let granted = false;
  try {
    granted = await chrome.permissions.request({ origins: [toOrigin(pattern)] });
  } catch (err) {
    say(`Chrome rejected the address: ${err.message}`, "error");
  }
  if (granted) {
    say("Access granted. Reload the Swagger tab to see the changes.", "ok");
    await render();
  }
  return granted;
}

async function removePattern(pattern, { quiet = false } = {}) {
  const urls = (await load()).filter((p) => p !== pattern);
  await chrome.storage.sync.set({ [STORAGE_KEY]: urls });

  // Drop the host permission unless another entry still needs the same origin.
  const origin = toOrigin(pattern);
  if (origin !== null && !urls.some((p) => toOrigin(p) === origin)) {
    await chrome.permissions.remove({ origins: [origin] }).catch(() => {});
  }
  if (!quiet) {
    say("Removed.", "ok");
  }
  await render();
}

// Popup only: add the tab the user is looking at (needs the activeTab grant
// that Chrome gives when the toolbar icon is clicked).
const addCurrent = document.getElementById("addCurrent");
if (addCurrent !== null) {
  addCurrent.addEventListener("click", async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!/^https?:\/\//.test(tab?.url ?? "")) {
        say("This tab is not an http(s) page.", "error");
        return;
      }
      await addPattern(toPattern(tab.url));
    } catch (err) {
      say(err.message, "error");
    }
  });
}

render();
