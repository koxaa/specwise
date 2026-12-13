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
  const label = document.createElement("span");
  label.textContent = willCollapse ? "Collapse" : "Expand";
  btn.replaceChildren(label);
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
      "Specwise: 'div > .information-container' does not exist"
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
  // While a filter is active every group is force-opened; don't persist that.
  if (restoring || filter.active) {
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

// ---- Search & filter ------------------------------------------------------
// Operations are only in the DOM while their tag group is open, so an active
// filter first opens every group (remembering which were open) and then hides
// non-matching operations/groups with a data attribute (React-safe: unlike a
// class it is not overwritten when Swagger re-renders className).

const FILTER_ID = "scaFilterBar";
const FILTER_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const FILTER_DEBOUNCE_MS = 200;

const filter = { query: "", methods: new Set(), active: false, stash: null };
let filterRun = 0;

// ---- Dark theme -----------------------------------------------------------
// Swagger UI has no dark mode and hard-codes its colors, so the whole page is
// inverted (hue-rotated back to keep colors recognisable) and the parts that
// should keep their original look (code blocks, method badges, logos) are
// inverted a second time. A full invert is an involution, so those come back
// exactly. State is the data-sca-theme attribute on <html>.

const THEME_KEY = "swaggerCollapseAll:theme";

function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function applyTheme(theme) {
  if (theme === "dark") {
    document.documentElement.setAttribute("data-sca-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-sca-theme");
  }
}

function createThemeToggle() {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sca-theme";
  const render = () => {
    const dark = readTheme() === "dark";
    btn.textContent = dark ? "Light theme" : "Dark theme";
    btn.setAttribute("aria-pressed", String(dark));
  };
  btn.addEventListener("click", () => {
    const next = readTheme() === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // The theme still switches for this page view.
    }
    applyTheme(next);
    render();
  });
  render();
  return btn;
}

