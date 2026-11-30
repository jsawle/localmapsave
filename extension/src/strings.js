// Every word the extension shows. The spreadsheet messages and style names are AtlasLab 5.0's own wording
// (lib/strings.js), so teachers see the same text in both apps.

export const S = {
  open: "Open",
  save: "Save",
  saveAs: "Save as…",
  saveLocked: "Save a locked copy…",
  addData: "Add data",
  more: "More",
  about: "About",
  toolbarLabel: "Save and open your map",
  close: "Close",
  cancel: "Cancel",
  ok: "OK",
  keepWorking: "Keep working",
  discard: "Discard changes",
  unsavedTitle: "Unsaved changes",
  unsavedBody: "Your map has changes you haven't saved. Opening another map will lose them.",
  dropHint: "Drop a CSV file to add data, or an .amap file to open a map",
  opened: "Opened {name}.",
  openedSkipped: "Opened {name}. {n} item(s) in the file couldn't be used and were left out.",
  saved: "Saved {name}.",
  lockedOpenNote: "This map is locked. Save makes your own copy.",
  lockedSaveCopy: "This map is locked, so Save makes your own copy.",
  lockedSaved: "Saved {name}. It's locked: Save on it makes a copy instead of changing it.",
  notMapFile: "That file isn't a map file. Open an .amap file saved from MapMaker or Atlas.",
  sceneFile: "That file is a 3D scene. This extension opens 2D maps only.",
  badJson: "That file couldn't be read. It may be damaged, or not a map file.",
  tooBig: "That file is too big to open here.",
  twoDOnly: "Switch the map to 2D to save, open or add data.",
  notReady: "The map is still loading. Try again in a moment.",
  unsupported: "This version of MapMaker isn't supported by the extension yet, so Save, Open and Add data are turned off.",
  excel: "Save your spreadsheet as CSV first (in Excel: File > Save As > CSV), then add the CSV.",
  notCsv: "Add data takes a CSV file.",
  noSketchOrData: "",
  // Add data (wording from AtlasLab 5.0)
  addDataHeading: "Add data",
  layerName: "Layer name",
  style: "Style",
  colorBy: "Colour points by",
  sizeBy: "Size points by",
  labelBy: "Label points with",
  noLabels: "No labels",
  latColumn: "Latitude column",
  lonColumn: "Longitude column",
  chooseColumns: "We couldn't find the latitude and longitude columns. Choose them below.",
  found: "Found {n} points · {num} number columns, {cat} type columns.",
  dropped: "{n} row(s) had no usable coordinates and were left out.",
  addToMap: "Add to map",
  added: "Added {title}: {n} points.",
  styleSimple: "Locations", styleSimpleHint: "Just points on a map",
  styleCategorical: "By type", styleCategoricalHint: "e.g. tree species, land use, survey answers",
  styleGraduated: "By size", styleGraduatedHint: "e.g. tree height, traffic counts, noise in dB",
  styleNumericColorSize: "Colour & size", styleNumericColorSizeHint: "two numbers together, e.g. depth as colour, magnitude as size",
  styleCategoricalSize: "Type & size", styleCategoricalSizeHint: "e.g. species as colour, height as size",
  stylePie: "Pie charts", stylePieHint: "e.g. litter surveys, species counts in a quadrat",
  csvEmpty: "That file is empty.",
  csvA1: "Your data needs to start in the top-left cell (A1). Remove any blank rows above your headings.",
  csvA1col: "Your data needs to start in the top-left cell (A1). The first column has no heading, so remove any blank columns to the left of your data.",
  csvNoHeading: "Column {n} has no heading. Every column needs a name in row 1.",
  csvNoRows: "There's no data under the headings. Add at least one row.",
  csvTooMany: "That's {n} rows. This app can map up to {max}. Try a smaller file.",
  csvNoCoords: "None of the rows had usable coordinates. Use latitude and longitude columns in decimal degrees (51.5 and -0.12) or with N, S, E or W (51.5N and 0.12W), or one column of coordinates copied from the Coordinates tool.",
  // About
  aboutHeading: "MapMaker Local Save (pilot)",
  aboutBody: "Save your map to a file on this device and open it again later, and add your own data from a CSV file. This is a pilot to test the idea before it is built into MapMaker.",
  aboutPrivacy: "This extension doesn't send your map or your data anywhere: files are read and saved on this device.",
  aboutCredit: "Created by Jason Sawle",
  versions: "Versions",
  component: "Part",
  version: "Version"
};

export const STYLE_TEXT = {
  simple: ["styleSimple", "styleSimpleHint"], categorical: ["styleCategorical", "styleCategoricalHint"],
  graduated: ["styleGraduated", "styleGraduatedHint"], numeric_color_size: ["styleNumericColorSize", "styleNumericColorSizeHint"],
  categorical_size: ["styleCategoricalSize", "styleCategoricalSizeHint"], pie_chart: ["stylePie", "stylePieHint"]
};

/**
 * A message with its {placeholders} filled in.
 * @param {string} key a key of S
 * @param {object} [params]
 * @returns {string}
 */
export function t(key, params) {
  let s = S[key] != null ? S[key] : key;
  for (const k of Object.keys(params || {})) s = s.split("{" + k + "}").join(String(params[k]));
  return s;
}
