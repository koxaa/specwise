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

async function init() {
  if (document.getElementById(BUTTON_ID) !== null) {
    return;
  }

  if (!(await waitForOperations())) {
    return;
  }

  mountButton(createButton());
}

// The content script runs at document_idle, so "load" may already have fired.
if (document.readyState === "complete") {
  init();
} else {
  window.addEventListener("load", init);
}
