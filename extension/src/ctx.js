// Shared state and helpers: MapMaker's live map, the ArcGIS SDK classes reached through MapMaker's own module loader,
// building layers from web map JSON, and the extension's shadow-root UI (messages). Nothing here stores anything.

import { S } from "./strings.js";
import { CSS } from "./ui-style.js";
import { COLUMNS_3D_PROP } from "../vendor/atlaslab/doc.js";

export const SR = { wkid: 102100, latestWkid: 3857 };
export const state = { sdk: null, disabled: false };
// The side panels (Add data, Filter) share one place on the map, so opening one closes the other.
const panelClosers = [];
export const registerPanel = (closeFn) => { panelClosers.push(closeFn); };
export const closeOtherPanels = (keep) => { for (const c of panelClosers) if (c !== keep) { try { c(); } catch (e) { /* already closed */ } } };

// ---------------------------------------------------------------- MapMaker's map and the SDK
export const mapEl = () => document.querySelector("arcgis-map");
/** MapMaker's 2D map view, or null (not ready, or MapMaker is in 3D). */
export function view2d() {
  const el = mapEl(); const v = el && el.view;
  if (!v || v.type !== "2d" || !v.map) return null;
  if (el.offsetParent === null && el.getClientRects().length === 0) return null;
  return v;
}
export const sceneEl = () => document.querySelector("arcgis-scene");
const isShown = (el) => !!el && !(el.offsetParent === null && el.getClientRects().length === 0);
/** MapMaker's 3D scene view, or null (not ready, or MapMaker is in 2D). */
export function view3d() {
  const el = sceneEl(); const v = el && el.view;
  return v && v.type === "3d" && v.ready && v.map && isShown(el) ? v : null;
}
/** The view on screen, 2D or 3D, or null while neither is ready. The panels work in either. */
export const activeView = () => view2d() || view3d();
/**
 * MapMaker's 2D map, whether or not it's on screen. It is the one MapMaker saves, so a spreadsheet layer is always added
 * to it and changed in it; MapMaker's 3D view gets copies of those layers (scene-sync.js).
 */
export const map2d = () => { const el = mapEl(); return (el && el.view && el.view.map) || null; };
/** MapMaker's 3D map, whether or not it's on screen (null before the 3D view has been made). */
export const map3d = () => { const el = sceneEl(); return (el && el.view && el.view.map) || null; };
/**
 * The same layer in the other view's map (MapMaker's 2D and 3D maps hold copies with the same id), or null.
 * @param {object} l a layer in either map
 */
