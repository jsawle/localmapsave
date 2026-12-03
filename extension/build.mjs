// npm run build    ->  dist/mapmaker-adddata.js (one classic script the browser loads into the MapMaker page)
// npm run package  ->  also packages/ (not kept in git):
//   mapmaker-add-data-chromium-v<version>.zip  for Chrome (Chrome Web Store) and Edge (Microsoft Edge Add-ons):
//                                               the same package works in both
//   mapmaker-add-data-safari-v<version>.zip    the same files with a Safari manifest, for Apple's packager
//                                               (Xcode's safari-web-extension-converter, or App Store Connect). See SAFARI.md.
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
await build({ entryPoints: ["src/main.js"], bundle: true, format: "iife", target: ["chrome111", "edge111", "safari18"], outfile: "dist/mapmaker-adddata.js",
  minifyWhitespace: true, minifySyntax: true, legalComments: "none", banner: { js: `/* MapMaker Add Data (pilot) ${manifest.version} — built from src/ and vendor/atlaslab/ */` } });
console.log("built dist/mapmaker-adddata.js");

// The bundle must stay free of code a store reviewer or a school's IT team would query: nothing evaluated from text,
// no remote script, no storage, no tracking.
const code = readFileSync("dist/mapmaker-adddata.js", "utf8");
const banned = [/\beval\s*\(/, /new Function\s*\(/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /navigator\.sendBeacon/, /importScripts/, /<script/i];
const hits = banned.filter((re) => re.test(code));
if (hits.length) { console.error("The bundle contains code it shouldn't:", hits.map(String).join(", ")); process.exit(1); }

if (process.argv.includes("--package")) {
  const v = manifest.version;
  rmSync("packages", { recursive: true, force: true }); mkdirSync("packages");
  const stage = (dir, mf) => {
    rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    writeFileSync(dir + "/manifest.json", JSON.stringify(mf, null, 2) + "\n");
    cpSync("dist", dir + "/dist", { recursive: true }); cpSync("icons", dir + "/icons", { recursive: true });
    for (const f of ["PRIVACY.md", "LICENSE"]) if (existsSync(f)) cpSync(f, dir + "/" + f);
  };
  // Chrome and Edge: the manifest as it is
  stage("packages/chromium", manifest);
  // Safari: no Chrome-only key; the Safari version that runs scripts in the page's own world (WebKit added it in 2024)
  const safari = { ...manifest }; delete safari.minimum_chrome_version;
  safari.browser_specific_settings = { safari: { strict_min_version: "18.0" } };
  stage("packages/safari", safari);
  for (const [dir, name] of [["chromium", `mapmaker-add-data-chromium-v${v}.zip`], ["safari", `mapmaker-add-data-safari-v${v}.zip`]]) {
    execFileSync("zip", ["-qr", "../" + name, "."], { cwd: "packages/" + dir });
    console.log("packaged packages/" + name);
  }
}
