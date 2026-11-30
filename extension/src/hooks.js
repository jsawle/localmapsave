// ============================================================ Into MapMaker's own interface
// Where the extension's controls live (checked against the live app, 30 Nov 2026):
//  - MapMaker's Save panel (the toolbar's Save button, #MorePanel) holds Screenshot and Save map (ArcGIS Online). Two tiles
//    of the same kind are added beside them, Save to device and Open from device, with a line under them for Save a copy
//    and About. MapMaker rebuilds that panel each time it opens, so the tiles are added again whenever it appears.
//  - MapMaker's Add layer window (a Calcite dialog, #add-layer-dialog) gets a "My data (CSV)" button in the dialog's
//    documented header-actions-end slot.
//  - MapMaker's Map layers panel is the SDK's <arcgis-layer-list>: layers added from a spreadsheet get a Change style action
//    through its documented listItemCreatedFunction (MapMaker's own function still runs first).
// If MapMaker's toolbar isn't there at all, main.js shows a small toolbar of its own instead.

import { S, t } from "./strings.js";
import { state } from "./ctx.js";
import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";
import { PREVIEW_ID } from "./format.js";

export const HOOKS_VERSION = "1.0";
const LIGHT_CSS = `
.mmls-info{display:flex;flex-wrap:wrap;gap:4px 14px;justify-content:center;align-items:center;font-size:.85rem;color:#4a4a4a;padding:0 .5rem .75rem;text-align:center}
.mmls-info button{font:inherit;color:#00619b;background:none;border:none;padding:2px 4px;cursor:pointer;text-decoration:underline}
.mmls-info button:focus-visible,.export-type-option.mmls-tile:focus-visible{outline:2px solid #007ac2;outline-offset:2px}`;

/** MapMaker's own toolbar, in either of its layouts, or null. */
// The wide toolbar has a Save button (#MorePanel); the compact one (#toolbar-mobile) has Save under More tools. Both open
// the same Save panel, so either counts.
export const atlasToolbar = () => document.querySelector("#main-content > .toolbar #MorePanel, #main-content > .toolbar #toolbar-mobile");

/**
 * Watch the page and add the extension's controls to MapMaker's panels whenever they appear.
 * @param {object} h handlers: { save, saveCopy, open, addCsv, about, changeStyle(layer), version }
 */
export function startHooks(h) {
  const style = document.createElement("style"); style.id = "mmls-light-css"; style.textContent = LIGHT_CSS; document.head.appendChild(style);
  let queued = false;
  const run = () => { queued = false; try { savePanel(h); addLayerDialog(h); layerLists(h); } catch (e) { console.warn("[MapMaker Local Save] hook", e); } };
  const obs = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } });
  obs.observe(document.body, { childList: true, subtree: true });
  run();
  return { refresh: () => { const info = document.querySelector(".mmls-info"); if (info) info.replaceWith(infoLine(h)); } };
}

function tile(label, icon, color, onAct) {
  const o = document.createElement("div");
  o.className = "export-type-option mmls-tile"; o.tabIndex = 0; o.setAttribute("role", "button"); o.setAttribute("aria-label", label);
  o.innerHTML = `<div class="click-tile" style="background-color:${color}"><calcite-icon aria-hidden="true" scale="l" icon="${icon}"></calcite-icon></div><span></span>`;
  o.querySelector("span").textContent = label;
  o.addEventListener("click", onAct);
  o.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onAct(); } });
  return o;
}
function infoLine(h) {
  const d = document.createElement("div"); d.className = "mmls-info";
  if (state.fileName) {
    const s = document.createElement("span"); s.textContent = t("savingTo", { name: state.fileName });
    const b = document.createElement("button"); b.type = "button"; b.textContent = S.saveCopy; b.addEventListener("click", h.saveCopy);
    d.append(s, b);
  }
  const v = document.createElement("span"); v.textContent = t("pilotLine", { v: h.version });
  const a = document.createElement("button"); a.type = "button"; a.textContent = S.about; a.addEventListener("click", h.about);
  d.append(v, a);
  return d;
}
function savePanel(h) {
  const opts = document.querySelector(".more-panel-root .export-type-options");
  if (!opts || opts.querySelector(".mmls-tile")) return;
  if (state.disabled) return;
  opts.append(tile(S.saveToDevice, "save", "rgb(0, 97, 155)", h.save), tile(S.openFromDevice, "folder-open", "rgb(89, 89, 89)", h.open));
  opts.after(infoLine(h));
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
function layerLists(h) {
  for (const ll of document.querySelectorAll("arcgis-layer-list")) {
    if (ll.__mmls || state.disabled) continue;
    const orig = ll.listItemCreatedFunction;
    if (orig === undefined) continue;   // not ready yet
    const fn = (e) => {
      if (typeof orig === "function") orig(e);
      const L = e && e.item && e.item.layer;
      if (L && typeof L.id === "string" && L.id.startsWith(DATA_LAYER_PREFIX) && L.id !== PREVIEW_ID) {
        const mine = { title: S.changeStyle, icon: "palette", id: "mmls-style" };
        const existing = e.item.actionsSections && e.item.actionsSections.toArray ? e.item.actionsSections.toArray().map((s) => (s.toArray ? s.toArray() : s)) : [];
        e.item.actionsSections = existing.concat([[mine]]);
      }
    };
    ll.listItemCreatedFunction = fn;
    ll.addEventListener("arcgisTriggerAction", (ev) => { const d = ev.detail; if (d && d.action && d.action.id === "mmls-style" && d.item && d.item.layer) h.changeStyle(d.item.layer); });
    ll.__mmls = true;
  }
}
