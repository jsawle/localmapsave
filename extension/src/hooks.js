// ============================================================ Into the Atlas app's own interface
// Where AtlasTools' controls go (3.0, after the persona review of Dec 2026, which found the old funnel icon and "…" menu
// hard to find):
//  - Map layers panel (the SDK's <arcgis-layer-list>, through its documented listItemCreatedFunction; the app's own
//    function still runs first): each layer gets an AtlasTools group at the end of the app's own row of layer icons,
//    after a thin | line, with a small "AtlasTools" label above: "Show only" (any feature layer) and "Change style" (a
//    layer added from a spreadsheet). Both always visible, with words, so they are found, and clearly not the app's own.
//    If the app's row of icons can't be reached (it isn't an element the extension can add to), the buttons go where they
//    were before: as the layer's own actions (one icon, or a "…" menu for two).
//  - Bottom toolbar: an AtlasTools group after the app's last button, after a | line, with an "Add data" button.
//  - Add layer window (#add-layer-dialog): a "My data (CSV)" button in the dialog's header-actions-end slot, as before.
// NOT YET CHECKED LIVE (3 Dec 2026, no browser): how Atlas builds the row of layer icons and the toolbar. The code only
// adds to them when it finds what it expects, and otherwise falls back.
// If the app's toolbar isn't there at all, main.js shows a small toolbar of its own instead.

import { S, t } from "./strings.js";
import { state } from "./ctx.js";
import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";
import { PREVIEW_ID } from "./core.js";
import { filterable, hasFilter } from "./filter-panel.js";

export const HOOKS_VERSION = "4.1";   // 4.1: the buttons show only while the layer is turned on. 4.0: Show only and Change style at the end of the layer's own row of tools, after Remove. 3.1: no Add data button by the toolbar (it took space from Atlas, and Add layer → My data (CSV) and dropping a file already add data). 3.0: AtlasTools group in the layer icon row and the toolbar, with words; actions only as a fallback. 2.0: Filter action. 1.0: Save panel, Add layer window, Change style

/** The app's own toolbar, in either of its layouts, or null. */
export const atlasToolbar = () => document.querySelector("#main-content > .toolbar #MorePanel, #main-content > .toolbar #toolbar-mobile, #main-content > .toolbar");

/**
 * Watch the page and add the extension's controls to the app's panels whenever they appear.
 * @param {object} h handlers: { addCsv, changeStyle(layer), filter(layer) }
 */
