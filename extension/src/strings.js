// Every word the extension shows. The Add data wording is AtlasLab 5.0's own (lib/strings.js), so teachers see the same
// text in both apps.

export const S = {
  // In MapMaker's Add layer window and Map layers panel
  myData: "My data (CSV)",
  myDataTitle: "Add your own data from a CSV file",
  changeStyle: "Change style",
  about: "About",
  aboutThis: "About AtlasTools",
  // fallback toolbar (only when MapMaker's own panels can't be found)
  addData: "Add data", toolbarLabel: "Add data to the map",
  close: "Close",
  cancel: "Cancel",
  dropHint: "Drop a CSV file to add it to the map",
  dropNotCsv: "Only CSV files can be added here.",
  tooBig: "That file is too big. Files can be up to 10 MB.",
  notReady: "The map is still loading. Try again in a moment.",
  unsupported: "This version of the app isn't supported by AtlasTools yet, so its buttons are turned off.",
  slowStart: "AtlasTools couldn't start because the map's tools took too long to load. Reload the page to try again.",
  excel: "That's an Excel or spreadsheet file. Save it (or download it) as CSV, then add that file.",
  notCsv: "Add data takes a CSV file.",
  staysHere: "Your file is read on this device. Nothing is uploaded unless you save the map.",

  // Add data and Change style (AtlasLab 5.0 wording)
  dataLooksGood: "Looks good. Here's how we'll map it.",
  dataSummary: "Found {n} places.", dataSummaryOne: "Found 1 place.", dataSummaryAreas: "Found {n} areas.", dataSummaryAreasOne: "Found 1 area.",
  dataSkipped: "{n} row(s) skipped because their latitude or longitude wasn't usable. Latitude only goes from -90 to 90: are your latitude and longitude the right way round?",
  dataSkippedTop: "Skipped {n} row(s) above the headings.",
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
  colorBy: "Colour each point by its", shadeBy: "Shade each point by its", sizeBy: "Make points bigger for more", labelBy: "Show names on the map", labelFrom: "Names from",
  colorByArea: "Colour each area by its", shadeByArea: "Shade each area by its", labelByArea: "Show names on the map",
  styleSimple: "Locations", styleSimpleHint: "Just points on a map",
  styleCategorical: "By type", styleCategoricalHint: "e.g. tree species, land use, survey answers",
  styleGraduated: "By size", styleGraduatedHint: "which place has the most? e.g. tree height, litter counts, noise in dB",
  styleNumericColorSize: "Colour & size", styleNumericColorSizeHint: "two numbers together, e.g. depth as colour, magnitude as size",
  styleCategoricalSize: "Type & size", styleCategoricalSizeHint: "e.g. species as colour, height as size",
  stylePie: "Pie charts", stylePieHint: "what makes up each total? e.g. the kinds of litter found at each site",
  styleAreaSimple: "Areas", styleAreaSimpleHint: "Each area in one colour",
  styleAreaType: "By type", styleAreaTypeHint: "A colour for each type, e.g. continent or income group",
  styleAreaColor: "By number", styleAreaColorHint: "Shade each area by a number: darker for more",
  styleNeeds: "Your data doesn't have the columns this style needs",
  needWords: "Needs a column of types", needNumber: "Needs a number column", needNumbers: "Needs {n} number columns",
  needWordsNumber: "Needs types and a number",
  needsNote: "Greyed-out styles need columns your file doesn't have: types are words that sort places into groups (such as tree species); numbers are counts or measurements.",
  // short words on each style card (0.7.0)
  cardSimple: "Just where things are", cardCategorical: "A colour for each type", cardGraduated: "Bigger for more",
  cardNumericColorSize: "Two numbers at once", cardCategoricalSize: "A type and a number", cardPie: "What makes up each total",
  cardAreaSimple: "One colour", cardAreaType: "A colour for each type", cardAreaColor: "Shaded by a number",
  moreOptions: "More options: shape, colour, size, 3D",
  // before choosing a file (0.7.0)
  addTitle: "Add your own data", fileNeeds: "Your file needs:",
  fileNeedsCsv: "to be a CSV file. From Google Sheets: File › Download › Comma-separated values (.csv). From Excel: File › Save As › CSV.",
  fileNeedsHeadings: "a heading for each column in row 1",
  fileNeedsRows: "one row for each place",
  fileNeedsWhere: "a Latitude and a Longitude column, or a column with each place's country",
  chooseFile: "Choose a CSV file", exampleFile: "Download an example file", exampleFileName: "litter-survey-example.csv",
  exampleFileNote: "The example is a litter survey at eight places on the National Mall in Washington, DC (the numbers are made up, for practice).",
  orDrop: "You can also drop a CSV file onto the map.",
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
  columns3dHint: "In the 3D view, each point becomes a column. The taller the column, the bigger the number. The Size slider sets how thick the columns are, and Shape sets their shape.",
  sumColumns: "In 3D, columns show {size}.",
  pieColumns: "Columns in each pie",
  pieColumnsHint: "Choose {min} to {max}. Each pie is sized by the total of the columns chosen.",
  addedColumns: "Switch to 3D to see them as columns.",
  addedPointsOne: "Added 1 place. Show only (in Map layers) can pick out some of your data. To keep it, save the map (signed in), or keep your CSV file to add it again.",
  addedAreasOne: "Added 1 area. To keep it, save the map (signed in), or keep your CSV file to add it again.",
  addedPoints: "Added {n} places. Show only (in Map layers) can pick out some of them. To keep them, save the map (signed in), or keep your CSV file to add them again.",
  addedAreas: "Added {n} areas. Show only (in Map layers) can pick out some of them. To keep them, save the map (signed in), or keep your CSV file to add them again.",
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
  csvNoCoords: "None of the rows had usable coordinates. Latitude only goes from -90 to 90: are your latitude and longitude the right way round? Use latitude and longitude columns in decimal degrees (51.5 and -0.12, or -33.9 and 18.4) or with N, S, E or W (51.5N and 0.12W), or one column of coordinates copied from the Coordinates tool.",

  // Show only (the filter). Based on AtlasLab 5.0's plain Filter panel, reworded after the persona review of Dec 2026.
  kicker: "AtlasTools · pilot",
  showOnly: "Show only", showOnlyOn: "Show only (on)", showOnlyTip: "Show only some of {layer} (filter)", showOnlyTipOn: "Show only some of {layer} (filter is on)",
  changeStyleTip: "Change the style of {layer}", toolsFor: "AtlasTools for {layer}", toolbarGroup: "AtlasTools",
  filter: "Show only", filterOn: "Show only (on)",
  filterTitle: "Show only: {layer}",
  filterIntro: "Show only the parts of this layer you want to look at.",
  filterExample: "For example: {noun} where {field} is {value}.",
  filterCloseKeep: "Close (keeps what is shown)",
  filterClearAll: "Clear all", filterClearedSr: "Everything is showing again.", filterDone: "Done",
  filterBaseNote: "The map's author has already filtered this layer. What you choose here narrows that down.",
  filterRuleN: "Rule {n}", filterRemoveN: "Remove rule {n}", filterAddRule: "Add another rule",
  filterLeadFirst: "Show {noun} where", filterLeadAnd: "and where", filterLeadOr: "or where",
  filterAriaField: "Rule {n}: what to look at", filterAriaOp: "Rule {n}: test", filterAriaValue: "Rule {n}: value", filterAriaFrom: "Rule {n}: from", filterAriaTo: "Rule {n}: to",
  filterAnd: "and", filterOr: "or",
  filterValuePh: "Enter a number", filterTextPh: "Enter text", filterChoosePh: "Choose or type a value",
  filterExactNote: "Choose from the list: the words have to match exactly.",
  filterTickThese: "Tick the ones to show",
  filterChart: "Chart of values", filterMoreOps: "More…",
  filterMatch: "With more than one rule, show what fits", filterPlainAll: "every rule", filterPlainAny: "any one rule",
  filterAllShowing: "{total} {noun} on the map, all showing.",
  filterShowingOf: "Showing {n} of {total} {noun} ({hidden} hidden).",
  filterWhereSaid: "{layer} where {said}.",
  filterChartCaption: "Each bar shows how many {noun} have about that {field}. The blue bars are the ones kept.", filterChartAverage: "The line marks the average, {avg}.", filterChartName: "This kind of chart is called a histogram.",
  filterChartSr: "Histogram of {field}, from {min} to {max}. {kept} of {bins} bars kept.",
  filterNoHistogram: "No chart for this field.", filterNoValues: "This field has no values to choose from.", filterLoading: "Loading…",
  filterListCount: "{n} ticked", filterListMore: "Showing the first {n} values.",
  filterDoneSome: "Showing {n} of {total} {noun} of {layer}.", filterDoneAll: "All of {layer} is showing.",
  filterUnfinished: "A rule that wasn't finished was left out.",
  filterNoFields: "This layer has no information to choose by.",
  filterCantOpen: "Couldn't read this layer, so Show only can't be used on it.",
  filterHint: "Nothing is deleted. Clear all shows everything again.",
  filterOp_is: "is", filterOp_isNot: "is not", filterOp_isOneOf: "is one of", filterOp_isNotOneOf: "is not one of",
  filterOp_atLeast: "is at least", filterOp_atMost: "is at most", filterOp_greater: "is greater than", filterOp_less: "is less than", filterOp_between: "is between",
  filterOp_contains: "includes", filterOp_notContains: "does not include", filterOp_startsWith: "starts with", filterOp_endsWith: "ends with",
  filterOp_blank: "has no value", filterOp_notBlank: "has a value",

  // About
  aboutHeading: "AtlasTools (pilot)",
  aboutBody: "Add your own data to an Atlas app, such as National Geographic MapMaker, from a CSV file, choose how it looks, and filter what the map shows. An experimental pilot of features before they are built into Atlas; not an official Esri or National Geographic product.",
  aboutPrivacy: "Privacy: this extension collects nothing. It has no account, sends no data anywhere, keeps nothing on this device and uses no tracking. A CSV file you add is read here, in this browser tab. The extension never uploads it. If you are signed in and save the map with the app's Save map, the app saves the added data in your map in your organization's ArcGIS Online, like the rest of the map. The only thing it fetches is country outlines from Esri's World Countries layer, when rows are placed by country.",
  aboutWhere: "It runs only on ArcGIS Atlas apps on arcgis.com: that is the only access it asks the browser for.",
  aboutCredit: "Created by Jason Sawle",
  versions: "Versions", component: "Part", version: "Version"
};

