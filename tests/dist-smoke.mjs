// dist-smoke.mjs - checks the built version (dist/, what Netlify serves): it builds, loads, every screen opens, and a page can be written.
import { chromium } from "playwright";
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), PORT = 8895, APP = `http://localhost:${PORT}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
execFileSync(process.execPath, ["build.mjs"], { cwd: ROOT, stdio: "inherit" });
const srv = spawn(process.execPath, ["tests/dev-server.mjs", String(PORT)], { cwd: ROOT, env: { ...process.env, SITE_ROOT: "dist", FETCH_ALLOW_LOCAL: "1", BLOBS_DIR: fs.mkdtempSync(path.join((await import("node:os")).tmpdir(), "ce-dist-")) }, stdio: "ignore" });
import fs from "node:fs";
const SITE = "http://127.0.0.1:8894", dir = path.join(ROOT, "tests/fixtures/site");
const site = http.createServer((req, rsp) => { let p = decodeURIComponent(new URL(req.url, SITE).pathname); if (p.endsWith("/")) p += "index.html"; const f = path.join(dir, p);
  if (!f.startsWith(dir) || !fs.existsSync(f)) { rsp.writeHead(404, { "content-type": "text/html" }); return rsp.end("<h1>Not found</h1>"); }
  let body = fs.readFileSync(f); if (/\.(xml|txt)$/.test(f)) body = body.toString().replaceAll("SITE", SITE);
  rsp.writeHead(200, { "content-type": f.endsWith(".xml") ? "application/xml" : f.endsWith(".txt") ? "text/plain" : "text/html; charset=utf-8" }); rsp.end(body); }).listen(8894, "127.0.0.1");
let bad = 0; const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) bad++; };
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch(APP)).ok) break; } catch { } await sleep(500); }
  const head = async p => (await fetch(APP + p)).status;
  ok(await head("/js/local-worker.js") === 200 && await head("/vendor/web-llm/index.js") === 200 && await head("/vendor/jszip.min.js") === 200, "Built version: the AI worker and libraries are in place");
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = [];
  pg.on("pageerror", e => errs.push(e.message)); await pg.route("**/fonts.g*/**", r => r.abort());
  await pg.goto(`${APP}/`); await sleep(800);
  ok(/ranks on Google/.test(await pg.getAttribute("h1", "aria-label")) && (await pg.locator(".hero a[href=\"/app\"], .bar a[href=\"/app\"]").count()) >= 2, "Built version: the front page shows the landing page, and its button opens the dashboard");
  await pg.goto(`${APP}/app?nowizard=1`); await sleep(1500);
  if (await pg.getAttribute("#nav-more", "aria-expanded") !== "true") await pg.click("#nav-more");
  const views = await pg.$$eval("nav button[data-v]", bs => bs.map(x => x.dataset.v)), missing = [];
  for (const v of views) { await pg.click(`nav button[data-v=${v}]`); await sleep(250); if (!(await pg.isVisible(`section[data-view=${v}]`))) missing.push(v); }
  ok(!missing.length && views.length > 15, `Built version: all ${views.length} screens open${missing.length ? ` (not: ${missing.join(", ")})` : ""}`);
  await pg.click("nav button[data-v=settings]"); await pg.click("[data-prov=mock]"); await pg.click("#set-save");
  await pg.click("nav button[data-v=site]"); await pg.fill("#s-url", SITE); await pg.fill("#s-name", "Acme"); await pg.fill("#s-max", "10"); await pg.click("#s-add");
  for (let i = 0; i < 60; i++) { if ((await pg.innerText("#site-state")).startsWith("Read")) break; await sleep(500); }
  await pg.click("nav button[data-v=generate]"); await pg.fill("#g-kw", "how to trim a video"); await pg.fill("#g-author", "Test Author"); await pg.uncheck("#g-research"); await pg.click("#g-run");
  let st = ""; for (let i = 0; i < 40; i++) { await sleep(1000); st = await pg.innerText("#g-status").catch(() => ""); if (await pg.locator("#g-out .gate").count()) break; }
  ok(await pg.locator("#g-out .gate").count() > 0, `Built version: writing runs (${(await pg.locator("#g-out .gate").count()) ? "page written" : st.slice(0, 80)})`);
  ok(!errs.length, `Built version: no page errors${errs.length ? `: ${errs.slice(0, 2).join(" | ")}` : ""}`);
  await b.close();
} finally { srv.kill(); site.close(); }
console.log(bad ? `\n${bad} built-version check(s) failed.` : "\nBuilt version: all checks passed."); process.exit(bad ? 1 : 0);
