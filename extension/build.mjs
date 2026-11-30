// npm run build  ->  dist/mapmaker-localsave.js (one classic script: Chrome loads it into the MapMaker page)
import { build } from "esbuild";
await build({ entryPoints: ["src/main.js"], bundle: true, format: "iife", target: "chrome111", outfile: "dist/mapmaker-localsave.js",
  minifyWhitespace: true, minifySyntax: true, legalComments: "none", banner: { js: "/* MapMaker Local Save (pilot) — built from src/ and vendor/atlaslab/ */" } });
console.log("built dist/mapmaker-localsave.js");
