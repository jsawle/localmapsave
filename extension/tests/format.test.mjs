// node tests/format.test.mjs
import assert from "node:assert/strict";
import { opFor3d, opSignature, graphicToSketch, sketchesToOps, buildAmap, readAmap, cleanSymbol, workFingerprint, fileNameFor, isInternalOp, MM_FIELD, SOURCE_PROP } from "../src/format.js";
import { readWebMap, dataDefToOperationalLayer, operationalLayerToDataDef, LOCK_PROP, COLUMNS_3D_PROP } from "../vendor/atlaslab/doc.js";
import { readCsv, buildLayerData, pickAutoStyle, pickAutoFields, buildLayerDef, columnScale, DATA_STYLES } from "../vendor/atlaslab/csv.js";

let n = 0; const test = (name, fn) => { fn(); n++; console.log("ok -", name); };
const SR = { wkid: 102100, latestWkid: 3857 };

// What MapMaker's Sketch tool really produces (captured from the live app, 30 Nov 2026)
const cimPin = { type: "CIMSymbolReference", symbol: { type: "CIMPointSymbol", symbolLayers: [{ type: "CIMVectorMarker", size: 24,
  markerGraphics: [{ type: "CIMMarkerGraphic", geometry: { rings: [[[0, 0], [1, 1], [0, 1], [0, 0]]] },
    symbol: { type: "CIMPolygonSymbol", symbolLayers: [{ type: "CIMSolidFill", enable: true, color: [0, 120, 110, 100] }] } }] }] } };
const mmGraphics = [
  { geometry: { x: 2226389.8, y: 1118890.0, spatialReference: { wkid: 4326 } }, symbol: { type: "esriSMS", style: "esriSMSCircle", color: [255, 0, 0, 255], size: 14 }, attributes: {}, popupTemplate: null },
  { geometry: { x: -4000000, y: 3000000, spatialReference: SR }, symbol: cimPin, attributes: {},
    popupTemplate: { title: "Test site", description: "Litter count 12", popupElements: [{ type: "text", text: "Litter count 12" }] } },
  { geometry: { x: 6215325.09, y: -1057327.36, spatialReference: SR }, attributes: {},
    symbol: { type: "esriTS", text: "River mouth", color: [0, 0, 0, 255], font: { family: "Arial", size: 25, weight: "bold" }, haloColor: [0, 0, 0, 255], haloSize: 0.75 } },
  { geometry: { paths: [[[0, 0], [100000, 100000]]], spatialReference: SR }, attributes: {}, symbol: { type: "esriSLS", style: "esriSLSDash", color: [20, 40, 200, 255], width: 3 } },
  { geometry: { rings: [[[0, 0], [100000, 0], [100000, 100000], [0, 0]]], spatialReference: SR }, attributes: {},
    symbol: { type: "esriSFS", style: "esriSFSSolid", color: [200, 50, 50, 128], outline: { type: "esriSLS", color: [10, 10, 10, 255], width: 1.5 } } }
];
const mapJson = {
  operationalLayers: [
    { id: "189f499f1cd-layer-4", title: "Biomes", layerType: "ArcGISFeatureLayer", itemId: "0123456789abcdef0123456789abcdef", url: "https://services.arcgis.com/x/FeatureServer/0", visibility: true },
    { id: "1a22dfce3c5-layer-41", title: "Sketch", layerType: "ArcGISFeatureLayer", featureCollection: { layers: ["Polygons", "Polylines", "Multipoints", "Points", "Text"].map((name) => ({ layerDefinition: { name }, featureSet: { features: [] } })) } }
  ],
  baseMap: { title: "Topographic", baseMapLayers: [{ id: "b1", layerType: "VectorTileLayer", styleUrl: "https://cdn.arcgis.com/sharing/rest/content/items/abc/resources/styles/root.json" }] },
  spatialReference: SR, version: "2.31", bookmarks: []
};
const csv = "Site,Latitude,Longitude,Plastic,Glass,Type\nA,51.5,-0.12,4,2,Park\nB,51.51,-0.1,7,1,Street\nC,51.49,-0.13,1,5,Park\n";

test("MapMaker sketches become 5.0 sketch attributes", () => {
  const s = mmGraphics.map(graphicToSketch);
  assert.equal(s[0].attributes.kind, "point"); assert.equal(s[0].attributes.color, "#ff0000"); assert.equal(s[0].attributes.size, 14);
  assert.equal(s[1].attributes.title, "Test site"); assert.equal(s[1].attributes.description, "Litter count 12"); assert.equal(s[1].attributes.color, "#00786e");
  assert.equal(s[2].attributes.kind, "text"); assert.equal(s[2].attributes.title, "River mouth"); assert.equal(s[2].attributes.size, 25);
  assert.equal(s[3].attributes.kind, "polyline"); assert.equal(s[4].attributes.kind, "polygon");
});

