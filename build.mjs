// build.mjs - the version Netlify serves: the same files as public/, with the app's JavaScript bundled and minified
// (one small main file plus pieces that load only when a feature is used), so it downloads and starts faster.
// The source in public/ is what you edit and what the automated tests read; dist/ is made from it on every deploy.
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const SRC = "public", OUT = "dist";
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });
// the bundle replaces the app's own modules; keep the ones loaded by URL rather than by import (the AI worker and the server-shared files)
const keep = new Set(["local-worker.js"]);
for (const f of fs.readdirSync(path.join(OUT, "js"))) if (!keep.has(f) && !f.endsWith(".mjs")) fs.rmSync(path.join(OUT, "js", f));

const t0 = Date.now();
const r = await build({
  entryPoints: { app: path.join(SRC, "js/app.js") }, outdir: path.join(OUT, "js"), bundle: true, splitting: true, format: "esm", minify: true,
  target: ["chrome109", "safari16", "firefox115", "edge109"], chunkNames: "chunk-[hash]", legalComments: "none", metafile: true, logLevel: "warning",
  // the in-browser AI (6 MB) and other vendor files are fetched as they are, only when needed
  plugins: [{ name: "vendor-external", setup(b) { b.onResolve({ filter: /vendor\// }, a => ({ path: a.path, external: true })); } }],
});
// app.html: only the main file needs an early fetch now
const html = path.join(OUT, "app.html");
fs.writeFileSync(html, fs.readFileSync(html, "utf8").replace(/<link rel="modulepreload" href="\/?js\/(?!app\.js)[^"]+">/g, ""));
const out = Object.entries(r.metafile.outputs).map(([f, o]) => [f, o.bytes]), total = out.reduce((t, [, b]) => t + b, 0), main = out.find(([f]) => /app\.js$/.test(f));
console.log(`Built ${OUT}/ in ${Date.now() - t0} ms: main ${Math.round(main[1] / 1024)} KB, ${out.length - 1} on-demand pieces, ${Math.round(total / 1024)} KB of JavaScript in all.`);
