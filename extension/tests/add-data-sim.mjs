// A simulated page (jsdom): runs the Add data panel with no browser and no ArcGIS. The map is a stand-in, so the preview and
// adding to the map aren't tested here; what the panel shows and how it starts are. Run: npm run test:panel (en-US: add en-US).
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
const dom = new JSDOM(`<!doctype html><body><arcgis-map></arcgis-map></body>`, { pretendToBeVisual: true, url: "https://www.arcgis.com/apps/instant/atlas/index.html?appid=0cd1cdee853c413a84bfe4b9a6931f0d" });
const g = globalThis;
for (const k of ["window", "document", "HTMLElement", "customElements", "Event", "KeyboardEvent", "requestAnimationFrame", "MutationObserver", "getComputedStyle"]) g[k] = dom.window[k];
Object.defineProperty(g, "navigator", { value: { language: process.argv[2] || "en-GB", languages: [process.argv[2] || "en-GB"] }, configurable: true });
console.error = () => {};
const layers = [];
const mapEl = document.querySelector("arcgis-map");
mapEl.view = { type: "2d", ready: true, map: { findLayerById: () => null, layers: { toArray: () => layers, indexOf: () => -1 }, add: () => {}, remove: () => {} }, goTo: async () => {} };
Object.defineProperty(mapEl, "offsetParent", { get: () => document.body });
mapEl.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1600, bottom: 900, width: 1600, height: 900 });
const ext = new URL("../src/", import.meta.url).href;
const ctx = await import(ext + "ctx.js");
document.body.appendChild(ctx.host);
const dp = await import(ext + "data-panel.js");
const sr = ctx.root, P = () => sr.querySelector("section.panel"), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const vis = (el) => { for (let e = el; e && e !== P(); e = e.parentElement) if (e.hidden) return false; return true; };
const shown = (sel) => [...P().querySelectorAll(sel)].filter(vis);
const out = {};
let chose = 0;
dp.openAddData(() => chose++);
out.intro = { heading: P().querySelector("#dpH").textContent, needs: [...P().querySelectorAll(".needs li")].map((l) => l.textContent),
  buttons: shown("button").map((b) => b.textContent), focus: sr.activeElement && sr.activeElement.textContent };
P().querySelector('[data-act="choose"]').click(); out.intro.choseCalled = chose;

const file = (name, text) => ({ name, size: text.length, text: async () => text });
const { EXAMPLE_CSV } = await import(ext + "core.js");
await dp.addCsvFile(file("litter-survey-example.csv", EXAMPLE_CSV)); await wait(50);
const cards = () => shown(".style-card").map((b) => (b.disabled ? "[grey] " : b.getAttribute("aria-pressed") === "true" ? "[on] " : "") + b.querySelector(".s-name").textContent + " / " + b.querySelector(".s-what").textContent);
const sentences = () => shown(".fieldRows label").map((l) => l.textContent.replace(/\s+/g, " ").trim().slice(0, 60) + " => " + ((l.querySelector("select") || {}).value || (l.querySelector("input") || {}).checked));
const order = () => [...P().querySelector(".controls").children].filter(vis).map((e) => e.className || e.tagName.toLowerCase());
out.example = { heading: P().querySelector("#dpH").textContent, summary: P().querySelector(".summary").textContent, order: order(), cards: cards(), greyTitle: (shown(".style-card").find((b) => b.disabled) || {}).title,
  desc: P().querySelector(".styleDesc").textContent, sentences: sentences(), moreOpen: P().querySelector("details.more").open, cfg: P().querySelector(".cfg").textContent,
  swatchTitles: [...P().querySelectorAll(".swatch")].map((b) => b.title).join(","), swap: !!P().querySelector('[data-act="swap"]') };
// pick By size
shown(".style-card").find((b) => /size/i.test(b.querySelector(".s-name").textContent) && !/&/.test(b.textContent)).click(); await wait(10);
out.bySize = { cards: cards(), sentences: sentences(), cfg: P().querySelector(".cfg").textContent };
// pie
shown(".style-card").find((b) => /Pie/.test(b.textContent)).click(); await wait(10);
out.pie = { desc: P().querySelector(".styleDesc").textContent, cfg: P().querySelector(".cfg").textContent };
// names off
const nb = P().querySelector(".labelRow input[type=checkbox]"); nb.checked = false; nb.dispatchEvent(new Event("change")); await wait(10);
out.namesOff = { cfg: P().querySelector(".cfg").textContent, fromShown: vis(P().querySelector("#dpLabelFrom")) };

const wb = ['"Data Source","World Development Indicators",', '', '"Last Updated Date","2026-11-01",', '',
  'Country Name,Country Code,Population,GDP per person', 'Kenya,KEN,"55,100,586",N/A', 'Peru,PER,"34,352,719","7,125"', 'Japan,JPN,"124,516,650","33,834"', 'Chile,CHL,"19,629,590","15,355"'].join("\n");
dp.openAddData(() => {});
await dp.addCsvFile(file("API_pop.csv", wb)); await wait(50);
out.worldBank = { heading: P().querySelector("#dpH").textContent, summary: P().querySelector(".summary").textContent, country: P().querySelector(".countrySummary") && P().querySelector(".countrySummary").textContent, err: P().querySelector(".err").textContent, cards: cards(), sentences: sentences() };

dp.openAddData(() => {});
await dp.addCsvFile(file("bad.csv", "Name,Lat,Lon\nA,151.2,-33.9\nB,174.8,-41.3\n")); await wait(50);
out.swapped = { err: P().querySelector(".err").textContent, introShown: vis(P().querySelector(".intro")), heading: P().querySelector("#dpH").textContent };
if (process.argv.includes("--show")) console.log(JSON.stringify(out, null, 1));
const US = /en-US/.test(process.argv[2] || "");
assert.equal(out.intro.focus, "Choose a CSV file"); assert.equal(out.intro.choseCalled, 1);
assert.equal(out.example.heading, "Found 8 places"); assert.equal(out.example.summary, "", "nothing skipped, so no line under the heading");
assert.deepEqual(out.example.order, ["h3", "style-grid", "hint styleDesc", "fieldRows", "name sentence", "more", "cfg sr-only"], "style first, then columns, then name; nothing else to scroll past");
assert.equal(out.example.moreOpen, false); assert.equal(out.example.swap, false);
assert.ok(out.example.sentences[0].endsWith("=> Surface"), "colour by a column places share, not Site");
assert.ok(out.example.sentences.some((x) => /Show names on the map => true/.test(x)), "names on for a small file");
assert.ok(out.example.cards.every((c) => / \/ \S/.test(c)), "every card says what it shows");
assert.match(out.example.swatchTitles, /^Blue,Orange/);
assert.match(out.bySize.sentences[0], /^Make points bigger for more/);
assert.match(out.namesOff.cfg, /pie chart/); assert.doesNotMatch(out.namesOff.cfg, /Labels/); assert.equal(out.namesOff.fromShown, false);
assert.equal(out.worldBank.heading, "Found 4 places"); assert.match(out.worldBank.summary, /^Skipped 4 row\(s\) above the headings/);
assert.ok(out.worldBank.cards.includes("[grey] Pie charts / Needs 3 number columns"));
assert.ok(out.worldBank.cards.some((c) => c.startsWith("[on] By size")), "no colour-per-row start for country codes");
assert.match(out.swapped.err, /right way round/); assert.equal(out.swapped.introShown, true);
if (US) assert.match(out.example.cards.join(), /A color for each type/); else assert.match(out.example.cards.join(), /A colour for each type/);
console.log("Add data panel simulation passed (" + (US ? "en-US" : "en-GB") + ")");