function injectStyles() {
  if (document.getElementById("scaStyles") !== null) {
    return;
  }
  const style = document.createElement("style");
  style.id = "scaStyles";
  style.textContent = `
    html[data-sca-theme="dark"] { background: #fff;
      filter: invert(1) hue-rotate(180deg); }
    html[data-sca-theme="dark"] img,
    html[data-sca-theme="dark"] video,
    html[data-sca-theme="dark"] .topbar,
    html[data-sca-theme="dark"] .opblock-summary-method,
    html[data-sca-theme="dark"] .highlight-code,
    html[data-sca-theme="dark"] .microlight:not(.highlight-code .microlight),
    html[data-sca-theme="dark"] #${FILTER_ID} .sca-method[aria-pressed=true] {
      filter: invert(1) hue-rotate(180deg); }
    .${JSON_BAR_CLASS} { display: flex; align-items: center; gap: 8px;
      margin: 0 0 6px; font-family: sans-serif; }
    .${JSON_BAR_CLASS}[hidden] { display: none; }
    .${JSON_BAR_CLASS} button { padding: 3px 10px; border: 2px solid #4F46E5;
      border-radius: 4px; background: transparent; color: inherit;
      font-size: 12px; font-weight: 700; cursor: pointer; }
    .${JSON_BAR_CLASS} button:hover:not(:disabled) { background: #4F46E5;
      color: #fff; }
    .${JSON_BAR_CLASS} button:disabled { opacity: 0.4; cursor: default; }
    .sca-json-note { font-size: 12px; }
    .sca-json-note[data-kind=ok] { color: #2a9d5c; }
    .sca-json-note[data-kind=error] { color: #d33; }
    textarea.sca-json-invalid { outline: 2px solid #d33; }
    #${FILTER_ID} .sca-theme { height: 34px; box-sizing: border-box;
      margin-left: auto; padding: 0 12px; border: 2px solid #4F46E5;
      border-radius: 4px; background: transparent; color: #4F46E5;
      font-weight: 700; font-size: 12px; cursor: pointer; }
    #${FILTER_ID} .sca-theme:hover { background: rgba(79,70,229,0.12); }
    [data-sca-hidden] { display: none !important; }
    #${FILTER_ID} { display: flex; flex-wrap: wrap; align-items: center;
      gap: 8px; margin: 12px auto; padding: 0 20px; max-width: 1460px;
      box-sizing: border-box; font-family: sans-serif; }
    #${FILTER_ID} .sca-input-wrap { position: relative; flex: 1 1 260px;
      min-width: 200px; display: flex; }
    #${FILTER_ID} input[type=search] { width: 100%; box-sizing: border-box;
      height: 34px; padding: 0 30px 0 10px; border: 2px solid #4F46E5;
      border-radius: 4px; font-size: 14px; }
    #${FILTER_ID} input[type=search]::-webkit-search-cancel-button {
      display: none; }
    #${FILTER_ID} .sca-clear { position: absolute; right: 6px; top: 50%;
      transform: translateY(-50%); width: 20px; height: 20px; padding: 0;
      border: 0; border-radius: 50%; background: transparent; color: #4F46E5;
      font-size: 18px; line-height: 18px; cursor: pointer; }
    #${FILTER_ID} .sca-clear:hover { background: rgba(0,0,0,0.12); }
    #${FILTER_ID} .sca-clear[hidden] { display: none; }
    #${FILTER_ID} .sca-method { height: 34px; box-sizing: border-box;
      padding: 0 10px; border: 2px solid #8a8f98;
      border-radius: 4px; background: transparent; color: inherit;
      font-weight: 700; font-size: 12px; cursor: pointer; }
    #${FILTER_ID} .sca-method { border-color: var(--sca-c); color: var(--sca-c); }
    #${FILTER_ID} .sca-method:hover { background: color-mix(in srgb, var(--sca-c) 15%, transparent); }
    #${FILTER_ID} .sca-method[aria-pressed=true] { background: var(--sca-c);
      border-color: var(--sca-c); color: #fff; }
    #${FILTER_ID} .sca-method[data-method=GET] { --sca-c: #61affe; }
    #${FILTER_ID} .sca-method[data-method=POST] { --sca-c: #49cc90; }
    #${FILTER_ID} .sca-method[data-method=PUT] { --sca-c: #fca130; }
    #${FILTER_ID} .sca-method[data-method=PATCH] { --sca-c: #50e3c2; }
    #${FILTER_ID} .sca-method[data-method=DELETE] { --sca-c: #f93e3e; }
    /* Swagger marks deprecated operations with .opblock-deprecated and only
       fades them; make them clearly visible without hiding anything. */
    .opblock.opblock-deprecated { opacity: 1 !important;
      border: 1px dashed #d97706 !important;
      background: repeating-linear-gradient(45deg, rgba(217,119,6,0.07),
        rgba(217,119,6,0.07) 10px, rgba(217,119,6,0.14) 10px,
        rgba(217,119,6,0.14) 20px) !important; }
    .opblock.opblock-deprecated .opblock-summary-method {
      background: #8b8fa3 !important; }
    .opblock.opblock-deprecated .opblock-summary-path-description-wrapper::after {
      content: "DEPRECATED"; margin-left: 10px; padding: 1px 6px;
      border-radius: 3px; background: #d97706; color: #fff; font-size: 10px;
      font-weight: 700; letter-spacing: 0.5px; white-space: nowrap; }
    .sca-auth-grid { display: grid !important;
      grid-template-columns: auto auto; justify-content: end;
      align-items: center; column-gap: 0; row-gap: 6px; }
    .sca-auth-grid > .sca-remember { grid-column: 1; grid-row: 2;
      justify-self: center; margin: 0; }
    .sca-remember input { accent-color: #4F46E5; }
    #collapseButtonId { border-color: #4F46E5 !important; color: #4F46E5 !important; }
    #collapseButtonId:hover { background: #4F46E5 !important; color: #fff !important; }
    #${FILTER_ID} input[type=search]:focus { outline: 2px solid #C7D2FE; outline-offset: 0; }
    .sca-remember { display: inline-flex; align-items: center; gap: 4px;
      font-size: 12px; cursor: pointer; white-space: nowrap; }
    .sca-copy { margin: 0 0 0 8px !important; padding: 2px 8px; border: 1px solid #4F46E5;
      border-radius: 3px; background: #fff; color: #4F46E5; font-size: 11px;
      font-weight: 700; cursor: pointer; white-space: nowrap; }
    .sca-copy:hover { background: #4F46E5; color: #fff; }
    #${FILTER_ID} .sca-count { font-size: 13px; opacity: 0.7; }
  `;
  document.head.appendChild(style);
}

