// Inline the static assets imported by worker.js into worker.bundle.js.
// The live deployment uploads this single-file bundle.
import { readFile, writeFile } from "node:fs/promises";

const assets = {
  INDEX_HTML: "index.html",
  ADMIN_HTML: "admin.html",
  STYLES_CSS: "styles.css",
  SITE_JS: "site.js",
  ADMIN_JS: "admin.js",
  ICON_SVG: "icon.svg",
  GUIDE_NJ_NY_HTML: "guide-nj-ny.html",
  GUIDE_F150_HTML: "guide-f150.html",
  GUIDE_SUVS_HTML: "guide-suvs.html",
};

// Binary assets are embedded as base64 strings and decoded by the Worker when served.
const binaryAssets = {
  OG_CARD_PNG_B64: "og-card.png",
};

const source = await readFile(new URL("../worker.js", import.meta.url), "utf8");
const lines = source.split("\n");
const out = [];
const seen = new Set();
let droppingBlankAfterImports = false;

for (const line of lines) {
  const match = line.match(/^import (\w+) from "\.\/([^"]+)";$/);
  if (!match) {
    // The deployed bundle has no blank line between the inlined assets and the Worker logic.
    if (droppingBlankAfterImports && line === "") {
      droppingBlankAfterImports = false;
      continue;
    }
    droppingBlankAfterImports = false;
    out.push(line);
    continue;
  }
  const [, name, file] = match;
  if (binaryAssets[name] === file) {
    const bytes = await readFile(new URL("../" + file, import.meta.url));
    out.push("const " + name + " = " + JSON.stringify(bytes.toString("base64")) + ";");
  } else {
    if (assets[name] !== file) {
      throw new Error("Unexpected asset import: " + line);
    }
    const contents = await readFile(new URL("../" + file, import.meta.url), "utf8");
    out.push("const " + name + " = " + JSON.stringify(contents) + ";");
  }
  seen.add(name);
  droppingBlankAfterImports = true;
}

for (const name of [...Object.keys(assets), ...Object.keys(binaryAssets)]) {
  if (!seen.has(name)) throw new Error("Missing import for " + name);
}

const bundle = out.join("\n");
if (/^import\s/m.test(bundle)) throw new Error("Bundle still contains an import statement");
await writeFile(new URL("../worker.bundle.js", import.meta.url), bundle);
console.log("wrote worker.bundle.js (" + Buffer.byteLength(bundle) + " bytes)");
