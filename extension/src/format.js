// ============================================================ The .amap file
// The extension saves MapMaker's map as a web map (Web Map Specification), in the same shape AtlasLab 5.0 writes, using
// 5.0's own code (vendor/atlaslab/doc.js) for the sketch and spreadsheet layers. So a file saved here opens in 5.0, in
// Map Viewer and in ArcGIS Online, and a 5.0 file opens here.
// What MapMaker adds on top: each sketch keeps its exact MapMaker symbol and pop-up in an extra attribute ("_mm"), and the
// sketch layers' renderer draws that exact symbol, so a sketch comes back in MapMaker exactly as drawn. Apps that don't
// know "_mm" (5.0) rebuild the sketch from its colour, size, title and description instead.
// Pure functions only (no ArcGIS SDK), so they can be unit-tested in Node.

import { sketchToOperationalLayers, readWebMap, dataDefToOperationalLayer, bookmarksToSpec, isLockedMap, LOCK_PROP,
  looksLikeWebMap, looksLikeWebScene, geometryKind, textFont, SKETCH_LAYER_PREFIX, DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";

export const EXT_VERSION = "0.3.0";
export const FORMAT_VERSION = "1.0";             // 1.0: web map with 5.0's sketch/spreadsheet layers + "_mm" exact sketches + "mapmakerSource"
export const AUTHORING_APP = "MapMakerLocalSaveExtension";
export const SOURCE_PROP = "mapmakerSource";     // { appid, webmap }: the MapMaker map the file was made from
export const MM_FIELD = "_mm";
export const PREVIEW_ID = DATA_LAYER_PREFIX + "preview";
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
const HEX32 = /^[0-9a-f]{32}$/i;
const finite = (n) => typeof n === "number" && Number.isFinite(n);
const str = (v, max) => (typeof v === "string" ? v.slice(0, max || 500) : "");

// ---------------------------------------------------------------- MapMaker sketch -> 5.0 sketch attributes

function walk(o, fn, depth) {
  if (!o || typeof o !== "object" || (depth || 0) > 30) return;
  fn(o);
  for (const k of Object.keys(o)) walk(o[k], fn, (depth || 0) + 1);
}
const hex = (c) => (Array.isArray(c) && c.length >= 3 ? "#" + c.slice(0, 3).map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")).join("") : null);

/** The main colour of a symbol (simple or CIM), as [r,g,b,a] with a in 0-255, or null. */
export function symbolColor(sym) {
  if (!sym || typeof sym !== "object") return null;
  if (sym.type !== "CIMSymbolReference") return Array.isArray(sym.color) ? sym.color : null;
  let fill = null, stroke = null;
  walk(sym, (o) => {
    if (!fill && o.type === "CIMSolidFill" && Array.isArray(o.color)) fill = o.color;
    if (!stroke && o.type === "CIMSolidStroke" && Array.isArray(o.color)) stroke = o.color;
  });
  const c = fill || stroke;
  return c ? [c[0], c[1], c[2], finite(c[3]) ? Math.round(c[3] * 2.55) : 255] : null;   // CIM alpha is 0-100
}
function popupParts(p) {
  if (!p || typeof p !== "object") return { title: "", description: "", imageUrl: "" };
  let imageUrl = "";
  walk(p, (o) => { if (!imageUrl && typeof o.sourceURL === "string") imageUrl = o.sourceURL; });
  let description = str(p.description, 5000);
  if (!description && Array.isArray(p.popupElements)) { const tEl = p.popupElements.find((e) => e && e.type === "text"); if (tEl) description = str(tEl.text, 5000); }
  return { title: str(p.title, 300), description, imageUrl };
}
/**
 * One MapMaker sketch (graphic.toJSON()) as a sketch in 5.0's shape: { geometry, attributes, mm }.
 * @param {object} j the graphic's JSON: geometry, symbol, popupTemplate
 * @param {number} i its position, for its id
 * @returns {object|null}
 */
export function graphicToSketch(j, i) {
  if (!j || !j.geometry) return null;
  const sym = j.symbol || null;
  const isText = !!sym && sym.type === "esriTS";
  const gk = geometryKind(j.geometry);
  const kind = isText ? "text" : gk;
  const pp = popupParts(j.popupTemplate);
  const c = symbolColor(sym) || [0, 121, 193, 255];
  const a = { uid: "mm" + i + Math.random().toString(36).slice(2, 7), kind, title: isText ? str(sym.text, 300) : pp.title, description: pp.description,
    imageUrl: pp.imageUrl, color: hex(c), size: 12, rotation: 0, shape: "", pattern: "solid", arrow: "none", fill: 25, fillColor: "",
    outlineTransparency: 0, outlineWidth: 2, font: "", bold: 1, italic: 0, haloColor: "#ffffff", haloSize: 1.5 };
  if (sym && sym.type === "esriSMS" && finite(sym.size)) { a.size = sym.size; a.rotation = finite(sym.angle) ? sym.angle : 0; }
  if (sym && sym.type === "esriSLS" && finite(sym.width)) a.size = Math.round(sym.width * 4);
  if (sym && sym.type === "esriSFS") {
    a.fill = Math.round(((c[3] == null ? 255 : c[3]) / 255) * 100);
    if (sym.outline) { a.outlineWidth = finite(sym.outline.width) ? sym.outline.width : 2; const oc = hex(sym.outline.color); if (oc) { a.fillColor = a.color; a.color = oc; } }
  }
  if (isText) {
    const f = sym.font || {};
    a.size = finite(f.size) ? f.size : 12; a.bold = f.weight === "bold" ? 1 : 0; a.italic = f.style === "italic" ? 1 : 0;
    a.haloColor = hex(sym.haloColor) || "#ffffff"; a.haloSize = finite(sym.haloSize) ? sym.haloSize : 0;
  }
  return { geometry: j.geometry, attributes: a, mm: { s: sym, p: j.popupTemplate || null } };
}
/**
 * Sketches -> 5.0's sketch layers (__sketch_points, __sketch_lines, …), each feature carrying its exact MapMaker symbol
 * and pop-up, and drawn with that symbol.
 * @param {object[]} sketches from graphicToSketch
 * @param {string} title the sketch layer's name
 * @param {boolean} visible
 * @returns {object[]} operational layers
 */
export function sketchesToOps(sketches, title, visible) {
  const list = sketches.filter(Boolean);
  if (!list.length) return [];
  const byUid = new Map(list.map((s) => [s.attributes.uid, s]));
  const ops = sketchToOperationalLayers(list.map((s) => ({ geometry: s.geometry, attributes: s.attributes })), title || "Sketch", visible !== false, null, 1, "", false);
  for (const op of ops) {
    for (const lyr of op.featureCollection.layers) {
      const ld = lyr.layerDefinition;
      ld.fields = ld.fields.concat([{ name: MM_FIELD, alias: MM_FIELD, type: "esriFieldTypeString", length: 200000 }]);
      const isTextLayer = !!(ld.drawingInfo && ld.drawingInfo.labelingInfo);
      const infos = new Map();
      const old = new Map(((ld.drawingInfo.renderer && ld.drawingInfo.renderer.uniqueValueInfos) || []).map((u) => [u.value, u]));
      for (const f of lyr.featureSet.features) {
        const s = byUid.get(f.attributes.uid);
        f.attributes[MM_FIELD] = s ? JSON.stringify(s.mm) : "";
        if (isTextLayer) continue;   // text keeps 5.0's label classes (keyed by its style)
        const exact = s && s.mm && cleanSymbol(s.mm.s, false);
        if (exact) { f.attributes._style = "mm:" + f.attributes.uid; infos.set(f.attributes._style, { value: f.attributes._style, label: "", symbol: exact }); }
        else if (old.has(f.attributes._style)) infos.set(f.attributes._style, old.get(f.attributes._style));
      }
      if (!isTextLayer) ld.drawingInfo.renderer = { type: "uniqueValue", field1: "_style", uniqueValueInfos: [...infos.values()] };
    }
  }
  return ops;
}

// ---------------------------------------------------------------- checking what comes from a file

const SYMBOL_TYPES = new Set(["esriSMS", "esriSLS", "esriSFS", "esriTS", "esriPMS", "esriPFS", "CIMSymbolReference"]);
const okLink = (u) => typeof u === "string" && u.length < 3e6 && (/^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(u));
function cleanDeep(v, depth) {
  if (depth > 40) return undefined;
  if (typeof v === "string") return v.length > 200000 ? v.slice(0, 200000) : v;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "boolean" || v === null) return v;
  if (Array.isArray(v)) return v.map((x) => cleanDeep(x, depth + 1)).filter((x) => x !== undefined);
  if (typeof v !== "object") return undefined;
  const out = {};
  for (const k of Object.keys(v)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if ((k === "url" || k === "href" || k === "sourceURL" || k === "linkURL") && !okLink(v[k])) continue;
    if (k === "imageData" && !(typeof v[k] === "string" && v[k].length < 2e6)) continue;
    const c = cleanDeep(v[k], depth + 1);
    if (c !== undefined) out[k] = c;
  }
  return out;
}
/**
 * A symbol from a file, kept only when it is a known type, with every web address https (or an embedded picture).
 * @param {object} sym
 * @param {boolean} allowText whether a text symbol is allowed (not in a layer's renderer)
 * @returns {object|null}
 */
export function cleanSymbol(sym, allowText) {
  if (!sym || typeof sym !== "object" || !SYMBOL_TYPES.has(sym.type)) return null;
  if (sym.type === "esriTS" && allowText === false) return null;
  if ((sym.type === "esriPMS" || sym.type === "esriPFS") && !okLink(sym.url) && !(typeof sym.imageData === "string")) return null;
  const c = cleanDeep(sym, 0);
  return c && JSON.stringify(c).length < 300000 ? c : null;
}
/**
 * A sketch's pop-up as MapMaker writes it (title, description and, when given, a picture), from a file's values.
 * @returns {object|null} REST pop-up JSON, or null when there is nothing to show
 */
export function sketchPopup(title, description, imageUrl) {
  title = str(title, 300); description = str(description, 5000);
  const img = okLink(imageUrl) ? imageUrl : "";
  if (!title && !description && !img) return null;
  const p = { title, description, popupElements: [] };
  if (description) p.popupElements.push({ type: "text", text: description });
  if (img) { const media = [{ type: "image", title: "", caption: "", value: { sourceURL: img } }]; p.mediaInfos = media; p.popupElements.push({ type: "media", mediaInfos: media }); }
  return p;
}
const rgba = (hexStr, a) => { const m = /^#([0-9a-f]{6})$/i.exec(hexStr || ""); const n = m ? parseInt(m[1], 16) : 0x0079c1; return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a]; };
/** A simple symbol from a 5.0 sketch's attributes, for a sketch with no exact symbol. */
export function fallbackSymbol(a, geometry) {
  if (a.kind === "text") {
    const f = textFont(a);
    const s = { type: "esriTS", text: a.title || "", color: rgba(a.color, 255), font: { family: f.family, size: Math.max(10, a.size || 12), weight: f.weight, style: f.style },
      horizontalAlignment: "center", verticalAlignment: "middle" };
    if (a.haloSize > 0) { s.haloColor = rgba(a.haloColor, 255); s.haloSize = a.haloSize; }
    return s;
  }
  const k = geometryKind(geometry);
  if (k === "polyline") return { type: "esriSLS", style: "esriSLSSolid", color: rgba(a.color, 255), width: Math.max(1.5, Math.round((a.size || 8) / 4)) };
  if (k === "polygon") return { type: "esriSFS", style: "esriSFSSolid", color: rgba(a.fillColor || a.color, Math.round(255 * (finite(a.fill) ? a.fill : 25) / 100)),
    outline: { type: "esriSLS", style: "esriSLSSolid", color: rgba(a.color, 255), width: finite(a.outlineWidth) ? a.outlineWidth : 2 } };
  return { type: "esriSMS", style: "esriSMSCircle", color: rgba(a.color, 255), size: a.size || 12, angle: a.rotation || 0,
    outline: { type: "esriSLS", style: "esriSLSSolid", color: [255, 255, 255, 255], width: 1.1 } };
}

// ---------------------------------------------------------------- writing and reading the file

/**
 * Whether an operational layer from MapMaker's map is MapMaker's own empty "Sketch" notes layer (made when the Sketch
 * tool opens; the sketches themselves are saved by sketchesToOps), or the Add data preview.
 */
export function isInternalOp(op) {
  if (!op) return true;
  if (op.id === PREVIEW_ID) return true;
  if (typeof op.id === "string" && op.id.startsWith(SKETCH_LAYER_PREFIX)) return true;
  const fc = op.featureCollection;
  return !!fc && Array.isArray(fc.layers) && fc.layers.length > 1 && fc.layers.every((l) => !((l.featureSet && l.featureSet.features) || []).length) && !String(op.id || "").startsWith(DATA_LAYER_PREFIX);
}
/**
 * The .amap file: MapMaker's web map (map.toJSON()) with the sketches added as 5.0 sketch layers, the current view as
 * where it opens, and where it came from.
 * @param {object} c { mapJson, sketches, sketchVisible, sketchTitle, extent, scale, rotation, appid, webmap, locked }
 * @returns {object}
 */
export function buildAmap(c) {
  const base = c.mapJson || {};
  const ops = (base.operationalLayers || []).filter((op) => !isInternalOp(op));
  const wm = { ...base, operationalLayers: ops.concat(sketchesToOps(c.sketches || [], c.sketchTitle, c.sketchVisible)),
    authoringApp: AUTHORING_APP, authoringAppVersion: EXT_VERSION + " (format " + FORMAT_VERSION + ")" };
  if (c.extent) {
    const viewpoint = { targetGeometry: c.extent };
    if (finite(c.scale) && c.scale > 0) viewpoint.scale = c.scale;
    if (finite(c.rotation) && c.rotation) viewpoint.rotation = c.rotation;
    wm.initialState = { viewpoint };
  }
  const src = {};
  if (HEX32.test(c.appid || "")) src.appid = c.appid.toLowerCase();
  if (HEX32.test(c.webmap || "")) src.webmap = c.webmap.toLowerCase();
  if (Object.keys(src).length) wm[SOURCE_PROP] = src; else delete wm[SOURCE_PROP];
  if (c.locked) wm[LOCK_PROP] = true; else delete wm[LOCK_PROP];
  return wm;
}
/**
 * Read an .amap file (from this extension, from 5.0, or any web map JSON) into what the extension puts back on
 * MapMaker's map. Everything is checked (5.0's readWebMap plus cleanSymbol for exact sketches).
 * @param {object} raw the parsed file
 * @returns {object} { ok:false, code } or { ok:true, webmapId, webmap, dataOps, sketches, sketchVisible, bookmarks, order, locked, skipped }
 */
export function readAmap(raw) {
  if (looksLikeWebScene(raw)) return { ok: false, code: "sceneFile" };
  if (!looksLikeWebMap(raw)) return { ok: false, code: "notMapFile" };
  const r = readWebMap(raw, {});
  if (!r.ok) return { ok: false, code: r.code || "notMapFile" };
  // the exact MapMaker sketches, and each feature's renderer symbol, by the sketch's id
  const byUid = new Map();
  for (const op of raw.operationalLayers || []) {
    if (!op || typeof op.id !== "string" || !op.id.startsWith(SKETCH_LAYER_PREFIX)) continue;
    for (const lyr of (op.featureCollection && op.featureCollection.layers) || []) {
      const rend = lyr && lyr.layerDefinition && lyr.layerDefinition.drawingInfo && lyr.layerDefinition.drawingInfo.renderer;
      const sym = new Map(((rend && rend.uniqueValueInfos) || []).map((u) => [String(u && u.value), u && u.symbol]));
      for (const f of (lyr && lyr.featureSet && lyr.featureSet.features) || []) {
        const a = (f && f.attributes) || {};
        if (typeof a.uid !== "string") continue;
        let mm = null;
        if (typeof a[MM_FIELD] === "string" && a[MM_FIELD] && a[MM_FIELD].length < 2e6) { try { mm = JSON.parse(a[MM_FIELD]); } catch (e) { mm = null; } }
        byUid.set(a.uid.slice(0, 40), { mm, rsym: sym.get(String(a._style)) });
      }
    }
  }
  const sketches = r.graphics.map((g) => {
    const e = byUid.get(g.attributes.uid) || {};
    const exactPopup = e.mm && e.mm.p ? popupParts(e.mm.p) : null;
    const symbol = cleanSymbol(e.mm && e.mm.s, true) || (g.attributes.kind !== "text" && cleanSymbol(e.rsym, false)) || fallbackSymbol(g.attributes, g.geometry);
    const popupTemplate = exactPopup ? sketchPopup(exactPopup.title, exactPopup.description, exactPopup.imageUrl)
      : (g.attributes.kind === "text" ? null : sketchPopup(g.attributes.title, g.attributes.description, g.attributes.imageUrl));
    return { geometry: g.geometry, symbol, popupTemplate };
  });
  const src = raw[SOURCE_PROP] && typeof raw[SOURCE_PROP] === "object" ? raw[SOURCE_PROP] : {};
  return {
    ok: true,
    webmapId: HEX32.test(src.webmap || "") ? src.webmap.toLowerCase() : null,
    webmap: r.webmap,
    dataOps: r.layers.map((l) => dataDefToOperationalLayer(l, l.visible, l.opacity)),
    sketches, sketchVisible: r.sketchVisible !== false,
    bookmarks: bookmarksToSpec(r.bookmarks || []),
    order: r.order || [],
    locked: isLockedMap(raw),
    skipped: r.skipped || 0
  };
}
/**
 * A short fingerprint of the student's work, to tell whether there are unsaved changes: layers and their visibility,
 * spreadsheet layers, sketches and basemap (not where the map is looking).
 * @param {object} c { mapJson, sketches }
 * @returns {string}
 */
export function workFingerprint(c) {
  const ops = ((c.mapJson && c.mapJson.operationalLayers) || []).filter((op) => !isInternalOp(op))
    .map((op) => [op.id, op.visibility !== false, op.featureCollection ? JSON.stringify(op.featureCollection).length : 0]);
  const bm = c.mapJson && c.mapJson.baseMap ? (c.mapJson.baseMap.title || "") + (c.mapJson.baseMap.baseMapLayers || []).map((l) => l.url || l.styleUrl || l.itemId || "").join() : "";
  const sk = (c.sketches || []).filter(Boolean).map((s) => JSON.stringify([s.geometry, s.mm]));
  return JSON.stringify([ops, bm, sk]);
}
// ---------------------------------------------------------------- spreadsheet layers in MapMaker's 3D view
export const SCENE_SYNC_VERSION = "1.1";   // 1.1: Show as columns in 3D (Atlas 5.0's Columns in 3D)
/**
 * A spreadsheet layer's operational-layer JSON made ready for MapMaker's 3D view: pie charts don't draw in 3D (as in
 * Atlas 5.0), so a pie chart layer becomes circles sized by the same total; everything else is unchanged.
 * @param {object} op the layer as the 2D map saves it (a feature collection)
 * @returns {object} a copy
 */
export function opFor3d(op) {
  const c = JSON.parse(JSON.stringify(op));
  const ld = c.featureCollection && c.featureCollection.layers && c.featureCollection.layers[0] && c.featureCollection.layers[0].layerDefinition;
  const r = ld && ld.drawingInfo && ld.drawingInfo.renderer;
  if (r && r.type === "pieChart") {
    const first = (r.attributes || [])[0];
    const color = first && Array.isArray(first.color) ? first.color : [0, 122, 194, 255];
    ld.drawingInfo.renderer = { type: "simple",
      symbol: { type: "esriSMS", style: "esriSMSCircle", color: [color[0], color[1], color[2], 204], size: Math.round((r.size || 24) / 2), outline: { color: [255, 255, 255, 255], width: 1 } },
      visualVariables: (r.visualVariables || []).filter((v) => v && v.type === "sizeInfo") };
  }
  return c;
}
/**
 * What a spreadsheet layer looks like, for telling whether its 3D copy needs making again: title, style and features
 * (not visibility or opacity, which are copied across directly).
 * @param {object} op
 * @returns {string}
 */
export function opSignature(op) {
  const l = (op && op.featureCollection && op.featureCollection.layers && op.featureCollection.layers[0]) || {};
  return JSON.stringify([op && op.title, op && op.atlasColumns3d === true, l.layerDefinition && l.layerDefinition.drawingInfo, l.layerDefinition && l.layerDefinition.definitionExpression,
    (l.featureSet && l.featureSet.features || []).length, JSON.stringify(l.featureSet || {}).length]);
}

/** A file name from a map title: letters, digits, spaces, dashes and underscores only. */
export function fileNameFor(title, locked) {
  const base = String(title || "My map").replace(/\.(amap|json)$/i, "").replace(/_locked$/i, "").replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "My map";
  return base + (locked ? "_locked" : "") + ".amap";
}