function matches(block, tagName, tokens) {
  const method = (
    block.querySelector(".opblock-summary-method")?.textContent ?? ""
  ).trim().toUpperCase();
  if (filter.methods.size > 0 && !filter.methods.has(method)) {
    return false;
  }
  if (tokens.length === 0) {
    return true;
  }
  const path =
    block.querySelector(".opblock-summary-path")?.getAttribute("data-path") ??
    block.querySelector(".opblock-summary-path")?.textContent ??
    "";
  const desc =
    block.querySelector(".opblock-summary-description")?.textContent ?? "";
  const hay = `${method} ${path} ${desc} ${tagName}`.toLowerCase();
  return tokens.every((t) => hay.includes(t));
}

function clearHidden() {
  for (const el of document.querySelectorAll("[data-sca-hidden]")) {
    el.removeAttribute("data-sca-hidden");
  }
}

function applyHidden(countEl) {
  const tokens = filter.query.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  let total = 0;
  for (const section of document.querySelectorAll(".opblock-tag-section")) {
    const tagName =
      section.querySelector("h3.opblock-tag")?.dataset.tag ?? "";
    let anyVisible = false;
    for (const block of section.querySelectorAll(".opblock")) {
      total++;
      const ok = matches(block, tagName, tokens);
      if (ok) {
        block.removeAttribute("data-sca-hidden");
        anyVisible = true;
        shown++;
      } else {
        block.setAttribute("data-sca-hidden", "");
      }
    }
    if (anyVisible) {
      section.removeAttribute("data-sca-hidden");
    } else {
      section.setAttribute("data-sca-hidden", "");
    }
  }
  countEl.textContent = `${shown} / ${total}`;
}

// Runs are queued so a new filter never starts while a previous one is still
// opening/restoring groups; superseded runs are skipped.
let filterQueue = Promise.resolve();

function applyFilter(countEl) {
  const run = ++filterRun;
  filterQueue = filterQueue.then(() => runFilter(countEl, run));
  return filterQueue;
}

async function runFilter(countEl, run) {
  if (run !== filterRun) {
    return;
  }
  const wantActive = filter.query.trim() !== "" || filter.methods.size > 0;

  if (!wantActive) {
    if (filter.active) {
      clearHidden();
      const stash = filter.stash;
      filter.stash = null;
      restoring = true;
      try {
        for (const h of document.querySelectorAll("h3.opblock-tag[data-tag]")) {
          const btn = h.querySelector(".expand-operation");
          const want = stash?.[h.dataset.tag];
          if (btn !== null && typeof want === "boolean" && isExpanded(btn) !== want) {
            btn.click();
          }
        }
        await sleep(RENDER_WAIT_MS);
      } finally {
        restoring = false;
        filter.active = false;
      }
      saveState();
    }
    countEl.textContent = "";
    return;
  }

  if (!filter.active) {
    filter.stash = snapshotState().tags;
    filter.active = true;
  }

  // Open every group so all operations are rendered.
  let opened = false;
  for (const btn of document.getElementsByClassName("expand-operation")) {
    if (!isExpanded(btn)) {
      btn.click();
      opened = true;
    }
  }
  if (opened) {
    await sleep(RENDER_WAIT_MS);
  }
  if (run !== filterRun) {
    return; // superseded by newer input
  }
  applyHidden(countEl);
}