export function twinOf(l) {
  if (!l) return null;
  const m2 = map2d(), m3 = map3d();
  const other = m2 && m2.findLayerById(l.id) === l ? m3 : m2;
  const t = other && other.findLayerById(l.id);
  return t && t !== l && t.type === l.type && "definitionExpression" in t ? t : null;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/**
 * MapMaker's mapping modules (WebMap, reactiveUtils), through its module loader. 0.7.9: the loader may appear after the page
 * has loaded and the modules may take a while on a slow connection or during a sign-in, so it waits for the loader (up to a
 * minute) and tries the modules three times (30 seconds each) before giving up. The error says why, for the Errors page.
 */
export async function loadSdk() {
  for (let i = 0; i < 240 && typeof window.require !== "function"; i++) await sleep(250);
  if (typeof window.require !== "function") throw new Error("no module loader after 60 s");
  let last = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return await requireSdk(30000); } catch (e) { last = e; if (/missing/.test(e.message)) break; }
  }
  throw last;
}
function requireSdk(ms) {
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(new Error("modules took over " + ms / 1000 + " s")), ms);
    try {
      window.require(["esri/WebMap", "esri/core/reactiveUtils"], (WebMap, reactiveUtils) => {
        clearTimeout(timer);
        if (!WebMap || !reactiveUtils || typeof WebMap.fromJSON !== "function") fail(new Error("a module is missing"));
        else ok({ WebMap, reactiveUtils });
      }, (err) => { clearTimeout(timer); fail(new Error("module error: " + (err && err.message || err))); });
    } catch (e) { clearTimeout(timer); fail(e); }
  });
}
// 0.7.9: no time limit by default. A map can wait on a sign-in or a slow connection; AtlasTools starts when it is ready.
export async function waitForView(timeoutMs) {
  const end = timeoutMs ? Date.now() + timeoutMs : Infinity;
  while (Date.now() < end) {
    const el = mapEl(); const v = el && el.view;
    if (v && v.ready && v.map) { try { await v.map.load(); } catch (e) { /* MapMaker shows its own error */ } return v; }
    await sleep(300);
  }
  return null;
}
export async function waitIdle(v, ms) {
  try { await Promise.race([state.sdk.reactiveUtils.whenOnce(() => !v.updating), sleep(ms || 15000)]); } catch (e) { /* carry on */ }
}
/** Layers made from web map operational-layer JSON by the SDK's own web map reader (renderers, labels, pop-ups). */
export async function layersFromOps(ops) {
  if (!ops.length) return [];
  const wm = state.sdk.WebMap.fromJSON({ operationalLayers: ops, baseMap: { baseMapLayers: [], title: "none" }, spatialReference: SR, version: "2.31" });
  await wm.load();
  const ls = wm.layers.toArray(); wm.layers.removeAll();
  await Promise.allSettled(ls.map((l) => l.load()));
  return ls;
}
// Columns in 3D is kept in a saved spreadsheet layer as "atlasColumns3d" (5.0's property). A layer the SDK makes from that
// JSON doesn't keep it, so the layer is tagged, and the tag written back whenever the map is read as JSON.
/** Tag layers made from operational-layer JSON with that layer's Columns in 3D setting. */
export function markLayers(layers, ops) {
  for (const l of layers) { const op = ops.find((o) => o && o.id === l.id); if (op) l.__mmlsColumns3d = op[COLUMNS_3D_PROP] === true; }
  return layers;
}
/** The map as web map JSON (map.toJSON()), with each spreadsheet layer's Columns in 3D setting put back. */
export function mapJson(map) {
  const j = map.toJSON();
  for (const op of j.operationalLayers || []) { const l = map.findLayerById(op.id); if (l && l.__mmlsColumns3d) op[COLUMNS_3D_PROP] = true; }
  return j;
}
/** Where a new layer goes: under MapMaker's sketch and notes layers. */
export function insertIndex(map) { const i = map.layers.findIndex((l) => l.type === "graphics" || l.type === "map-notes"); return i < 0 ? map.layers.length : i; }
/** An extent the SDK accepts (MapMaker's module loader has no Extent class, and goTo ignores a plain-object extent). */
export function extentOf(v, e) {
  const wkid = e.spatialReference && e.spatialReference.wkid;
  if (wkid && wkid !== 102100 && wkid !== 3857) return null;
  const Extent = v.extent.constructor;
  return new Extent({ xmin: e.xmin, ymin: e.ymin, xmax: e.xmax, ymax: e.ymax, spatialReference: v.spatialReference });
}
/** Frame features (points or areas, Web Mercator) in the view. */
export function zoomToFeatures(v, feats, animate) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const add = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  for (const f of feats) { const g = f.geometry || {}; if (g.rings) for (const r of g.rings) for (const p of r) add(p[0], p[1]); else if (Number.isFinite(g.x)) add(g.x, g.y); }
  if (!Number.isFinite(x0)) return;
  const opts = { animate: animate !== false };
  if (x1 - x0 < 1 && y1 - y0 < 1) { v.goTo({ center: { type: "point", x: x0, y: y0, spatialReference: SR }, zoom: 12 }, opts).catch(() => {}); return; }
  const dx = (x1 - x0) * 0.12 || 500, dy = (y1 - y0) * 0.12 || 500;
  const ex = extentOf(v, { xmin: x0 - dx, xmax: x1 + dx, ymin: y0 - dy, ymax: y1 + dy, spatialReference: SR });
  if (ex) v.goTo(ex, opts).catch(() => {});
}

// ---------------------------------------------------------------- the extension's own UI (a shadow root)
export const host = document.createElement("div");
host.id = "atlastools-host";
export const root = host.attachShadow({ mode: "open" });
root.innerHTML = `<style>${CSS}</style>
  <div class="toast" role="status" aria-live="polite"></div>
  <div class="alert" role="alert" aria-live="assertive"></div>
  <div class="drop" hidden><div>${S.dropHint}</div></div>`;
export const $ = (sel) => root.querySelector(sel);

let toastTimer = 0;
/** A short message: in a polite live region, or an assertive one for problems. */
/**
 * A message above the app's toolbar. It goes after a few seconds, unless sticky: then it stays, with a Close button, until
 * it is closed or another message replaces it (0.7.0: the message after adding data, which students missed).
 * @param {string} msg
 * @param {boolean} [isError]
 * @param {boolean} [sticky]
 */
export function toast(msg, isError, sticky) {
  const el = isError ? $(".alert") : $(".toast"), other = isError ? $(".toast") : $(".alert");
  other.textContent = ""; other.classList.remove("show", "sticky");
  clearTimeout(toastTimer);
  el.classList.toggle("sticky", !!sticky);
  if (sticky) {
    const text = document.createElement("span"); text.textContent = msg;
    const x = document.createElement("button"); x.type = "button"; x.className = "toast-x"; x.textContent = S.close;
    x.addEventListener("click", () => { el.classList.remove("show", "sticky"); el.textContent = ""; });
    el.replaceChildren(text, x);
  } else el.textContent = msg;
  el.classList.add("show");
  if (!sticky) toastTimer = setTimeout(() => { el.classList.remove("show"); el.textContent = ""; }, isError ? 9000 : 5000);
}
/** Where messages and the Add data panel go: the map's area, clear of MapMaker's bottom toolbar. */
export function mapBox() {
  const el = isShown(mapEl()) ? mapEl() : isShown(sceneEl()) ? sceneEl() : mapEl();
  const r = el && el.getBoundingClientRect();
  if (!r || !r.width) return null;
  const tb = document.querySelector("#main-content > .toolbar");
  const tbr = tb && tb.getBoundingClientRect();
  const bottom = tbr && tbr.height && tbr.top > r.top + 100 ? Math.min(r.bottom, tbr.top) : r.bottom;
  return { left: r.left, top: r.top, right: r.right, bottom, width: r.width };
}
