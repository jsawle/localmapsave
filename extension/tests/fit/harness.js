// Fit check (Add data 0.6.1): the panel with a stand-in map in real Chrome, measured at MapMaker's layout on a 1080p screen.
// Harness: the Add data panel with a stand-in map, in a real browser, to measure whether it fits without scrolling.
import * as ctx from "../../src/ctx.js";
import * as dp from "../../src/data-panel.js";
import { EXAMPLE_CSV } from "../../src/core.js";
const mapEl = document.querySelector("arcgis-map");
mapEl.view = { type: "2d", ready: true, map: { findLayerById: () => null, layers: { toArray: () => [], indexOf: () => -1 }, add() {}, remove() {} }, goTo: async () => {} };
document.body.appendChild(ctx.host);
window.run = async (csv, style) => {
  dp.openAddData(() => {});
  if (csv !== null) await dp.addCsvFile({ name: "data.csv", size: 100, text: async () => csv || EXAMPLE_CSV });
  await new Promise((r) => setTimeout(r, 50));
  const P = ctx.root.querySelector("section.panel"), body = P.querySelector(".p-body");
  if (style) { const b = [...P.querySelectorAll(".style-card")].find((x) => x.textContent.includes(style)); if (b) b.click(); await new Promise((r) => setTimeout(r, 30)); }
  return { panel: Math.round(P.getBoundingClientRect().height), bodyScroll: body.scrollHeight, bodyClient: body.clientHeight, scrolls: body.scrollHeight > body.clientHeight + 1 };
};
