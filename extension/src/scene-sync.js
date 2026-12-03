// ============================================================ Spreadsheet layers in MapMaker's 3D view
// MapMaker's 3D view (<arcgis-scene>) has a map of its own, separate from the 2D one (checked 30 Nov 2026: it holds its
// own copies of the web map's layers, and keeps the same map when switching back and forth). A layer added from a
// spreadsheet is added to the 2D map, so on its own it would not be in 3D.
// Switching to 3D: each spreadsheet layer is copied to the 3D map (drawn on the ground, as Atlas 5.0 does), made again
// only when its style or data changed, and removed there when it was removed in 2D. Switching back to 2D: visibility and
// opacity changed in 3D are copied back. A filter on a spreadsheet layer (its definitionExpression) is copied too.
// Add data, Change style and Filter also work in 3D (0.5.0): they change the 2D layer, which MapMaker saves, and the 3D
// copy is brought up to date at once (syncNow).
// A layer set to Show as columns in 3D (5.0's atlasColumns3d) is drawn as 5.0 draws it: a column on each point, in its shape, its
// height the size column's number (from zero when no value is below zero), its colour the 2D symbol's, its thickness
// from the Size slider. The numbers come from 5.0's own columnScale (vendor/atlaslab/csv.js).

import { DATA_LAYER_PREFIX, COLUMNS_3D_PROP, operationalLayerToDataDef } from "../vendor/atlaslab/doc.js";
import { columnScale } from "../vendor/atlaslab/csv.js";
import { PREVIEW_ID, opFor3d, opSignature } from "./core.js";
import { layersFromOps, insertIndex, mapJson } from "./ctx.js";

const isData = (l) => typeof l.id === "string" && l.id.startsWith(DATA_LAYER_PREFIX) && l.id !== PREVIEW_ID;
const sceneEl = () => document.querySelector("arcgis-scene");
const mapEl = () => document.querySelector("arcgis-map");
const shown = (el) => !!el && !(el.offsetParent === null && el.getClientRects().length === 0);
export const COLUMNS_VERSION = "0.5";   // the same drawing as AtlasLab 5.0's Columns in 3D 0.5 (src/data-layers.js): 0.5 columns take the points' shape
let mode = null, busy = false;

// The column takes the 2D point's shape (Columns 0.5): circle a cylinder, square a square column, diamond a square column
// turned 45°, triangle a three-sided spike (the SDK has no triangular column).
const COLUMN_SHAPES = { circle: ["cylinder", 0], square: ["cube", 0], diamond: ["cube", 45], triangle: ["tetrahedron", 0] };
function columnSymbol(sym, width) {
  const color = sym && sym.color;
  const c = color && Number.isFinite(color.r) ? [color.r, color.g, color.b] : [0, 121, 193];
  const [primitive, heading] = COLUMN_SHAPES[sym && sym.style] || COLUMN_SHAPES.circle;
  const layer = { type: "object", resource: { primitive }, anchor: "bottom", width, depth: width, height: width, material: { color: c } };
  if (heading) layer.heading = heading;
  return { type: "point-3d", symbolLayers: [layer] };
}
/** 5.0's column renderer (src/data-layers.js columnRenderer), from the layer's 2D renderer and its saved definition. */
function columnRenderer(layer, op) {
  const sc = columnScale(operationalLayerToDataDef(op));
  const r2 = layer.renderer;
  if (!sc || !r2 || !r2.clone) return null;
  const r = r2.clone();
  const sym = (x) => columnSymbol(x, sc.width);
  if (r.type === "unique-value") { r.uniqueValueInfos = r.uniqueValueInfos.map((u) => ({ value: u.value, label: u.label, symbol: sym(u.symbol) })); r.defaultSymbol = sym(r.defaultSymbol); }
  else if (r.type === "simple") r.symbol = sym(r.symbol);
  else return null;
  const num = (n) => Number(n).toLocaleString();
  const others = (r.visualVariables || []).filter((v) => v.type !== "size");
  r.visualVariables = others.concat([
    { type: "size", field: sc.field, axis: "height", valueUnit: "meters", stops: [{ value: sc.minValue, size: sc.minHeight, label: num(sc.minValue) }, { value: sc.maxValue, size: sc.maxHeight, label: num(sc.maxValue) }] },
    { type: "size", axis: "width-and-depth", useSymbolValue: true }
  ]);
  return r;
}