function createFilterBar() {
  const bar = document.createElement("div");
  bar.id = FILTER_ID;

  const wrap = document.createElement("span");
  wrap.className = "sca-input-wrap";

  const input = document.createElement("input");
  input.type = "search";
  input.placeholder = "Filter endpoints (path, description, tag)…";
  wrap.appendChild(input);

  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "sca-clear";
  clear.textContent = "×";
  clear.title = "Clear filter";
  clear.hidden = true;
  wrap.appendChild(clear);
  bar.appendChild(wrap);

  const count = document.createElement("span");
  count.className = "sca-count";

  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => applyFilter(count), FILTER_DEBOUNCE_MS);
  };

  const clearText = () => {
    input.value = "";
    filter.query = "";
    clear.hidden = true;
    schedule();
    input.focus();
  };

  input.addEventListener("input", () => {
    filter.query = input.value;
    clear.hidden = input.value === "";
    schedule();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && input.value !== "") {
      clearText();
    }
  });
  clear.addEventListener("click", clearText);

  for (const m of FILTER_METHODS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "sca-method";
    chip.textContent = m;
    chip.dataset.method = m;
    chip.setAttribute("aria-pressed", "false");
    chip.addEventListener("click", () => {
      const on = !filter.methods.has(m);
      if (on) {
        filter.methods.add(m);
      } else {
        filter.methods.delete(m);
      }
      chip.setAttribute("aria-pressed", String(on));
      schedule();
    });
    bar.appendChild(chip);
  }

  bar.appendChild(count);
  bar.appendChild(createThemeToggle());
  return bar;
}

function mountFilterBar(bar) {
  const anchor =
    document.querySelector(".scheme-container") ??
    document.querySelector(".information-container");
  if (anchor === null) {
    return false;
  }
  anchor.after(bar);
  return true;
}

// ---- Copy URL / curl ------------------------------------------------------
// A "URL" and a "curl" button are added to every operation summary. Operations
// render lazily, so a MutationObserver keeps injecting into new ones. Path and
// query values the user already typed into an expanded operation are used.

const COPY_MARK = "data-sca-copy";
const BODY_METHODS = ["POST", "PUT", "PATCH", "DELETE"];

function getBaseUrl() {
  const server = document.querySelector(".servers select")?.value;
  try {
    return new URL(server || "/", location.origin).href.replace(/\/+$/, "");
  } catch {
    return location.origin;
  }
}

function buildRequest(block) {
  const method = (
    block.querySelector(".opblock-summary-method")?.textContent ?? "GET"
  ).trim().toUpperCase();
  let path =
    block.querySelector(".opblock-summary-path")?.getAttribute("data-path") ??
    block.querySelector(".opblock-summary-path")?.textContent ??
    "";
  path = path.trim();

  const query = new URLSearchParams();
  const headers = [];
  for (const row of block.querySelectorAll("tr[data-param-name]")) {
    const name = row.getAttribute("data-param-name");
    const where = row.getAttribute("data-param-in");
    const value = row.querySelector("input, select")?.value ?? "";
    if (value === "") {
      continue;
    }
    if (where === "path") {
      path = path.replace(`{${name}}`, encodeURIComponent(value));
    } else if (where === "query") {
      query.append(name, value);
    } else if (where === "header") {
      headers.push([name, value]);
    }
  }

  const qs = query.toString();
  const url = getBaseUrl() + path + (qs ? `?${qs}` : "");
  // Editable textarea after "Try it out"; read-only example block before it.
  const body =
    block.querySelector("textarea.body-param__text")?.value ??
    block.querySelector(".opblock-section-request-body pre")?.textContent ??
    "";
  return { method, url, headers, body };
}

const shellQuote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

function buildCurl({ method, url, headers, body }) {
  const parts = [`curl -X ${method} ${shellQuote(url)}`];
  parts.push(`-H ${shellQuote("accept: application/json")}`);
  for (const [k, v] of headers) {
    parts.push(`-H ${shellQuote(`${k}: ${v}`)}`);
  }
  if (BODY_METHODS.includes(method) && body.trim() !== "") {
    parts.push(`-H ${shellQuote("Content-Type: application/json")}`);
    parts.push(`-d ${shellQuote(body)}`);
  }
  return parts.join(" \\\n  ");
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

function makeCopyButton(label, title, build) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "sca-copy";
  b.textContent = label;
  b.title = title;
  b.addEventListener("click", async (e) => {
    e.stopPropagation(); // don't toggle the operation
    const block = b.closest(".opblock");
    const ok = block !== null && (await copyText(build(buildRequest(block))));
    b.textContent = ok ? "Copied!" : "Failed";
    setTimeout(() => (b.textContent = label), 1200);
  });
  return b;
}

