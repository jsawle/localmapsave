// ============================================================ Versions, limits and 3D copies
// Pure functions only (no ArcGIS SDK), so they can be unit-tested in Node.
// 0.6.0: Show only (the filter) reads as a sentence; AtlasTools groups in the layer icon row and toolbar (persona review). 0.5.0: works on any Atlas app (not only MapMaker); Add data, Change style and Filter work in 3D too. 0.4.2: says that MapMaker's own Save map (signed in) keeps added data. 0.4.1: renamed AtlasTools (was MapMaker Add Data). 0.4.0: the extension no longer saves or opens map files. It adds spreadsheet data to MapMaker, styles it, and filters
// layers. The version with local save (.amap) is 0.3.0, kept on the extension-columns branch.

import { DATA_LAYER_PREFIX } from "../vendor/atlaslab/doc.js";

export const EXT_VERSION = "0.7.2";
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

// ---------------------------------------------------------------- the Show only (filter) panel's choices
/** A text field with this many values or fewer starts with tick boxes ("is one of") instead of a box to type in. */
export const FEW_VALUES = 30;
/**
 * The word for what a layer's count counts, from its shapes: "847 areas", "1 point". The extension can't know the map's
 * own word (on Biomes each area is an ecoregion), so it says what it can see.
 * @param {string} geometryType the layer's geometry type ("polygon", "point", "multipoint", "polyline")
 * @param {number} n how many
 * @returns {string}
 */
export function geometryNoun(geometryType, n) {
  const one = n === 1;
  if (geometryType === "polygon") return one ? "area" : "areas";
  if (geometryType === "point" || geometryType === "multipoint") return one ? "point" : "points";
  if (geometryType === "polyline") return one ? "line" : "lines";
  return one ? "place" : "places";
}
/**
 * The field a layer's style (and so its legend) is drawn by, if any: the one students see in the legend, so the panel
 * starts there. Takes a renderer object or its JSON.
 * @param {object} renderer
 * @returns {string|null}
 */
export function legendField(renderer) {
  if (!renderer) return null;
  const r = typeof renderer.toJSON === "function" ? renderer.toJSON() : renderer;
  if (typeof r.field === "string" && r.field) return r.field;
  if (typeof r.field1 === "string" && r.field1) return r.field1;
  const vv = (r.visualVariables || []).find((v) => v && typeof v.field === "string" && v.field);
  return vv ? vv.field : null;
}
/**
 * Whether a number field's values look like codes (whole numbers, few of them, such as a biome number 1–14) rather than
 * amounts: then "is one of" with tick boxes fits, and a chart or average of them would mean nothing.
 * @param {Array<number|string>} values the field's different values
 * @returns {boolean}
 */
export function isCodeLike(values) {
  const nums = (values || []).map(Number);
  return nums.length > 0 && nums.length <= 20 && nums.every((v) => Number.isInteger(v));
}

/**
 * The example file Add data offers (0.7.0): a made-up litter survey at eight places on the National Mall, Washington, DC.
 * Made in the page and saved by the browser: nothing is downloaded from the internet.
 */
export const EXAMPLE_CSV = [
  "Site,Latitude,Longitude,Surface,Plastic bottles,Cans,Fast food wrappers,Cigarette butts",
  "Lincoln Memorial steps,38.8893,-77.0502,Steps,6,2,4,11",
  "Reflecting Pool west,38.8894,-77.0452,Path,3,1,2,7",
  "World War II Memorial,38.8894,-77.0405,Path,4,3,5,9",
  "Washington Monument,38.8895,-77.0353,Grass,9,4,7,14",
  "Smithsonian Castle,38.8888,-77.0260,Path,5,2,6,8",
  "Natural History Museum,38.8913,-77.0261,Steps,8,5,9,6",
  "National Gallery of Art,38.8913,-77.0200,Grass,2,1,3,4",
  "Capitol Reflecting Pool,38.8899,-77.0130,Path,7,3,8,12"
].join("\r\n") + "\r\n";
