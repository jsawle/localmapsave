// Every word the extension shows. The Add data wording is AtlasLab 5.0's own (lib/strings.js), so teachers see the same
// text in both apps.

export const S = {
  // In MapMaker's own Save panel, Add layer window and Map layers panel
  saveToDevice: "Save to device",
  openFromDevice: "Open from device",
  savingTo: "Saving to {name}.",
  saveCopy: "Save a copy…",
  myData: "My data (CSV)",
  myDataTitle: "Add your own data from a CSV file",
  changeStyle: "Change style",
  pilotLine: "Local save pilot v{v}",
  about: "About",
  // fallback toolbar (only when MapMaker's own panels can't be found)
  open: "Open", save: "Save", saveAs: "Save as…", addData: "Add data", toolbarLabel: "Save and open your map",
  close: "Close",
  cancel: "Cancel",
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
  notMapFile: "That file isn't a map file. Open an .amap file saved from MapMaker or Atlas.",
  sceneFile: "That file is a 3D scene. This extension opens 2D maps only.",
  badJson: "That file couldn't be read. It may be damaged, or not a map file.",
  tooBig: "That file is too big to open here.",
  twoDOnly: "Switch the map to 2D to save, open or add data.",
  notReady: "The map is still loading. Try again in a moment.",
  unsupported: "This version of MapMaker isn't supported by the local save pilot yet, so its buttons are turned off.",
  excel: "That's an Excel or spreadsheet file. Save it (or download it) as CSV, then add that file.",
  notCsv: "Add data takes a CSV file.",

  // Add data and Change style (AtlasLab 5.0 wording)
  dataLooksGood: "Looks good. Here's how we'll map it.",
  dataSummary: "Found {n} points · {num} number columns, {cat} category columns.",
  dataSummaryAreas: "Found {n} areas · {num} number columns, {cat} category columns.",
  dataSkipped: "{n} row(s) skipped because their latitude or longitude wasn't usable.",
  mapStyle: "Map style",
  layerName: "Layer name",
  points: "Points", areas: "Areas",
  shape: "Shape", colour: "Colour", ramp: "Colours", rampReverse: "Reverse colours", size: "Size",
  none: "None",
  addToMap: "Add to map",
  applyStyle: "Apply",
  changeStyleTitle: "Style: {title}",
  styleChanged: "Changed the style of “{title}”.",
  styleCantChange: "This layer's style can't be changed here.",
  livePreview: "Live preview: the map updates as you change options.",
  colorBy: "Colour points by", sizeBy: "Size points by", labelBy: "Label points with",
  colorByArea: "Colour areas by", shadeByArea: "Shade areas by", labelByArea: "Label areas with",
  styleSimple: "Locations", styleSimpleHint: "Just points on a map",
  styleCategorical: "By type", styleCategoricalHint: "e.g. tree species, land use, survey answers",
  styleGraduated: "By size", styleGraduatedHint: "e.g. tree height, traffic counts, noise in dB",
  styleNumericColorSize: "Colour & size", styleNumericColorSizeHint: "two numbers together, e.g. depth as colour, magnitude as size",
  styleCategoricalSize: "Type & size", styleCategoricalSizeHint: "e.g. species as colour, height as size",
  stylePie: "Pie charts", stylePieHint: "e.g. litter surveys, species counts in a quadrat",
  styleAreaSimple: "Areas", styleAreaSimpleHint: "Each area in one colour",
  styleAreaType: "By type", styleAreaTypeHint: "A colour for each type, e.g. continent or income group",
  styleAreaColor: "By number", styleAreaColorHint: "Shade each area by a number: darker for more",
  styleNeeds: "Your data doesn't have the columns this style needs",
  sumPie: "Each point shows a pie chart of {n} number columns, sized by their total.",
  sumColorSize: "Each point shaded by {color}, sized by {size}.",
  sumTypeSize: "Each point coloured by {color}, sized by {size}.",
  sumType: "Each point coloured by {color}.",
  sumShade: "Each point shaded by {color}.",
  sumSize: "Each point sized by {size}.",
  sumSimple: "Each point shown as a simple marker.",
  sumAreaSimple: "Each area in one colour.", sumAreaType: "Each area coloured by {color}.", sumAreaShade: "Each area shaded by {color}.",
  sumLabels: " Labels show {label}.",
  columns3d: "Show as columns in 3D",
  columns3dHint: "In MapMaker's 3D view, each point becomes a column. The taller the column, the bigger the number. The Size slider sets how thick the columns are.",
  sumColumns: "In 3D, columns show {size}.",
  pieColumns: "Columns in each pie",
  pieColumnsHint: "Choose {min} to {max}. Each pie is sized by the total of the columns chosen.",
  swapLatLon: "Swap latitude and longitude",
  swappedLatLon: "Swapped latitude and longitude: {n} points.",
  swapNoPoints: "Swapping them would leave no points on the map, so they're as they were.",
  addedPoints: "Added {n} point(s). Save keeps them in your map file.",
  addedAreas: "Added {n} area(s). Save keeps them in your map file.",
  layerFailed: "Couldn't add “{title}”.",
  pickLatLon: "We couldn't find latitude and longitude columns. Which columns hold them? If one column holds both (copied from the Coordinates tool, say), choose it in both boxes.",
  latColumn: "Latitude column", lonColumn: "Longitude column", useColumns: "Use these columns",
  pickOneColumn: "That column doesn't hold both coordinates. Choose the latitude and longitude columns.",
  pickCountry: "Or, if each row is a country, choose the column that names it.", countryColumn: "Country column", useCountryColumn: "Use this column",
  pickCountryNone: "None of that column's rows is a country we know. Try another column.",
  csvNoCountries: "None of the rows named a country we know. Use the country's name in English (or its two- or three-letter code).",
  countriesFinding: "Finding the countries…", countriesFailed: "The countries' outlines couldn't be loaded. Check the connection and try the file again.",
  countryShowAs: "Show each country as", countryAsPoint: "A point", countryAsArea: "Its outline",
  countryMatched: "Placed {n} of {total} rows by the country in “{column}”.", countryMissed: "Not found: {names}.", countryMissedMore: "Not found: {names} and {n} more.",
  countryEmpty: "{n} row(s) have no country.", countryCongo: "“Congo” is read as the Republic of the Congo (Brazzaville). For the Democratic Republic, write DRC or DR Congo.",
  colourNames: "Blue,Orange,Green,Purple,Red,Gold,Pink,Black",
  shapeNames: "Circle,Square,Diamond,Triangle",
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
  aboutPrivacy: "This extension doesn't send your map or your data anywhere: files are read and saved on this device. (Rows placed by country fetch country outlines from Esri's World Countries layer.)",
  aboutCredit: "Created by Jason Sawle",
  versions: "Versions", component: "Part", version: "Version"
};

export const STYLE_TEXT = {
  simple: ["styleSimple", "styleSimpleHint"], categorical: ["styleCategorical", "styleCategoricalHint"],
  graduated: ["styleGraduated", "styleGraduatedHint"], numeric_color_size: ["styleNumericColorSize", "styleNumericColorSizeHint"],
  categorical_size: ["styleCategoricalSize", "styleCategoricalSizeHint"], pie_chart: ["stylePie", "stylePieHint"]
};
export const STYLE_TEXT_AREAS = { simple: ["styleAreaSimple", "styleAreaSimpleHint"], categorical: ["styleAreaType", "styleAreaTypeHint"], area_color: ["styleAreaColor", "styleAreaColorHint"] };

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
