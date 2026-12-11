// Shared by options.js (page) and background.js (service worker, importScripts).
// Turns what the user typed into a Chrome match pattern and derives the origin
// pattern used for the host permission request.

const PATTERN_RE = /^(\*|https?):\/\/(\*|(?:\*\.)?[A-Za-z0-9._-]+(?::(?:\d+|\*))?)(\/.*)?$/;

// "http://localhost:5001/docs/index.html?x=1" -> "http://localhost:5001/docs/index.html"
// "https://api.example.com"                   -> "https://api.example.com/*"
function toPattern(input) {
  const s = String(input ?? "").trim().replace(/[?#].*$/, "");
  if (s === "") {
    throw new Error("Enter an address.");
  }
  const m = s.match(PATTERN_RE);
  if (m === null) {
    throw new Error(
      "Use a full address with http:// or https://, e.g. http://localhost:5001/swagger/index.html"
    );
  }
  const [, scheme, host, path] = m;
  return `${scheme}://${host}${path ?? "/*"}`;
}

// "http://localhost:5001/docs/index.html" -> "http://localhost:5001/*"
function toOrigin(pattern) {
  const m = pattern.match(/^((?:\*|https?):\/\/[^/]+)\//);
  return m === null ? null : `${m[1]}/*`;
}

if (typeof module !== "undefined") {
  module.exports = { toPattern, toOrigin };
}