function addCopyButtons() {
  for (const summary of document.querySelectorAll(
    `.opblock-summary:not([${COPY_MARK}])`
  )) {
    summary.setAttribute(COPY_MARK, "");
    const anchor = summary.querySelector(".authorization__btn");
    for (const b of [
      makeCopyButton("URL", "Copy full URL", (r) => r.url),
      makeCopyButton("curl", "Copy as curl command", buildCurl),
    ]) {
      summary.insertBefore(b, anchor);
    }
  }
}

// ---- JSON body helper (Format / Undo) -------------------------------------
// A toolbar is inserted before every editable request-body textarea (it only
// exists after "Try it out"). repairJson() lives in json-repair.js. The
// textarea is React-controlled, so values are set through the native setter
// and an "input" event.

const JSON_BAR_CLASS = "sca-json-bar";
const JSON_MARK = "data-sca-json";
const BODY_TEXTAREA = "textarea.body-param__text";
const undoStacks = new WeakMap(); // textarea -> previous values

function setTextareaValue(ta, value) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value"
  ).set;
  setter.call(ta, value);
  ta.dispatchEvent(new Event("input", { bubbles: true }));
}

function isJsonBody(ta) {
  const type = ta
    .closest(".opblock-section-request-body, .body-param")
    ?.querySelector("select")?.value;
  return type === undefined || /json/i.test(type);
}

function createJsonBar(ta) {
  const bar = document.createElement("div");
  bar.className = JSON_BAR_CLASS;

  const format = document.createElement("button");
  format.type = "button";
  format.textContent = "Format JSON";
  format.title = "Pretty-print and fix common mistakes (Ctrl+Shift+F)";

  const undo = document.createElement("button");
  undo.type = "button";
  undo.textContent = "Undo";
  undo.disabled = true;

  const note = document.createElement("span");
  note.className = "sca-json-note";

  const show = (text, kind = "") => {
    note.textContent = text;
    note.dataset.kind = kind;
  };
  const syncUndo = () => {
    undo.disabled = !(undoStacks.get(ta)?.length > 0);
  };

  const doFormat = () => {
    ta.classList.remove("sca-json-invalid");
    const before = ta.value;
    if (before.trim() === "") {
      show("Nothing to format.", "error");
      return;
    }
    const res = repairJson(before);
    if (!res.ok) {
      ta.classList.add("sca-json-invalid");
      show(
        `${res.message} (line ${res.line}, column ${res.column})`,
        "error"
      );
      ta.focus();
      ta.setSelectionRange(res.index, Math.min(res.index + 1, before.length));
      return;
    }
    if (res.text === before) {
      show("Already formatted.", "ok");
      return;
    }
    const stack = undoStacks.get(ta) ?? [];
    stack.push(before);
    undoStacks.set(ta, stack);
    setTextareaValue(ta, res.text);
    syncUndo();
    show(
      res.fixed.length > 0 ? `Formatted. Fixed: ${res.fixed.join(", ")}.` : "Formatted.",
      "ok"
    );
  };

  format.addEventListener("click", doFormat);
  undo.addEventListener("click", () => {
    const stack = undoStacks.get(ta);
    if (stack?.length) {
      ta.classList.remove("sca-json-invalid");
      setTextareaValue(ta, stack.pop());
      show("Restored the previous text.", "ok");
    }
    syncUndo();
  });
  ta.addEventListener("input", () => {
    ta.classList.remove("sca-json-invalid");
    if (note.dataset.kind === "error") {
      show("");
    }
  });
  ta.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "f") {
      e.preventDefault();
      doFormat();
    }
  });

  bar.append(format, undo, note);
  return bar;
}

function addJsonTools() {
  // Drop toolbars whose textarea React has since replaced (e.g. after Cancel).
  for (const bar of document.querySelectorAll(`.${JSON_BAR_CLASS}`)) {
    if (!bar.nextElementSibling?.matches(BODY_TEXTAREA)) {
      bar.remove();
    }
  }
  for (const ta of document.querySelectorAll(BODY_TEXTAREA)) {
    if (!ta.hasAttribute(JSON_MARK)) {
      ta.setAttribute(JSON_MARK, "");
      ta.before(createJsonBar(ta));
    }
    const bar = ta.previousElementSibling;
    if (bar?.classList.contains(JSON_BAR_CLASS)) {
      bar.hidden = !isJsonBody(ta);
    }
  }
}

