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
import { ICONS } from "./ui-style.js";
import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";
import { PREVIEW_ID } from "./core.js";
import { filterable, hasFilter } from "./filter-panel.js";

export const HOOKS_VERSION = "3.0";   // 3.0: AtlasTools group in the layer icon row and the toolbar, with words; actions only as a fallback. 2.0: Filter action. 1.0: Save panel, Add layer window, Change style

/** The app's own toolbar, in either of its layouts, or null. */
export const atlasToolbar = () => document.querySelector("#main-content > .toolbar #MorePanel, #main-content > .toolbar #toolbar-mobile, #main-content > .toolbar");

/**
 * Watch the page and add the extension's controls to the app's panels whenever they appear.
 * @param {object} h handlers: { addCsv, changeStyle(layer), filter(layer) }
 */
export function startHooks(h) {
  let queued = false;
  const run = () => { queued = false; try { addLayerDialog(h); toolbarGroup(h); layerLists(h); } catch (e) { console.warn("[AtlasTools] hook", e); } };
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
// A button with words: the app's own Calcite action where the page has it (so it looks at home), else a plain button.
function toolButton(icon, text, label, onClick) {
  let b;
  if (window.customElements && customElements.get("calcite-action")) {
    b = document.createElement("calcite-action");
    b.setAttribute("icon", icon); b.setAttribute("text", text); b.setAttribute("text-enabled", ""); b.setAttribute("scale", "s");
    b.setAttribute("label", label); b.setAttribute("title", label);
  } else {
    b = document.createElement("button"); b.type = "button"; b.textContent = text;
    b.setAttribute("aria-label", label); b.title = label;
    b.style.cssText = "min-height:28px;padding:2px 8px;border:1px solid #8f8f8f;border-radius:4px;background:#fff;color:#151515;font:inherit;font-size:13px;cursor:pointer;";
  }
  b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
  return b;
}
const setLabel = (b, text, label) => {
  if (b.tagName === "CALCITE-ACTION") { b.setAttribute("text", text); b.setAttribute("label", label); b.setAttribute("title", label); }
  else { b.textContent = text; b.setAttribute("aria-label", label); b.title = label; }
};

// ---------------------------------------------------------------- the bottom toolbar: AtlasTools | Add data
function toolbarGroup(h) {
  if (state.disabled) return;
  const tb = document.querySelector("#main-content > .toolbar");
  if (!tb || tb.querySelector(".atlastools-group")) return;
  if (document.querySelector("#main-content > .toolbar #toolbar-mobile")) return;   // compact layout: no room; the Add layer window has it
  const items = [...tb.querySelectorAll("calcite-action, calcite-button, button")].filter((x) => !x.closest(".atlastools-group"));
  const last = items[items.length - 1];
  if (!last || !last.parentElement) return;
  const { g, row } = group(S.toolbarGroup, S.toolbarGroup);
  // its own white card next to the toolbar (0.7.0: on the toolbar's row it had no background, so the map showed through)
  g.style.alignSelf = "stretch"; g.style.justifyContent = "center"; g.style.borderLeft = "0"; g.style.background = "#fff";
  g.style.padding = "4px 10px 2px"; g.style.boxShadow = "0 1px 4px rgba(0,0,0,.25)";
  const b = document.createElement("button");
  b.type = "button"; b.className = "atlastools-adddata";
  b.setAttribute("aria-label", S.myDataTitle); b.title = S.myDataTitle;
  b.innerHTML = ICONS.add + `<span>${S.addData}</span>`;
  b.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:6px;min-width:84px;padding:6px 10px;border:0;background:transparent;color:#151515;font:inherit;font-size:16px;cursor:pointer;";
  const svg = b.querySelector("svg"); if (svg) { svg.style.width = "26px"; svg.style.height = "26px"; }
  b.addEventListener("click", (e) => { e.stopPropagation(); h.addCsv(); });
  row.appendChild(b);
  last.parentElement.appendChild(g);
}

// ---------------------------------------------------------------- Map layers: AtlasTools | Show only · Change style
const isData = (L) => typeof L.id === "string" && L.id.startsWith(DATA_LAYER_PREFIX) && L.id !== PREVIEW_ID;
const showText = (L) => (hasFilter(L) ? S.showOnlyOn : S.showOnly);
const showTip = (L) => t(hasFilter(L) ? "showOnlyTipOn" : "showOnlyTip", { layer: L.title || "" });
// The element holding the app's own row of icons for a layer (its list item panel), if it is one the extension can add to.
function rowOf(item) {
  const c = item && item.panel && item.panel.content;
  if (c instanceof HTMLElement) return c;
  if (Array.isArray(c)) return c.find((x) => x instanceof HTMLElement) || null;
  return null;
}
function addGroupTo(item, L, h) {
  const target = rowOf(item);
  if (!target) return false;
  const { g, row } = group(S.toolbarGroup, t("toolsFor", { layer: L.title || "" }));
  if (filterable(L)) {
    const show = toolButton("filter", showText(L), showTip(L), () => h.filter(L));
    if (show.tagName === "CALCITE-ACTION" && hasFilter(L)) show.setAttribute("indicator", "");
    row.appendChild(show);
    // "Show only (on)", with the action's dot, while the layer is filtered
    L.__mmlsOnFilter = () => {
      setLabel(show, showText(L), showTip(L));
      if (show.tagName === "CALCITE-ACTION") { if (hasFilter(L)) show.setAttribute("indicator", ""); else show.removeAttribute("indicator"); }
    };
  }
  if (isData(L)) row.appendChild(toolButton("palette", S.changeStyle, t("changeStyleTip", { layer: L.title || "" }), () => h.changeStyle(L)));
  target.appendChild(g);
  item.__atlasGroup = g;
  return true;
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
// If the app makes a layer's row of icons again, the AtlasTools group goes back at its end.
function keepGroups(ll) {
  const items = ll.operationalItems;
  if (!items || !items.forEach) return;
  const visit = (item) => {
    const g = item.__atlasGroup, target = g && rowOf(item);
    if (g && target && !target.contains(g)) target.appendChild(g);
    if (item.children && item.children.forEach) item.children.forEach(visit);
  };
  items.forEach(visit);
}
