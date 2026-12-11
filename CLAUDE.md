# SwaggerCollapseAll

Chrome extension (Manifest V3) that adds a "Collapse / Expand" toggle button to Swagger UI pages, which collapses or expands all operations and the Models section in one click.

## Structure

- `manifest.json` — MV3 manifest, v1.0.0. No background worker, popup, permissions or icons. A single content script is injected on `http(s)://*:*/swagger/index.html`.
- `content.js` — the entire logic. No build step, no dependencies, no tests.

## How content.js works

1. On `window.onload` it polls (every 800 ms, no timeout) until `.expand-operation` elements appear (Swagger UI renders asynchronously).
2. Grabs the Models toggle (`.models-control`).
3. Creates a `<button class="btn" id="collapseButtonId">` and mounts it using a fallback chain: `.auth-wrapper` → `section.schemes` → `.scheme-container` → `div > .information-container`, creating the missing wrapper elements as needed.
4. On click it flips the `expanded` flag (initial value `true`) and clicks every operation button and the models button whose `ariaExpanded` differs from the target state.

## Known issues / TODO

- Label bug in `toggleExpandOnClick`: missing `else`, so the button always ends up reading "Expand".
- `expand_buttons` is captured once; operations added later (re-render, filter, tag expanded) are not included. `HTMLCollection` is live, but the Models button is a single captured node.
- `modelsButton` is not null-checked (throws if the Models section is absent).
- Assumes the initial state is "expanded", which is not true when Swagger's `docExpansion` is `none`/`list`. Better to derive state from the DOM.
- `document.createElement("div", (opt) => ...)` passes a callback as the options argument; it's meaningless and should be removed.
- Heavy `console.log` debugging left in.
- URL match only covers `/swagger/index.html` (no custom paths, no `/swagger-ui/`, no `file://`).
- `window.onload` assignment may overwrite page handlers; prefer `addEventListener` or `run_at: document_idle`.
- Manifest lacks `description` and `icons`.

## Development

No tooling. To run: open `chrome://extensions`, enable Developer mode, "Load unpacked", select this folder. After edits press reload on the extension card and refresh the Swagger page. Test against any Swagger UI served at `/swagger/index.html` (e.g. an ASP.NET Core Swashbuckle app on localhost).

## Conventions

- Plain JavaScript, 2-space indent, double quotes, semicolons (as in existing code).
- Keep it dependency-free unless there is a strong reason.