/**
 * A spreadsheet layer as MapMaker's 3D view draws it: draped on the ground, pie charts as sized circles, and columns when
 * the layer is set to Show as columns in 3D. Used for the 3D copies and for the Add data preview in 3D.
 * @param {object} op the layer's operational-layer JSON (as the 2D map writes it)
 * @returns {Promise<object|null>}
 */
export async function make3dLayer(op) {
  const [made] = await layersFromOps([opFor3d(op)]);
  if (!made) return null;
  try { made.elevationInfo = { mode: "on-the-ground" }; } catch (e) { /* drawn as it comes */ }
  made.__mmlsColumns3d = op[COLUMNS_3D_PROP] === true;
  if (made.__mmlsColumns3d) { try { const cr = columnRenderer(made, op); if (cr) made.renderer = cr; } catch (e) { console.warn("[AtlasTools] columns", e); } }
  return made;
}
/** Bring the 3D copies up to date now (after Add data or Change style in 3D). Does nothing in 2D. */
export async function syncNow() {
  if (mode !== "3d") return;
  for (let i = 0; i < 50 && busy; i++) await new Promise((r) => setTimeout(r, 100));
  busy = true;
  try { await toScene(); } catch (e) { console.warn("[AtlasTools] 3D sync", e); } finally { busy = false; }
}
async function toScene() {
  const m = mapEl() && mapEl().view && mapEl().view.map;
  const sv = sceneEl() && sceneEl().view; const s = sv && sv.map;
  if (!m || !s || !sv.ready) return false;
  const ops = (mapJson(m).operationalLayers || []).filter((o) => typeof o.id === "string" && o.id.startsWith(DATA_LAYER_PREFIX) && o.id !== PREVIEW_ID);
  const want = new Map(ops.map((o) => [o.id, o]));
  for (const l of s.layers.toArray()) if (isData(l) && !want.has(l.id)) s.remove(l);   // removed in 2D
  // Filters on the app's own layers (Show only 2.1): the 3D copy (same id) gets the 2D layer's filter, for a filter set
  // before the 3D map was made.
  for (const two of m.allLayers.toArray()) {
    if (isData(two) || two.id === PREVIEW_ID || !("definitionExpression" in two)) continue;
    const three = s.findLayerById(two.id);
    if (three && three !== two && three.type === two.type && "definitionExpression" in three && (three.definitionExpression || null) !== (two.definitionExpression || null)) three.definitionExpression = two.definitionExpression || null;
  }
  for (const op of ops) {
    const sig = opSignature(op);
    const two = m.findLayerById(op.id);
    let l = s.findLayerById(op.id);
    if (!l || l.__mmlsSig !== sig) {
      const made = await make3dLayer(op);
      if (!made) continue;
      made.__mmlsSig = sig;
      if (l) { const at = s.layers.indexOf(l); s.remove(l); s.add(made, at); } else s.add(made, insertIndex(s));
      l = made;
    }
    if (two) {
      l.visible = two.visible; l.opacity = two.opacity; l.labelsVisible = two.labelsVisible;
      if ("definitionExpression" in two && l.definitionExpression !== two.definitionExpression) l.definitionExpression = two.definitionExpression || null;
    }
  }
  return true;
}
function toMap() {
  const m = mapEl() && mapEl().view && mapEl().view.map;
  const s = sceneEl() && sceneEl().view && sceneEl().view.map;
  if (!m || !s) return;
  for (const l of s.layers.toArray()) {
    if (!isData(l)) continue;
    const two = m.findLayerById(l.id);
    if (two) { two.visible = l.visible; two.opacity = l.opacity; }
  }
}
/** Watch for MapMaker switching between 2D and 3D, and keep the spreadsheet layers in step. */
export function startSceneSync() {
  setInterval(async () => {
    const now = shown(sceneEl()) && !shown(mapEl()) ? "3d" : "2d";
    if (now === mode || busy) return;
    const was = mode; mode = now;
    if (was === null && now === "2d") return;
    busy = true;
    try { if (now === "3d" && (await toScene()) === false) mode = was; else if (now === "2d") toMap(); }   // 3D not ready yet: try again
    catch (e) { console.warn("[AtlasTools] 3D sync", e); }
    finally { busy = false; }
  }, 600);
}
