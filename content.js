const BUTTON_ID = "collapseButtonId";
const POLL_INTERVAL_MS = 800;
const POLL_TIMEOUT_MS = 30000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForOperations() {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (document.getElementsByClassName("expand-operation").length > 0) {
      return true;
    }
    await sleep(POLL_INTERVAL_MS);
  }
  return false;
}

// Queried on every call: Swagger UI re-renders, so cached nodes go stale.
function getToggles() {
  const toggles = [...document.getElementsByClassName("expand-operation")];
  const modelsButton = document.querySelector(".models-control");
  if (modelsButton !== null) {
    toggles.push(modelsButton);
  }
  return toggles;
}

const isExpanded = (elem) => elem.getAttribute("aria-expanded") === "true";

// The label names the action the next click performs.
function setLabel(btn, willCollapse) {
  btn.innerHTML = willCollapse ? "<span>Collapse</span>" : "<span>Expand</span>";
  btn.title = willCollapse ? "Collapse all" : "Expand all";
}

function toggleAll(btn) {
  // If anything is open, collapse everything; otherwise expand everything.
  const expand = !getToggles().some(isExpanded);
  for (const elem of getToggles()) {
    if (isExpanded(elem) !== expand) {
      elem.click();
    }
  }
  // aria-expanded updates asynchronously, so set the label from the new target.
  setLabel(btn, expand);
}

function createButton() {
  const btn = document.createElement("button");
  btn.className = "btn";
  btn.id = BUTTON_ID;
  btn.style.marginLeft = "10px";
  btn.onclick = () => toggleAll(btn);
  setLabel(btn, getToggles().some(isExpanded));
  return btn;
}

function mountButton(btn) {
  const authWrapper = document.querySelector(".auth-wrapper");
  if (authWrapper !== null) {
    authWrapper.appendChild(btn);
    return true;
  }

  const myAuthWrapper = document.createElement("div");
  myAuthWrapper.className = "auth-wrapper";
  myAuthWrapper.appendChild(btn);

  const schemes = document.querySelector("section.schemes");
  if (schemes !== null) {
    schemes.appendChild(myAuthWrapper);
    return true;
  }

  const mySchemes = document.createElement("section");
  mySchemes.className = "schemes wrapper block col-12";
  mySchemes.appendChild(myAuthWrapper);

  const schemeContainer = document.querySelector(".scheme-container");
  if (schemeContainer !== null) {
    schemeContainer.appendChild(mySchemes);
    return true;
  }

  const mySchemeContainer = document.createElement("div");
  mySchemeContainer.className = "scheme-container";
  mySchemeContainer.appendChild(mySchemes);

  const body = document.querySelector("div > .information-container");
  if (body === null) {
    console.error(
      "SwaggerCollapseAll: 'div > .information-container' does not exist"
    );
    return false;
  }

  body.appendChild(mySchemeContainer);
  return true;
}

// ---- State persistence ----------------------------------------------------
// Saved per origin (localStorage is origin-scoped) as:
//   { tags: { [tagName]: bool }, ops: [opblockId], models: bool }
// ".expand-operation" buttons are the tag-group headers; individual operations
// are ".opblock" elements toggled via ".opblock-summary-control".

const STATE_KEY = "swaggerCollapseAll:state";
const SAVE_DEBOUNCE_MS = 200;
const RENDER_WAIT_MS = 400;

let restoring = false;
let saveTimer = null;

function readState() {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY));
  } catch {
    return null;
  }
}

function snapshotState() {
  const tags = {};
  for (const h of document.querySelectorAll("h3.opblock-tag[data-tag]")) {
    const btn = h.querySelector(".expand-operation");
    if (btn !== null) {
      tags[h.dataset.tag] = isExpanded(btn);
    }
  }

  const ops = [];
  for (const c of document.querySelectorAll(
    ".opblock .opblock-summary-control"
  )) {
    const block = c.closest(".opblock");
    if (isExpanded(c) && block !== null && block.id) {
      ops.push(block.id);
    }
  }

  const modelsButton = document.querySelector(".models-control");
  return {
    tags,
    ops,
    models: modelsButton === null ? null : isExpanded(modelsButton),
  };
}

function saveState() {
  if (restoring) {
    return;
  }
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(snapshotState()));
  } catch {
    // Storage full or unavailable: persistence is best-effort.
  }
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveState();
    // Keep the label in sync with manual clicks on individual groups.
    const btn = document.getElementById(BUTTON_ID);
    if (btn !== null) {
      setLabel(btn, getToggles().some(isExpanded));
    }
  }, SAVE_DEBOUNCE_MS);
}

async function restoreState() {
  const state = readState();
  if (state === null || typeof state !== "object") {
    return;
  }

  restoring = true;
  try {
    for (const h of document.querySelectorAll("h3.opblock-tag[data-tag]")) {
      const btn = h.querySelector(".expand-operation");
      const want = state.tags?.[h.dataset.tag];
      if (btn !== null && typeof want === "boolean" && isExpanded(btn) !== want) {
        btn.click();
      }
    }

    const modelsButton = document.querySelector(".models-control");
    if (
      modelsButton !== null &&
      typeof state.models === "boolean" &&
      isExpanded(modelsButton) !== state.models
    ) {
      modelsButton.click();
    }

    // Operations only exist in the DOM once their tag is open and rendered.
    await sleep(RENDER_WAIT_MS);
    for (const id of state.ops ?? []) {
      const c = document.getElementById(id)?.querySelector(
        ".opblock-summary-control"
      );
      if (c && !isExpanded(c)) {
        c.click();
      }
    }
    await sleep(RENDER_WAIT_MS);
  } finally {
    restoring = false;
  }
}

function watchClicks() {
  document.addEventListener(
    "click",
    (e) => {
      if (
        e.target.closest(
          ".expand-operation, .models-control, .opblock-summary-control"
        )
      ) {
        scheduleSave();
      }
    },
    true
  );
}

async function init() {
  if (document.getElementById(BUTTON_ID) !== null) {
    return;
  }

  if (!(await waitForOperations())) {
    return;
  }

  const btn = createButton();
  mountButton(btn);

  await restoreState();
  setLabel(btn, getToggles().some(isExpanded));
  watchClicks();
}

// The content script runs at document_idle, so "load" may already have fired.
if (document.readyState === "complete") {
  init();
} else {
  window.addEventListener("load", init);
}
