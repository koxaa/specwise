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

    li.append(code, state, remove);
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

  const urls = await load();
  if (urls.includes(pattern)) {
    say("That address is already in the list.", "error");
    return;
  }

  // Must be called straight from the click/submit gesture.
  let granted = false;
  try {
    granted = await chrome.permissions.request({ origins: [toOrigin(pattern)] });
  } catch (err) {
    say(`Chrome rejected the address: ${err.message}`, "error");
    return;
  }
  if (!granted) {
    say("Access was not granted, so the address was not added.", "error");
    return;
  }

  await chrome.storage.sync.set({ [STORAGE_KEY]: [...urls, pattern] });
  input.value = "";
  say("Added. Reload the Swagger tab to see the changes.", "ok");
  await render();
});

async function removePattern(pattern) {
  const urls = (await load()).filter((p) => p !== pattern);
  await chrome.storage.sync.set({ [STORAGE_KEY]: urls });

  // Drop the host permission unless another entry still needs the same origin.
  const origin = toOrigin(pattern);
  if (origin !== null && !urls.some((p) => toOrigin(p) === origin)) {
    await chrome.permissions.remove({ origins: [origin] }).catch(() => {});
  }
  say("Removed.", "ok");
  await render();
}

render();