export const STYLE_TEXT = {
  simple: ["styleSimple", "styleSimpleHint"], categorical: ["styleCategorical", "styleCategoricalHint"],
  graduated: ["styleGraduated", "styleGraduatedHint"], numeric_color_size: ["styleNumericColorSize", "styleNumericColorSizeHint"],
  categorical_size: ["styleCategoricalSize", "styleCategoricalSizeHint"], pie_chart: ["stylePie", "stylePieHint"]
};
/** The short words shown on each style card (0.7.0), for points and for areas. */
export const CARD_TEXT = { simple: "cardSimple", categorical: "cardCategorical", graduated: "cardGraduated", numeric_color_size: "cardNumericColorSize",
  categorical_size: "cardCategoricalSize", pie_chart: "cardPie" };
export const CARD_TEXT_AREAS = { simple: "cardAreaSimple", categorical: "cardAreaType", area_color: "cardAreaColor" };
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

// 0.7.0: US spelling when the browser is set to US English (MapMaker's students); British spelling otherwise.
/**
 * Text in US spelling: colour to color, grey to gray.
 * @param {string} text
 * @returns {string}
 */
export function usSpelling(text) {
  return String(text).replace(/olour/g, "olor").replace(/Grey/g, "Gray").replace(/grey/g, "gray");
}
const browserLang = (typeof navigator !== "undefined" && (navigator.languages && navigator.languages[0] || navigator.language)) || "";
export const US_SPELLING = /^en-US$/i.test(browserLang);
if (US_SPELLING) for (const k of Object.keys(S)) if (typeof S[k] === "string") S[k] = usSpelling(S[k]);