test("sketch layers carry the exact symbol and are drawn with it", () => {
  const ops = sketchesToOps(mmGraphics.map(graphicToSketch), "Sketch", true);
  assert.deepEqual(ops.map((o) => o.id).sort(), ["__sketch_areas", "__sketch_lines", "__sketch_points", "__sketch_text"]);
  const pts = ops.find((o) => o.id === "__sketch_points").featureCollection.layers[0];
  assert.ok(pts.layerDefinition.fields.some((f) => f.name === MM_FIELD));
  const r = pts.layerDefinition.drawingInfo.renderer;
  assert.equal(r.uniqueValueInfos.length, 2);
  assert.ok(r.uniqueValueInfos.some((u) => u.symbol.type === "CIMSymbolReference"));
  for (const f of pts.featureSet.features) assert.ok(r.uniqueValueInfos.some((u) => u.value === f.attributes._style));
  const txt = ops.find((o) => o.id === "__sketch_text").featureCollection.layers[0];
  assert.ok(txt.layerDefinition.drawingInfo.labelingInfo.length >= 1);
});

test("the shared SKETCH_FIELDS list in 5.0's code is not changed", () => {
  const ops = sketchesToOps(mmGraphics.map(graphicToSketch), "Sketch", true);
  const again = sketchesToOps(mmGraphics.map(graphicToSketch), "Sketch", true);
  assert.equal(again[0].featureCollection.layers[0].layerDefinition.fields.filter((f) => f.name === MM_FIELD).length, 1);
  assert.equal(ops.length, again.length);
});

let file;
test("buildAmap: MapMaker's empty notes layer left out, source and lock written", () => {
  const sketches = mmGraphics.map(graphicToSketch);
  file = JSON.parse(JSON.stringify(buildAmap({ mapJson, sketches, extent: { xmin: -1e6, ymin: -1e6, xmax: 1e6, ymax: 1e6, spatialReference: SR }, scale: 5e6,
    appid: "0cd1cdee853c413a84bfe4b9a6931f0d", webmap: "491d9c86abca41acb04034aa9f4b36a9", locked: true })));
  assert.ok(!file.operationalLayers.some((o) => o.title === "Sketch" && !o.id.startsWith("__sketch")));
  assert.equal(file[SOURCE_PROP].webmap, "491d9c86abca41acb04034aa9f4b36a9");
  assert.equal(file[LOCK_PROP], true);
  assert.equal(file.initialState.viewpoint.scale, 5e6);
});

test("readAmap gives the exact sketches back", () => {
  const p = readAmap(file);
  assert.equal(p.ok, true); assert.equal(p.webmapId, "491d9c86abca41acb04034aa9f4b36a9"); assert.equal(p.locked, true);
  assert.equal(p.sketches.length, 5);
  assert.ok(p.sketches.some((s) => s.symbol.type === "CIMSymbolReference"));
  const t = p.sketches.find((s) => s.symbol.type === "esriTS"); assert.equal(t.symbol.text, "River mouth"); assert.equal(t.symbol.font.size, 25);
  const pin = p.sketches.find((s) => s.symbol.type === "CIMSymbolReference"); assert.equal(pin.popupTemplate.title, "Test site");
  assert.deepEqual(p.webmap.operationalLayers.map((o) => o.title), ["Biomes"]);
});

test("5.0's own reader opens the extension's file (sketches and spreadsheet layer)", () => {
  const parsed = readCsv(csv, 1000); const st = buildLayerData("litter.csv", parsed, parsed.latIdx, parsed.lonIdx);
  st.symbolChoices = { shape: "esriSMSCircle", color: [0, 121, 193], size: 12, ramp: "blue" };
  st.style = pickAutoStyle(st); st.fieldChoices = pickAutoFields(st.style, st);
  const op = dataDefToOperationalLayer(buildLayerDef(st, "abc123", "Litter"), true, 1);
  const withData = buildAmap({ mapJson: { ...mapJson, operationalLayers: mapJson.operationalLayers.concat([op]) }, sketches: mmGraphics.map(graphicToSketch) });
  const r = readWebMap(JSON.parse(JSON.stringify(withData)), {});
  assert.equal(r.ok, true); assert.equal(r.graphics.length, 5); assert.equal(r.layers.length, 1); assert.equal(r.layers[0].features.length, 3);
  const back = readAmap(JSON.parse(JSON.stringify(withData)));
  assert.equal(back.dataOps.length, 1); assert.equal(back.dataOps[0].id, "__data_abc123");
});

test("a 5.0 file (no _mm) opens with symbols rebuilt from its renderer or attributes", () => {
  const raw = JSON.parse(JSON.stringify(file));
  for (const op of raw.operationalLayers) for (const l of (op.featureCollection || {}).layers || []) for (const f of l.featureSet.features) delete f.attributes[MM_FIELD];
  const p = readAmap(raw);
  assert.equal(p.sketches.length, 5);
  assert.ok(p.sketches.some((s) => s.symbol.type === "CIMSymbolReference"), "renderer symbol used");
  assert.ok(p.sketches.some((s) => s.symbol.type === "esriTS" && s.symbol.text === "River mouth"), "text rebuilt");
});

