// Tolerant JSON parser + pretty printer used by the "Format" button.
// Pure (no DOM), so it can be unit-tested in node.
//
// repairJson(text) -> { ok: true, text, fixed: string[] }
//                   | { ok: false, message, index, line, column }
//
// Accepts and fixes: comments, trailing commas, missing commas, single / smart
// quotes, unquoted keys, True/False/None/undefined, +1 / .5 / 5. numbers, raw
// tabs inside strings. Keeps key order and the exact digits of numbers
// (no JS number round-trip, so 12345678901234567890 survives).

const OPEN_QUOTES = { '"': ['"'], "'": ["'"], "“": ["”", "“", '"'], "‘": ["’", "‘", "'"] };
const LITERALS = {
  true: "true", false: "false", null: "null",
  none: "null", undefined: "null",
};
const STRICT_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
const LOOSE_NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;

class ParseError extends Error {
  constructor(message, index) {
    super(message);
    this.index = index;
  }
}

function repairJson(input) {
  const src = String(input).replace(/^﻿/, "");
  const fixed = new Set();
  let i = 0;

  const fail = (message, at = i) => {
    throw new ParseError(message, at);
  };

  function skipWs() {
    for (;;) {
      while (i < src.length && /\s/.test(src[i])) i++;
      if (src.startsWith("//", i)) {
        fixed.add("removed comments");
        while (i < src.length && src[i] !== "\n") i++;
      } else if (src.startsWith("/*", i)) {
        const end = src.indexOf("*/", i + 2);
        if (end < 0) fail("Unterminated /* comment");
        fixed.add("removed comments");
        i = end + 2;
      } else {
        return;
      }
    }
  }

  function parseString() {
    const open = src[i];
    const closers = OPEN_QUOTES[open];
    const start = i;
    if (open !== '"') fixed.add("converted quotes to double quotes");
    i++;
    let out = "";
    while (i < src.length) {
      const c = src[i];
      if (closers.includes(c)) {
        i++;
        return `"${out}"`;
      }
      if (c === "\\") {
        const n = src[i + 1];
        if (n === undefined) break;
        out += n === "'" ? "'" : c + n;
        i += 2;
      } else if (c === '"') {
        out += '\\"'; // raw " inside a '...' or “...” string
        i++;
      } else if (c === "\t") {
        fixed.add("escaped tab characters");
        out += "\\t";
        i++;
      } else if (c === "\n" || c === "\r") {
        fail("Unterminated string (line break inside quotes)", start);
      } else {
        out += c;
        i++;
      }
    }
    return fail("Unterminated string", start);
  }

  function parseKey() {
    const c = src[i];
    if (c in OPEN_QUOTES) return parseString();
    const m = /^[A-Za-z_$][\w$-]*/.exec(src.slice(i));
    if (m) {
      fixed.add("quoted keys");
      i += m[0].length;
      return `"${m[0]}"`;
    }
    const n = /^\d+/.exec(src.slice(i));
    if (n) {
      fixed.add("quoted keys");
      i += n[0].length;
      return `"${n[0]}"`;
    }
    return fail("Expected a property name");
  }

  function startsValue(c) {
    return c !== undefined && (c in OPEN_QUOTES || /[\w{[+\-.]/.test(c));
  }

  function parseNumberOrWord() {
    const word = /^[A-Za-z_$][\w$]*/.exec(src.slice(i));
    if (word) {
      const w = word[0];
      const lit = LITERALS[w.toLowerCase()];
      if (lit === undefined) {
        return fail(`Unexpected word "${w}"`);
      }
      if (w !== lit) fixed.add("fixed true/false/null spelling");
      i += w.length;
      return lit;
    }
    const m = LOOSE_NUMBER.exec(src.slice(i));
    if (!m) return fail(`Unexpected character "${src[i]}"`);
    let raw = m[0];
    i += raw.length;
    if (!STRICT_NUMBER.test(raw)) {
      fixed.add("normalized numbers");
      raw = raw.replace(/^\+/, "");
      raw = raw.replace(/^(-?)\./, "$10.").replace(/\.($|[eE])/, ".0$1");
      if (!STRICT_NUMBER.test(raw)) {
        return fail(`Invalid number "${m[0]}"`, i - m[0].length);
      }
    }
    return raw;
  }

  // Returns a node: string (scalar JSON text) | {a: [...]} | {o: [[k, v]...]}
  function parseValue() {
    skipWs();
    const c = src[i];
    if (c === undefined) return fail("Unexpected end of input");
    if (c === "{") return parseObject();
    if (c === "[") return parseArray();
    if (c in OPEN_QUOTES) return parseString();
    return parseNumberOrWord();
  }

  function afterItem(close, kind) {
    skipWs();
    if (src[i] === ",") {
      i++;
      skipWs();
      if (src[i] === close) fixed.add("removed trailing comma");
      return;
    }
    if (src[i] === close) return;
    if (startsValue(src[i])) {
      fixed.add("added missing comma");
      return;
    }
    if (src[i] === undefined) fail(`Unexpected end of input: unclosed ${kind}`);
    fail(`Expected "," or "${close}" but found "${src[i]}"`);
  }

  function parseObject() {
    const open = i;
    i++;
    const entries = [];
    for (;;) {
      skipWs();
      if (src[i] === "}") {
        i++;
        return { o: entries };
      }
      if (src[i] === undefined) fail("Unexpected end of input: unclosed {", open);
      const key = parseKey();
      skipWs();
      if (src[i] !== ":") fail(`Expected ":" after property name`);
      i++;
      entries.push([key, parseValue()]);
      afterItem("}", "{");
    }
  }

  function parseArray() {
    const open = i;
    i++;
    const items = [];
    for (;;) {
      skipWs();
      if (src[i] === "]") {
        i++;
        return { a: items };
      }
      if (src[i] === undefined) fail("Unexpected end of input: unclosed [", open);
      items.push(parseValue());
      afterItem("]", "[");
    }
  }

  function print(node, depth) {
    if (typeof node === "string") return node;
    const pad = "  ".repeat(depth + 1);
    const end = "  ".repeat(depth);
    if (node.a) {
      if (node.a.length === 0) return "[]";
      return `[\n${node.a.map((v) => pad + print(v, depth + 1)).join(",\n")}\n${end}]`;
    }
    if (node.o.length === 0) return "{}";
    return `{\n${node.o
      .map(([k, v]) => `${pad}${k}: ${print(v, depth + 1)}`)
      .join(",\n")}\n${end}}`;
  }

  try {
    const tree = parseValue();
    skipWs();
    if (i < src.length) fail("Unexpected text after the end of the JSON");
    return { ok: true, text: print(tree, 0), fixed: [...fixed] };
  } catch (e) {
    if (!(e instanceof ParseError)) throw e;
    const before = src.slice(0, e.index);
    const line = before.split("\n").length;
    const column = e.index - (before.lastIndexOf("\n") + 1) + 1;
    return { ok: false, message: e.message, index: e.index, line, column };
  }
}

if (typeof module !== "undefined") {
  module.exports = { repairJson };
}
