// Runs in the page's own JS world ("world": "MAIN" in manifest.json) because the
// Swagger UI instance (`window.ui`) is invisible to the isolated content script.
// Talks to content.js over window.postMessage:
//   sca -> getAuth / setAuth      sca-main -> auth / authApplied / authChanged
(function () {
  const POLL_MS = 300;
  const POLL_TIMEOUT_MS = 30000;

  const post = (msg) =>
    window.postMessage({ source: "sca-main", ...msg }, location.origin);

  const serialize = () => {
    try {
      return JSON.stringify(window.ui.authSelectors.authorized().toJS());
    } catch {
      return "{}";
    }
  };

  function applyAuth(json) {
    const obj = JSON.parse(json);
    for (const [name, entry] of Object.entries(obj)) {
      window.ui.authActions.authorize({ [name]: entry });
    }
  }

  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.source !== "sca" || !window.ui) {
      return;
    }
    if (d.type === "getAuth") {
      post({ type: "auth", id: d.id, authorized: serialize() });
    } else if (d.type === "setAuth") {
      try {
        applyAuth(d.authorized);
      } catch (err) {
        console.error("SwaggerCollapseAll: could not restore auth", err);
      }
      post({ type: "authApplied", id: d.id });
    }
  });

  const start = Date.now();
  const timer = setInterval(() => {
    const ui = window.ui;
    if (ui?.getStore && ui.authSelectors) {
      clearInterval(timer);
      let last = serialize(); // baseline: only report later changes
      ui.getStore().subscribe(() => {
        const now = serialize();
        if (now !== last) {
          last = now;
          post({ type: "authChanged", authorized: now });
        }
      });
    } else if (Date.now() - start > POLL_TIMEOUT_MS) {
      clearInterval(timer);
    }
  }, POLL_MS);
})();
