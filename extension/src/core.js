// ============================================================ Versions, limits and 3D copies
// Pure functions only (no ArcGIS SDK), so they can be unit-tested in Node.
// 0.5.0: works on any Atlas app (not only MapMaker); Add data, Change style and Filter work in 3D too. 0.4.2: says that MapMaker's own Save map (signed in) keeps added data. 0.4.1: renamed AtlasTools (was MapMaker Add Data). 0.4.0: the extension no longer saves or opens map files. It adds spreadsheet data to MapMaker, styles it, and filters
// layers. The version with local save (.amap) is 0.3.0, kept on the extension-columns branch.

import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";

export const EXT_VERSION = "0.5.0";
export const PREVIEW_ID = DATA_LAYER_PREFIX + "preview";
// Limits on what a student can add, so a large file can't stall a school laptop.
export const MAX_CSV_BYTES = 10 * 1024 * 1024;   // 10 MB
export const MAX_ROWS = 1000;                     // the same limit as AtlasLab 5.0

// ---------------------------------------------------------------- spreadsheet layers in MapMaker's 3D view
export const SCENE_SYNC_VERSION = "1.3";   // 1.3: brought up to date at once after changes made in 3D. 1.2: a filter on a spreadsheet layer carries to 3D. 1.1: Show as columns in 3D (Atlas 5.0's Columns in 3D)
/**
 * A spreadsheet layer's operational-layer JSON made ready for MapMaker's 3D view: pie charts don't draw in 3D (as in
 * Atlas 5.0), so a pie chart layer becomes circles sized by the same total; everything else is unchanged.
 * @param {object} op the layer as the 2D map writes it (a feature collection)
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
 * What a spreadsheet layer looks like, for telling whether its 3D copy needs making again: title, style, filter and
 * features (not visibility or opacity, which are copied across directly).
 * @param {object} op
 * @returns {string}
 */
export function opSignature(op) {
  const l = (op && op.featureCollection && op.featureCollection.layers && op.featureCollection.layers[0]) || {};
  return JSON.stringify([op && op.title, op && op.atlasColumns3d === true, l.layerDefinition && l.layerDefinition.drawingInfo, l.layerDefinition && l.layerDefinition.definitionExpression,
    (l.featureSet && l.featureSet.features || []).length, JSON.stringify(l.featureSet || {}).length]);
}
