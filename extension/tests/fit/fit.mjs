import { chromium } from "playwright-core";
import { buildSync } from "esbuild";
import { fileURLToPath } from "node:url";
// Needs Chrome (CHROME=/path/to/chrome, default /usr/bin/google-chrome) and playwright-core (npm i --no-save playwright-core).
const here = fileURLToPath(new URL(".", import.meta.url));
buildSync({ entryPoints: [here + "harness.js"], bundle: true, outfile: here + "../../node_modules/.fit/bundle.js", logLevel: "error" });
let failed = 0;
const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const sizes = [["Your screen (1080p)", 1897, 1023], ["Chromebook 1366x768", 1366, 683]];
const san = "Name,Latitude,Longitude,Fast Food wrappers,Cans,Bottles\n" + Array.from({ length: 15 }, (_, i) => `P${i},32.71${i},-117.16${i},${i},${i + 2},${i * 2}`).join("\n");
const cases = [["first step", null], ["example file", ""], ["San Diego-like file, By size", san, "By size"], ["example, Pie charts", "", "Pie charts"]];
for (const [label, w, h] of sizes) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on("pageerror", (e) => console.log("ERR", e.message)); await p.goto("file://" + here + "page.html");
  for (const [name, csv, style] of cases) {
    const r = await p.evaluate(([c, s]) => window.run(c, s), [csv, style]);
    console.log(label.padEnd(22), name.padEnd(30), r.scrolls ? "scrolls (" + r.bodyScroll + " of " + r.bodyClient + " px)" : "fits (" + r.bodyScroll + " of " + r.bodyClient + " px)");
    if (w > 1800 && r.scrolls) failed++;
  }
}
await b.close();
if (failed) { console.error(failed + " case(s) scroll at 1080p"); process.exit(1); }
console.log("Fit check passed at 1080p (a 1366x768 Chromebook still scrolls)");