test("hostile content is removed", () => {
  assert.equal(cleanSymbol({ type: "esriPMS", url: "http://evil.example/x.png" }), null);
  assert.equal(cleanSymbol({ type: "weird" }), null);
  const c = cleanSymbol({ type: "CIMSymbolReference", symbol: { type: "CIMPictureMarker", url: "javascript:alert(1)" } }, true);
  assert.equal(c.symbol.url, undefined);
  const raw = JSON.parse(JSON.stringify(file));
  raw.operationalLayers.push({ id: "bad", layerType: "ArcGISFeatureLayer", url: "http://insecure.example/FeatureServer/0" });
  assert.ok(!readAmap(raw).webmap.operationalLayers.some((o) => o.id === "bad"));
  assert.equal(readAmap({ hello: 1 }).ok, false);
  assert.equal(readAmap({ operationalLayers: [], viewingMode: "global", ground: {} }).code, "sceneFile");
});

test("fingerprint ignores the view but sees sketches; file names", () => {
  const a = workFingerprint({ mapJson, sketches: [] }), b = workFingerprint({ mapJson, sketches: [graphicToSketch(mmGraphics[0], 0)] });
  assert.notEqual(a, b); assert.equal(a, workFingerprint({ mapJson, sketches: [] }));
  assert.equal(fileNameFor("Biomes: my map?"), "Biomes my map.amap"); assert.equal(fileNameFor("x.amap", true), "x_locked.amap"); assert.equal(fileNameFor("Biomes_locked.amap"), "Biomes.amap");
  assert.equal(isInternalOp(mapJson.operationalLayers[1]), true); assert.equal(isInternalOp(mapJson.operationalLayers[0]), false);
});
test("3D copies: pie charts become sized circles; the signature ignores visibility", () => {
  const pie = { id: "__data_p", title: "Litter", visibility: true, featureCollection: { layers: [{ layerDefinition: { drawingInfo: { renderer: { type: "pieChart", size: 24,
    attributes: [{ field: "Plastic", color: [10, 20, 30, 255] }], visualVariables: [{ type: "sizeInfo", field: "_pieTotal", minSize: 14, maxSize: 48 }] } } },
    featureSet: { features: [{ attributes: { Plastic: 3 }, geometry: { x: 0, y: 0 } }] } }] } };
  const c = opFor3d(pie), r = c.featureCollection.layers[0].layerDefinition.drawingInfo.renderer;
  assert.equal(r.type, "simple"); assert.equal(r.symbol.size, 12); assert.deepEqual(r.symbol.color.slice(0, 3), [10, 20, 30]);
  assert.equal(r.visualVariables[0].field, "_pieTotal");
  assert.equal(pie.featureCollection.layers[0].layerDefinition.drawingInfo.renderer.type, "pieChart", "original unchanged");
  assert.equal(opSignature(pie), opSignature({ ...pie, visibility: false, opacity: 0.5 }));
  assert.notEqual(opSignature(pie), opSignature(c));
});
test("Show as columns in 3D survives save and open, and its columns are sized as in 5.0", () => {
  const parsed = readCsv("Tree,Latitude,Longitude,Height,Species\nT1,51.507,-0.11,12,Oak\nT2,51.503,-0.105,20,Plane\nT3,51.512,-0.115,8,Oak\n", 1000);
  const st = buildLayerData("trees.csv", parsed, parsed.latIdx, parsed.lonIdx);
  st.symbolChoices = { shape: "esriSMSCircle", color: [0, 121, 193], size: 12, ramp: "blue" };
  st.style = DATA_STYLES.find((x) => x.id === "categorical_size"); st.fieldChoices = pickAutoFields(st.style, st); st.columns3d = true;
  const def = buildLayerDef(st, "trees1", "Trees");
  assert.equal(def.columns3d, true);
  const op = dataDefToOperationalLayer(def, true, 1);
  assert.equal(op[COLUMNS_3D_PROP], true);
  const file = JSON.parse(JSON.stringify(buildAmap({ mapJson: { ...mapJson, operationalLayers: [op] }, sketches: [] })));
  const back = readAmap(file);
  assert.equal(back.dataOps[0][COLUMNS_3D_PROP], true, "kept through the file");
  const sc = columnScale(operationalLayerToDataDef(back.dataOps[0]));
  assert.equal(sc.field, "Height"); assert.equal(sc.fromZero, true); assert.equal(sc.maxValue, 20); assert.ok(sc.maxHeight > 0 && sc.width > 0);
  assert.notEqual(opSignature(op), opSignature({ ...op, [COLUMNS_3D_PROP]: false }), "turning columns on or off makes the 3D copy again");
});
console.log(n + " tests passed");