export function startHooks(h) {
  let queued = false;
  const run = () => { queued = false; try { addLayerDialog(h); layerLists(h); } catch (e) { console.warn("[AtlasTools] hook", e); } };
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

// ---------------------------------------------------------------- an AtlasTools group: | line, small label, buttons
// Built in the app's own page (not the extension's shadow root), so it is styled inline.
function group(label, ariaLabel) {
  const g = document.createElement("div");
  g.className = "atlastools-group";
  g.setAttribute("role", "group"); g.setAttribute("aria-label", ariaLabel);
  g.style.cssText = "display:inline-flex;flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:2px;margin-left:8px;padding-left:8px;border-left:1px solid #8f8f8f;vertical-align:bottom;";
  const cap = document.createElement("span");
  cap.textContent = label; cap.setAttribute("aria-hidden", "true");
  cap.style.cssText = "font-size:11px;font-weight:600;color:#4a4a4a;line-height:1.2;";
  const row = document.createElement("div");
  row.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;";
  g.append(cap, row);
  return { g, row };
}
const setLabel = (b, text, label) => {
  if (b.tagName === "CALCITE-ACTION") { b.setAttribute("text", text); b.setAttribute("label", label); b.setAttribute("title", label); }
  else { b.textContent = text; b.setAttribute("aria-label", label); b.title = label; }
};

// ---------------------------------------------------------------- Map layers: … Remove | Show only · Change style
const isData = (L) => typeof L.id === "string" && L.id.startsWith(DATA_LAYER_PREFIX) && L.id !== PREVIEW_ID;
const showText = (L) => (hasFilter(L) ? S.showOnlyOn : S.showOnly);
const showTip = (L) => t(hasFilter(L) ? "showOnlyTipOn" : "showOnlyTip", { layer: L.title || "" });
// The element holding a layer's tools (its list item panel), if it is one the extension can add to.
function panelOf(item) {
  const c = item && item.panel && item.panel.content;
  if (c instanceof HTMLElement) return c;
  if (Array.isArray(c)) return c.find((x) => x instanceof HTMLElement) || null;
  return null;
}
// The app's own row of icon buttons for the layer (Zoom to … Remove), checked in MapMaker 3 Dec 2026: div.layer-tools
// in the panel's content, with transparent neutral calcite-buttons of class layer-tool.
const toolsRowOf = (item) => { const p = panelOf(item); return p && p.querySelector(".layer-tools"); };
const rowTip = (text) => S.toolbarGroup + ": " + text;   // "AtlasTools: Show only some of Trees (filter)"
// A button like the app's own in that row, with its words when it has any (Show only).
function rowButton(icon, text, label, onClick) {
  let b;
  if (window.customElements && customElements.get("calcite-button")) {
    b = document.createElement("calcite-button");
    for (const [k, v] of Object.entries({ appearance: "transparent", kind: "neutral", "icon-start": icon, label, title: label, scale: "m", type: "button" })) b.setAttribute(k, v);
    b.className = "layer-tool atlastools-tool";
    if (text) b.textContent = text;
  } else {
    b = document.createElement("button"); b.type = "button"; b.className = "atlastools-tool"; b.textContent = text || label;
    b.setAttribute("aria-label", label); b.title = label;
    b.style.cssText = "font:inherit;font-size:14px;min-height:32px;padding:4px 8px;border:0;background:transparent;color:#151515;cursor:pointer;vertical-align:middle;";
  }
  b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
  return b;
}
/**
 * AtlasTools' buttons at the end of the layer's own row of tools, after Remove (HOOKS 4.0, Jason 3 Dec 2026): a thin line,
 * then Show only (with its words) and, for a spreadsheet layer, Change style (an icon, as the app's own). Their tooltips
 * say AtlasTools. Where the row isn't there, the buttons go under it in an AtlasTools group, as before.
 */
function addGroupTo(item, L, h) {
  const panel = panelOf(item);
  if (!panel) return false;
  const els = [];
  const line = document.createElement("span");
  line.className = "atlastools-line"; line.setAttribute("aria-hidden", "true");
  line.style.cssText = "display:inline-block;width:1px;height:20px;background:#8f8f8f;margin:0 6px;vertical-align:middle;";
  els.push(line);
  if (filterable(L)) {
    const show = rowButton("filter", S.showOnly, rowTip(showTip(L)), () => h.filter(L));
    // While the layer is filtered: the app's blue, and the tooltip says so. The words stay "Show only": "Show only (on)"
    // was too wide for the row (checked in MapMaker, 3 Dec 2026).
    const mark = () => {
      const on = hasFilter(L), tip = rowTip(showTip(L));
      if (show.tagName === "CALCITE-BUTTON") { show.setAttribute("kind", on ? "brand" : "neutral"); show.setAttribute("label", tip); show.setAttribute("title", tip); }
      else { setLabel(show, on ? S.showOnlyOn : S.showOnly, tip); }
    };
    mark(); els.push(show);
    L.__mmlsOnFilter = mark;
  }
  if (isData(L)) els.push(rowButton("palette", "", rowTip(t("changeStyleTip", { layer: L.title || "" })), () => h.changeStyle(L)));
  item.__atlasEls = els;
  place(item);
  showWhenOn(item, L);
  return true;
}
/**
 * The buttons show only while the layer is turned on, and any group it is in (HOOKS 4.1, Jason 4 Dec 2026): a layer that
 * is off has nothing on the map to pick out. A filter already set stays on the layer while it's off.
 */
// On, and so is every group it is in (the grids in "Latitudes and Longitudes" are on while the group is off).
function isOn(L) {
  for (let x = L; x && x.type !== undefined; x = x.parent) { if (x.visible === false) return false; if (!x.parent || x.parent.type !== "group") break; }
  return true;
}
function showWhenOn(item, L) {
  const apply = () => {
    const on = isOn(L);
    for (const e of item.__atlasEls || []) e.style.display = on ? "" : "none";
    if (item.__atlasGroup) item.__atlasGroup.style.display = on ? "" : "none";
  };
  L.__atlasVis = apply;   // the newest list item for this layer
  apply();
  if (L.__atlasVisWatch) return;
  const run = () => { if (typeof L.__atlasVis === "function") L.__atlasVis(); };
  const ru = state.sdk && state.sdk.reactiveUtils;
  try {
    if (ru) L.__atlasVisWatch = ru.watch(() => isOn(L), run);
    else if (typeof L.watch === "function") L.__atlasVisWatch = L.watch("visible", run);
  } catch (e) { /* the buttons stay shown */ }
}
// Puts the buttons at the end of the row (or, without a row, in a group under the panel's content).
function place(item) {
  const els = item.__atlasEls; if (!els) return;
  const row = toolsRowOf(item), panel = panelOf(item);
  if (row) {
    if (els[els.length - 1].parentElement !== row || row.lastElementChild !== els[els.length - 1]) row.append(...els);
    if (item.__atlasGroup) { item.__atlasGroup.remove(); item.__atlasGroup = null; }
  } else if (panel) {
    if (!item.__atlasGroup) { const { g, row: r } = group(S.toolbarGroup, S.toolbarGroup); item.__atlasGroup = g; r.append(...els.slice(1)); if (typeof item.layer?.__atlasVis === "function") item.layer.__atlasVis(); }
    if (!panel.contains(item.__atlasGroup)) panel.appendChild(item.__atlasGroup);
  }
}
function addActions(item, L) {
  const mine = [];
  if (filterable(L)) mine.push({ title: showText(L), icon: "filter", id: "mmls-filter" });
  if (isData(L)) mine.push({ title: S.changeStyle, icon: "palette", id: "mmls-style" });
  if (!mine.length) return;
  const existing = item.actionsSections && item.actionsSections.toArray ? item.actionsSections.toArray().map((s) => (s.toArray ? s.toArray() : s)) : [];
  item.actionsSections = existing.concat([mine]);
  L.__mmlsOnFilter = () => {
    try { item.actionsSections.forEach((s) => s.forEach((a) => { if (a.id === "mmls-filter") a.title = showText(L); })); } catch (err) { /* the item has gone */ }
  };
}
function layerLists(h) {
  for (const ll of document.querySelectorAll("arcgis-layer-list")) {
    if (state.disabled) continue;
    if (ll.__mmls) { keepGroups(ll); continue; }
    const orig = ll.listItemCreatedFunction;
    if (orig === undefined) continue;   // not ready yet
    ll.listItemCreatedFunction = (e) => {
      if (typeof orig === "function") orig(e);
      const item = e && e.item, L = item && item.layer;
      if (!L || L.id === PREVIEW_ID || !(filterable(L) || isData(L))) return;
      if (!addGroupTo(item, L, h)) addActions(item, L);
      // the app may draw its row of tools a moment later
      else for (const ms of [0, 300, 1000]) setTimeout(() => place(item), ms);
    };
    ll.addEventListener("arcgisTriggerAction", (ev) => {
      const d = ev.detail, id = d && d.action && d.action.id, L = d && d.item && d.item.layer;
      if (!L) return;
      if (id === "mmls-style") h.changeStyle(L);
      else if (id === "mmls-filter") h.filter(L);
    });
    ll.__mmls = true;
  }
}
// If the app makes a layer's row of tools again, the AtlasTools buttons go back at its end.
function keepGroups(ll) {
  const items = ll.operationalItems;
  if (!items || !items.forEach) return;
  const visit = (item) => {
    if (item.__atlasEls) place(item);
    if (item.children && item.children.forEach) item.children.forEach(visit);
  };
  items.forEach(visit);
}
