// ============================================================ Into MapMaker's own interface
// Where the extension's controls live (checked against the live app, 30 Nov and 3 Dec 2026):
//  - MapMaker's Add layer window (a Calcite dialog, #add-layer-dialog) gets a "My data (CSV)" button in the dialog's
//    documented header-actions-end slot.
//  - MapMaker's Map layers panel is the SDK's <arcgis-layer-list>. Through its documented listItemCreatedFunction
//    (MapMaker's own function still runs first) layers get actions: Change style for a layer added from a spreadsheet,
//    and Filter for any feature layer (it reads "Filter (on)" while the layer is filtered).
// 0.4.0: the extension no longer adds Save to device and Open from device to MapMaker's Save panel.
// If MapMaker's toolbar isn't there at all, main.js shows a small toolbar of its own instead.

import { S } from "./strings.js";
import { state } from "./ctx.js";
import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";
import { PREVIEW_ID } from "./core.js";
import { filterable, hasFilter } from "./filter-panel.js";

export const HOOKS_VERSION = "2.0";   // 2.0: Filter action on feature layers; Save panel tiles removed. 1.0: Save panel, Add layer window, Change style

/** MapMaker's own toolbar, in either of its layouts, or null. */
export const atlasToolbar = () => document.querySelector("#main-content > .toolbar #MorePanel, #main-content > .toolbar #toolbar-mobile, #main-content > .toolbar");

/**
 * Watch the page and add the extension's controls to MapMaker's panels whenever they appear.
 * @param {object} h handlers: { addCsv, changeStyle(layer), filter(layer) }
 */
export function startHooks(h) {
  let queued = false;
  const run = () => { queued = false; try { addLayerDialog(h); layerLists(h); } catch (e) { console.warn("[MapMaker Add Data] hook", e); } };
  const obs = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } });
  obs.observe(document.body, { childList: true, subtree: true });
  run();
}

function addLayerDialog(h) {
  const d = document.getElementById("add-layer-dialog");
  if (!d || d.querySelector(".mmls-mydata") || state.disabled) return;
  const b = document.createElement("calcite-button");
  b.className = "mmls-mydata"; b.setAttribute("slot", "header-actions-end"); b.setAttribute("icon-start", "upload");
  b.setAttribute("kind", "brand"); b.setAttribute("appearance", "outline"); b.setAttribute("scale", "m");
  b.setAttribute("title", S.myDataTitle); b.setAttribute("label", S.myDataTitle);
  b.textContent = S.myData;
  b.addEventListener("click", () => { d.open = false; h.addCsv(); });
  d.appendChild(b);
}

const isData = (L) => typeof L.id === "string" && L.id.startsWith(DATA_LAYER_PREFIX) && L.id !== PREVIEW_ID;
const filterTitle = (L) => (hasFilter(L) ? S.filterOn : S.filter);
function layerLists(h) {
  for (const ll of document.querySelectorAll("arcgis-layer-list")) {
    if (ll.__mmls || state.disabled) continue;
    const orig = ll.listItemCreatedFunction;
    if (orig === undefined) continue;   // not ready yet
    const fn = (e) => {
      if (typeof orig === "function") orig(e);
      const item = e && e.item, L = item && item.layer;
      if (!L || L.id === PREVIEW_ID) return;
      const mine = [];
      if (isData(L)) mine.push({ title: S.changeStyle, icon: "palette", id: "mmls-style" });
      if (filterable(L)) mine.push({ title: filterTitle(L), icon: "filter", id: "mmls-filter" });
      if (!mine.length) return;
      const existing = item.actionsSections && item.actionsSections.toArray ? item.actionsSections.toArray().map((s) => (s.toArray ? s.toArray() : s)) : [];
      item.actionsSections = existing.concat([mine]);
      // "Filter (on)" while the layer is filtered: the action is found again after the list has made it
      L.__mmlsOnFilter = () => {
        try { item.actionsSections.forEach((s) => s.forEach((a) => { if (a.id === "mmls-filter") a.title = filterTitle(L); })); } catch (err) { /* the item has gone */ }
      };
    };
    ll.listItemCreatedFunction = fn;
    ll.addEventListener("arcgisTriggerAction", (ev) => {
      const d = ev.detail, id = d && d.action && d.action.id, L = d && d.item && d.item.layer;
      if (!L) return;
      if (id === "mmls-style") h.changeStyle(L);
      else if (id === "mmls-filter") h.filter(L);
    });
    ll.__mmls = true;
  }
}