function watchOperations() {
  let pending = false;
  new MutationObserver(() => {
    if (pending) {
      return;
    }
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      addCopyButtons();
      addJsonTools();
    });
  }).observe(document.body, { childList: true, subtree: true });
  addCopyButtons();
  addJsonTools();
}

// ---- Remember auth --------------------------------------------------------
// Opt-in checkbox next to the Authorize button. The authorized state (whatever
// the scheme: bearer, apiKey, basic, oauth) is read/applied through the page's
// `window.ui` via auth-bridge.js (MAIN world) and kept in localStorage in
// plain text, so it is off by default.

const AUTH_ENABLED_KEY = "swaggerCollapseAll:rememberAuth";
const AUTH_DATA_KEY = "swaggerCollapseAll:auth";
const BRIDGE_TIMEOUT_MS = 5000;

let rememberAuth = false;

function bridgeRequest(type, extra = {}) {
  return new Promise((resolve) => {
    const id = `${Date.now()}-${Math.random()}`;
    const done = (value) => {
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
      resolve(value);
    };
    const onMessage = (e) => {
      const d = e.data;
      if (e.source === window && d?.source === "sca-main" && d.id === id) {
        done(d);
      }
    };
    const timer = setTimeout(() => done(null), BRIDGE_TIMEOUT_MS);
    window.addEventListener("message", onMessage);
    window.postMessage({ source: "sca", type, id, ...extra }, location.origin);
  });
}

function storeAuth(json) {
  try {
    if (!json || json === "{}") {
      localStorage.removeItem(AUTH_DATA_KEY);
    } else {
      localStorage.setItem(AUTH_DATA_KEY, json);
    }
  } catch {
    // Best-effort.
  }
}

async function restoreAuth() {
  try {
    const json = localStorage.getItem(AUTH_DATA_KEY);
    if (json) {
      await bridgeRequest("setAuth", { authorized: json });
    }
  } catch {
    // Best-effort.
  }
}

function createRememberCheckbox() {
  const label = document.createElement("label");
  label.className = "sca-remember";
  label.title =
    "Keep the authorization in this site's localStorage (plain text) " +
    "and re-apply it after a reload";

  const box = document.createElement("input");
  box.type = "checkbox";
  box.checked = rememberAuth;
  label.append(box, " Remember auth");

  box.addEventListener("change", async () => {
    rememberAuth = box.checked;
    try {
      if (rememberAuth) {
        localStorage.setItem(AUTH_ENABLED_KEY, "1");
        const res = await bridgeRequest("getAuth");
        storeAuth(res?.authorized);
      } else {
        localStorage.removeItem(AUTH_ENABLED_KEY);
        localStorage.removeItem(AUTH_DATA_KEY);
      }
    } catch {
      // Best-effort.
    }
  });
  return label;
}

function watchAuth() {
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (
      rememberAuth &&
      e.source === window &&
      d?.source === "sca-main" &&
      d.type === "authChanged"
    ) {
      storeAuth(d.authorized);
    }
  });
}

async function init() {
  if (document.getElementById(BUTTON_ID) !== null) {
    return;
  }

  // Before the wait below, so a dark page doesn't flash white first.
  injectStyles();
  applyTheme(readTheme());

  if (!(await waitForOperations())) {
    return;
  }

  try {
    rememberAuth = localStorage.getItem(AUTH_ENABLED_KEY) === "1";
  } catch {
    rememberAuth = false;
  }

  const btn = createButton();
  mountButton(btn);
  // Two-column grid: [Authorize][Collapse] on row 1, checkbox under Authorize.
  btn.parentElement.classList.add("sca-auth-grid");
  btn.parentElement.appendChild(createRememberCheckbox());
  watchAuth();
  if (rememberAuth) {
    restoreAuth(); // not awaited: independent of the group state restore
  }

  await restoreState();
  setLabel(btn, getToggles().some(isExpanded));
  watchClicks();

  injectStyles();
  mountFilterBar(createFilterBar());
  watchOperations();
}

// The content script runs at document_idle, so "load" may already have fired.
if (document.readyState === "complete") {
  init();
} else {
  window.addEventListener("load", init);
}
