// ============================================================ Spreadsheet layers in MapMaker's 3D view
// MapMaker's 3D view (<arcgis-scene>) has a map of its own, separate from the 2D one (checked 30 Nov 2026: it holds its
// own copies of the web map's layers, and keeps the same map when switching back and forth). A layer added from a
// spreadsheet is added to the 2D map, so on its own it would not be in 3D.
// Switching to 3D: each spreadsheet layer is copied to the 3D map (drawn on the ground, as Atlas 5.0 does), made again
// only when its style or data changed, and removed there when it was removed in 2D. Switching back to 2D: visibility and
// opacity changed in 3D are copied back. Adding data and Change style stay in 2D, where the panel works.

import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";
import { PREVIEW_ID, opFor3d, opSignature } from "./format.js";
import { layersFromOps, insertIndex } from "./ctx.js";

const isData = (l) => typeof l.id === "string" && l.id.startsWith(DATA_LAYER_PREFIX) && l.id !== PREVIEW_ID;
const sceneEl = () => document.querySelector("arcgis-scene");
const mapEl = () => document.querySelector("arcgis-map");
const shown = (el) => !!el && !(el.offsetParent === null && el.getClientRects().length === 0);
let mode = null, busy = false;

async function toScene() {
  const m = mapEl() && mapEl().view && mapEl().view.map;
  const sv = sceneEl() && sceneEl().view; const s = sv && sv.map;
  if (!m || !s || !sv.ready) return false;
  const ops = (m.toJSON().operationalLayers || []).filter((o) => typeof o.id === "string" && o.id.startsWith(DATA_LAYER_PREFIX) && o.id !== PREVIEW_ID);
  const want = new Map(ops.map((o) => [o.id, o]));
  for (const l of s.layers.toArray()) if (isData(l) && !want.has(l.id)) s.remove(l);   // removed in 2D
  for (const op of ops) {
    const sig = opSignature(op);
    const two = m.findLayerById(op.id);
    let l = s.findLayerById(op.id);
    if (!l || l.__mmlsSig !== sig) {
      const [made] = await layersFromOps([opFor3d(op)]);
      if (!made) continue;
      made.__mmlsSig = sig;
      try { made.elevationInfo = { mode: "on-the-ground" }; } catch (e) { /* drawn as it comes */ }
      if (l) { const at = s.layers.indexOf(l); s.remove(l); s.add(made, at); } else s.add(made, insertIndex(s));
      l = made;
    }
    if (two) { l.visible = two.visible; l.opacity = two.opacity; l.labelsVisible = two.labelsVisible; }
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
    catch (e) { console.warn("[MapMaker Local Save] 3D sync", e); }
    finally { busy = false; }
  }, 600);
}
