// Builds store packages from the sources in this folder. No dependencies.
//
//   node scripts/build.js
//
// Output (dist/ is git-ignored):
//   dist/chrome/   dist/specwise-chrome-<version>.zip    -> Chrome Web Store
//   dist/firefox/  dist/specwise-firefox-<version>.zip   -> addons.mozilla.org
//
// manifest.json is the Chrome manifest and the source of truth (it is also what
// "Load unpacked" uses). The Firefox manifest is derived from it below.

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

const FILES = [
  "content.js",
  "auth-bridge.js",
  "json-repair.js",
  "patterns.js",
  "background.js",
  "options.js",
  "options.html",
  "popup.html",
  "icons/icon-16.png",
  "icons/icon-32.png",
  "icons/icon-48.png",
  "icons/icon-128.png",
  "LICENSE",
];

const GECKO_ID = "specwise-ext@koxaa.github.io";
const GECKO_MIN_VERSION = "128.0"; // first Firefox with content script "world"

const chromeManifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8")
);

function firefoxManifest(src) {
  const m = JSON.parse(JSON.stringify(src));
  delete m.minimum_chrome_version;

  // Firefox has no service workers: use an event page. patterns.js must come
  // first because importScripts() does not exist there.
  m.background = { scripts: ["patterns.js", "background.js"] };

  // Firefox match patterns have no port part ("*:*" is Chrome-specific).
  for (const cs of m.content_scripts ?? []) {
    cs.matches = cs.matches.map((p) => p.replace("://*:*/", "://*/"));
  }

  m.browser_specific_settings = {
    gecko: {
      id: GECKO_ID,
      strict_min_version: GECKO_MIN_VERSION,
      data_collection_permissions: { required: ["none"] },
    },
  };
  return m;
}

// ---- minimal zip writer (deflate) ------------------------------------------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function writeZip(entries, outFile) {
  // Fixed timestamp (2020-01-01) so identical input gives an identical zip.
  const dosTime = 0;
  const dosDate = ((2020 - 1980) << 9) | (1 << 5) | 1;
  const parts = [];
  const central = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(deflated.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    parts.push(local, nameBuf, deflated);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4); // version made by
    cen.writeUInt16LE(20, 6); // version needed
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(8, 10);
    cen.writeUInt16LE(dosTime, 12);
    cen.writeUInt16LE(dosDate, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(deflated.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);

    offset += local.length + nameBuf.length + deflated.length;
  }

  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);

  fs.writeFileSync(outFile, Buffer.concat([...parts, centralBuf, end]));
}

// ---- build ------------------------------------------------------------------

function build(target, manifest) {
  const dir = path.join(DIST, target);
  fs.rmSync(dir, { recursive: true, force: true });

  const entries = [
    {
      name: "manifest.json",
      data: Buffer.from(JSON.stringify(manifest, null, 2) + "\n"),
    },
  ];
  for (const rel of FILES) {
    entries.push({ name: rel, data: fs.readFileSync(path.join(ROOT, rel)) });
  }

  for (const { name, data } of entries) {
    const dest = path.join(dir, name);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
  }

  const zip = path.join(DIST, `specwise-${target}-${manifest.version}.zip`);
  writeZip(entries, zip);
  console.log(`${target}: ${entries.length} files -> ${path.relative(ROOT, zip)}`);
}

fs.mkdirSync(DIST, { recursive: true });
build("chrome", chromeManifest);
build("firefox", firefoxManifest(chromeManifest));
