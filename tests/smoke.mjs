// smoke.mjs - Content Engine's automated checks: the main features in a real browser, in Demo mode (no AI keys, no costs), against a
// small sample website in tests/fixtures/site (so the checks never depend on a live website). Run locally with `npm test`; GitHub runs it
// on every push (.github/workflows/test.yml). It prints ✓ or ✗ for each check and exits with an error if anything failed.
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_PORT = 8898, APP_PORT = 8899, ACC_PORT = 8897, SITE = `http://127.0.0.1:${SITE_PORT}`, APP = `http://localhost:${APP_PORT}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [], procs = [];

// the sample website ("SITE" in the sitemap and robots.txt becomes its address)
function startSite() {
  const dir = path.join(ROOT, "tests/fixtures/site");
  return new Promise(res => { const srv = http.createServer((req, rsp) => {
    let p = decodeURIComponent(new URL(req.url, SITE).pathname); if (p.endsWith("/")) p += "index.html";
    const f = path.join(dir, p); if (!f.startsWith(dir) || !fs.existsSync(f)) { rsp.writeHead(404, { "content-type": "text/html" }); return rsp.end("<h1>Not found</h1>"); }
    const type = f.endsWith(".xml") ? "application/xml" : f.endsWith(".txt") ? "text/plain" : f.endsWith(".png") ? "image/png" : "text/html; charset=utf-8";
    let body = fs.readFileSync(f); if (/\.(xml|txt)$/.test(f)) body = body.toString().replaceAll("SITE", SITE);
    rsp.writeHead(200, { "content-type": type }); rsp.end(body); }); srv.listen(SITE_PORT, "127.0.0.1", () => res(srv)); });
}
// a stand-in for Google search (Serper): its results point at the sample pages under another host name, so they count as other websites
function startFakeGoogle() {
  return new Promise(res => { const srv = http.createServer((req, rsp) => { let b = ""; req.on("data", c => b += c); req.on("end", () => {
    const q = (JSON.parse(b || "{}").q || "").toLowerCase(), base = `http://localhost:${SITE_PORT}`;
    rsp.writeHead(req.headers["x-api-key"] === "test-key" ? 200 : 401, { "content-type": "application/json" });
    rsp.end(JSON.stringify({ organic: [{ title: "How to record your screen on a Mac", link: `${base}/ext/mac-sound.html`, snippet: "Steps…", position: 1 }, { title: "Screen recording tips", link: `${base}/ext/tips.html`, snippet: "Tips…", position: 2 }, { title: "A video", link: "https://www.youtube.com/watch?v=x", position: 3 }],
      peopleAlsoAsk: [{ question: "How do I record my screen with sound?", snippet: "Use…", link: `${base}/guide/` }], relatedSearches: [{ query: `${q} free` }] })); }); }); srv.listen(8896, "127.0.0.1", () => res(srv)); });
}
async function startApp(port, env = {}) {
  const p = spawn(process.execPath, ["tests/dev-server.mjs", String(port)], { cwd: ROOT, env: { ...process.env, FETCH_ALLOW_LOCAL: "1", BLOBS_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "ce-test-blobs-")), ...env }, stdio: "ignore" });
  procs.push(p);
  for (let i = 0; i < 60; i++) { try { const r = await fetch(`http://localhost:${port}/`); if (r.ok) return; } catch { } await sleep(500); }
  throw new Error(`The app didn't start on port ${port}`);
}
async function check(name, fn) {
  const t0 = Date.now();
  try { const note = await fn(); results.push({ name, ok: true }); console.log(`✓ ${name}${note ? ` (${note})` : ""} [${((Date.now() - t0) / 1000).toFixed(1)}s]`); }
  catch (e) { results.push({ name, ok: false }); console.log(`✗ ${name}\n    ${String(e.message || e).split("\n")[0].slice(0, 300)}`); }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

async function main() {
  const site = await startSite(), fakeGoogle = await startFakeGoogle(); await startApp(APP_PORT, { SERPER_BASE: "http://127.0.0.1:8896" }); await startApp(ACC_PORT, { AUTH_SECRET: "test-auth-secret-0123456789", AUTH_SETUP_CODE: "setup-123" });
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } }), pg = await ctx.newPage(), errors = [];
  pg.on("pageerror", e => errors.push(String(e.message || e).slice(0, 200)));
  await pg.route("**/fonts.g*/**", r => r.abort());
  const until = async (fn, ms = 60000, what = "it") => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return; await sleep(400); } throw new Error(`Timed out waiting for ${what}`); };

  await check("The app loads and every sidebar screen opens", async () => {
    await pg.goto(`${APP}/app?nowizard=1`, { waitUntil: "domcontentloaded" }); await sleep(800);
    if (await pg.getAttribute("#nav-more", "aria-expanded") !== "true") await pg.click("#nav-more");
    const views = await pg.$$eval("nav button[data-v]", bs => bs.map(b => b.dataset.v)), missing = [];
    for (const v of views) { await pg.click(`nav button[data-v=${v}]`); await sleep(300); if (!(await pg.isVisible(`section[data-view=${v}]`))) missing.push(v); }
    must(!missing.length, `These screens didn't open: ${missing.join(", ")}`); must(!errors.length, `Page errors: ${errors.join(" | ")}`); return `${views.length} screens`;
  });
  await check("Demo mode can be chosen", async () => { await pg.click("nav button[data-v=settings]"); await pg.click("[data-prov=mock]"); await pg.click("#set-save"); must(/Demo/i.test(await pg.innerText("#ai-pill").catch(() => "Demo")), "Demo mode wasn't selected"); });
  await check("Reading a website finds its pages", async () => {
    await pg.click("nav button[data-v=site]"); await pg.fill("#s-url", SITE); await pg.fill("#s-name", "Acme"); await pg.fill("#s-max", "10"); await pg.click("#s-add");
    await until(async () => (await pg.innerText("#site-state")).startsWith("Read"), 90000, "the website to be read");
    const n = await pg.evaluate(async () => (await (await import("/js/services.js")).pages(+document.querySelector("#site-select").value)).length);
    must(n >= 4, `Only ${n} pages were read (expected 4)`); return `${n} pages`;
  });
  await check("Site health finds the missing meta description", async () => {
    await pg.click("nav button[data-v=tech]"); await sleep(1500);
    const t = await pg.evaluate(async () => { const S = await import("/js/services.js"), a = await S.auditFor(+document.querySelector("#site-select").value); return a.issues.map(i => `${i.check}:${i.count}`); });
    must(t.some(x => /meta/.test(x)), `No meta description problem found: ${t.join(", ")}`); return t.slice(0, 4).join(", ");
  });
  await check("Ctrl+K search opens the right tab", async () => {
    await pg.keyboard.press("Control+k"); await pg.fill("#cmd-in", "images"); await sleep(150); await pg.keyboard.press("Enter"); await sleep(800);
    must(await pg.locator("[data-tp=images]").first().isVisible(), "The Images tab didn't open");
  });
  await check("Teach the AI: adding a rule", async () => {
    await pg.click("nav button[data-v=teach]"); await sleep(1000); await pg.fill("#te-add", "Say “viewer”, not “reader”."); await pg.click("#te-addgo"); await sleep(800);
    must((await pg.inputValue("[data-te-rule='0']")).includes("viewer"), "The rule wasn't added");
  });
  await check("Writing a page shows live text and follows your rules", async () => {
    await pg.evaluate(async () => { const st = await import("/js/store.js"), s = await st.get("sites"); s[0].style = { ...(s[0].style || {}), write_mode: "sections" }; await st.set("sites", s); });
    await pg.click("nav button[data-v=generate]"); await pg.fill("#g-kw", "how to add captions to a screen recording"); await pg.selectOption("#g-intent", "how_to"); await sleep(200);
    await pg.selectOption("#g-type", "how_to_guide"); await pg.fill("#g-author", "Kalpna Thakur"); await pg.uncheck("#g-research");
    // the page notes every time the live panel is shown (Demo mode writes fast, so checking now and then could miss it)
    await pg.evaluate(() => { window.__liveSeen = 0; const el = document.querySelector("#g-live"); new MutationObserver(() => { if (!el.classList.contains("hidden") && el.querySelector("#g-live-body")?.textContent.trim()) window.__liveSeen++; }).observe(el, { attributes: true, subtree: true, childList: true, characterData: true }); });
    await pg.click("#g-run");
    let live = false; await until(async () => { if (await pg.isVisible("#g-live")) live = true;
      const err = await pg.locator("#g-status.err, #g-out .err").first().innerText().catch(() => ""); if (err) throw new Error(`Writing stopped: ${err.slice(0, 200)}`);
      return (await pg.locator("#g-out .gate").count()) > 0; }, 180000, "the page to be written");
    const r = await pg.evaluate(async () => { const st = await import("/js/store.js"), c = (await st.get("contents:" + document.querySelector("#site-select").value))[0]; return { reader: (c.payload.body_markdown.match(/\breaders?\b/gi) || []).length, note: c.report.warnings.some(w => /word rules/.test(w)) }; });
    live = live || (await pg.evaluate(() => window.__liveSeen)) > 0; must(live, "The live writing panel never appeared"); must(r.reader === 0 && r.note, `The rule wasn't applied (${r.reader} times “reader” left)`); return "rule applied";
  });
  await check("My pages: AI shorten, then undo", async () => {
    await pg.click("nav button[data-v=library]"); await sleep(800); await pg.locator("#lib-out [data-open]").first().click(); await sleep(1200);
    if (!(await pg.locator("#lib-view [data-e=markdown]").isVisible())) { await pg.locator("#lib-view button", { hasText: "Edit" }).first().click(); await sleep(600); }
    const ed = pg.locator("#lib-view [data-e=markdown]"), v = await ed.inputValue(), para = v.split("\n\n").find(x => x.split(" ").length > 25 && !x.startsWith("#")), a = v.indexOf(para);
    await ed.evaluate((t, [x, y]) => { t.focus(); t.setSelectionRange(x, y); }, [a, a + para.length]);
    await pg.selectOption("#lib-view [data-aiact]", "shorten"); await pg.click("#lib-view [data-airun]"); await sleep(2500);
    must((await ed.inputValue()) !== v, "Shorten didn't change the text"); await pg.click("#lib-view [data-aiundo]"); await sleep(300); must((await ed.inputValue()) === v, "Undo didn't restore the text");
  });
  await check("Editor pass: vague sections are made specific (tracked changes)", async () => {
    const r = await pg.evaluate(async () => {
      const st = await import("/js/store.js"), S = await import("/js/services.js"), id = +document.querySelector("#site-select").value, key = "contents:" + id, all = await st.get(key);
      const vague = "## Why captions matter\n\nCaptions play a crucial role for various businesses. They can help you unlock valuable insights and streamline your workflow. In this section we will explore the many ways captions enhance your videos. Captions are essential for growth, and it's important to choose the right tools. A wide range of teams leverage them to elevate engagement.\n\n";
      all[0].payload.body_markdown = all[0].payload.body_markdown.replace(/^## /m, vague + "## "); await st.set(key, all);
      const res = await S.sharpenPage(id, all[0].id), after = (await st.get(key))[0];
      return { changes: res.changes, kept: res.report.sections.filter(x => x.kept).map(x => `${x.heading} ${x.before}→${x.after}`), refresh: !!after.refresh && /specific/i.test(after.refresh.instruction || ""), why: res.message || "" }; });
    must(r.changes > 0 && r.refresh, `Nothing to review: ${r.why}`); must(r.kept.some(x => /Why captions matter/.test(x)), `The vague section wasn't rewritten (${r.kept.join(", ")})`); return r.kept.join(", ");
  });
  await check("Before writing: searches Google and reads the pages that rank", async () => {
    const r = await pg.evaluate(async () => {
      const WS = await import("/js/websearch.js"), S = await import("/js/services.js"); WS.saveSearchSettings({ provider: "serper", key: "test-key" });
      try { const x = await S.researchPreview(+document.querySelector("#site-select").value, "record screen mac with sound"); return { via: x.sources.map(s => s.via), paa: (x.google?.questions || []).map(q => q.question), notes: x.notes }; }
      finally { WS.saveSearchSettings({ provider: "tavily", key: "" }); } });
    must(r.via.filter(v => /^Google #\d/.test(v)).length === 1, `Google's pages weren't read: ${r.via.join(", ")} ${r.notes.join(" ")}`);
    must(r.paa.includes("How do I record my screen with sound?"), "Google's “People also ask” questions were missing"); return r.via.join(", ");
  });
  await check("Stronger free AI: weak sections are written twice and the better kept", async () => {
    const r = await pg.evaluate(async () => {
      const L = await import("/js/llm.js"), S = await import("/js/services.js"), st = L.getSettings(); L.saveSettings({ ...st, localQuality: "best" });
      try { const it = await S.generate(+document.querySelector("#site-select").value, { keyword: "how to trim a screen recording", intent: "how_to", page_type: "how_to_guide", author: "K T", research: false, override_duplicate: true });
        const sec = { h2: "Trim it", h3: [] }, weak = S.sectionQuality("## Trim it\n\nIt plays a crucial role for various teams. It can help you unlock valuable insights. It is essential to pick the right tools.", sec, 150, "trim"),
          strong = S.sectionQuality("## Trim it\n\nOpen QuickTime Player and choose Edit > Trim. For example, cut the first 5 seconds of a 3-minute demo. Drag the yellow handles, then click Trim and save as MOV.\n\n1. Open the file.\n2. Press Command+T.\n3. Drag the handles and click Trim.\n\nA 1080p file of 3 minutes saves in about 10 seconds on an M1 Mac, and the trimmed copy keeps its sound.", sec, 150, "trim");
        return { bo2: (it.report || it).best_of_two?.length || 0, weak: weak.score, strong: strong.score }; }
      finally { L.saveSettings({ ...L.getSettings(), localQuality: "" }); } });
    must(r.bo2 > 0, "No section was written twice"); must(r.strong > r.weak + 20, `The quality score can't tell a weak section from a strong one (${r.weak} vs ${r.strong})`); return `${r.bo2} sections compared; scores ${r.weak} vs ${r.strong}`;
  });
  await check("Sentence polish: vague sentences are rewritten one by one", async () => {
    const r = await pg.evaluate(async () => { const S = await import("/js/services.js"), SP = await import("/js/specific.js");
      const md = "## Set up recording\n\nOpen the app from the Dock. Recording plays a crucial role for various teams and can help unlock valuable insights. Pick the screen you want and press Record to start.";
      const x = await S.sharpenSentences(md, { s: { name: "Acme" }, keyword: "screen recording", heading: "Set up recording", ground: "" });
      return { changed: x.changed, vagueLeft: SP.scoreSection(x.md.replace(/^## .*\n/, "")).vague.length, md: x.md }; });
    must(r.changed === 1 && r.vagueLeft === 0, `Not sharpened (${r.changed} changed, ${r.vagueLeft} vague left): ${r.md.slice(0, 200)}`);
  });
  await check("Rating a draft teaches a rule", async () => {
    await pg.click("#lib-view [data-rbad]"); await pg.check("#lib-view [data-rr=generic]"); await pg.click("#lib-view [data-rsave]"); await sleep(1000);
    const n = await pg.evaluate(async () => (await (await import("/js/teach.js")).get(+document.querySelector("#site-select").value)).rules.length); must(n >= 2, `Expected 2 rules, found ${n}`);
  });
  await check("Compare: the same page written again, shown side by side", async () => {
    const r = await pg.evaluate(async () => { const S = await import("/js/services.js"), st = await import("/js/store.js"), id = +document.querySelector("#site-select").value, first = (await st.get("contents:" + id)).at(-1);
      const x = await S.compareWrite(id, first.id, "mock"), all = await st.get("contents:" + id), b = all.find(c => c.id === x.b), sum = S.compareSummary(b);
      return { linked: b.compare_of === first.id, provider: b.written_with?.provider, score: typeof sum.specific }; });
    must(r.linked && r.provider === "mock" && r.score === "number", JSON.stringify(r));
    await pg.click("nav button[data-v=library]"); await sleep(800);
    await pg.evaluate(async () => { const id = +document.querySelector("#site-select").value, st = await import("/js/store.js"), c = (await st.get("contents:" + id)).find(x => x.compare_of); document.querySelector(`[data-open="${c.id}"]`).click(); }); await sleep(1200);
    await pg.locator("#lib-view [data-cmpopen]").click(); await sleep(1200);
    must(await pg.locator("#lib-view .cmp-cols").isVisible(), "The comparison screen didn't open");
  });
  await check("My pages: stage filters and scheduled sending", async () => {
    await pg.click("nav button[data-v=library]"); await sleep(800); await pg.click("[data-libf=approved]"); await sleep(300);
    must(/Nothing matches/.test(await pg.innerText("#lib-table")), "The Approved filter should be empty");
    await pg.click("[data-libf=all]");
    const err = await pg.evaluate(async () => { const S = await import("/js/services.js"), st = await import("/js/store.js"), id = +document.querySelector("#site-select").value, c = (await st.get("contents:" + id))[0];
      try { await S.setPublishOn(id, c.id, { date: "2030-01-01" }); return ""; } catch (e) { return e.message; } });
    must(/Approve the page first/.test(err), "A page that isn't approved could be scheduled");
  });
  await check("Backups, guided tour and learning from Google", async () => {
    const r = await pg.evaluate(async () => { const BK = await import("/js/backup.js"), S = await import("/js/services.js"); const t = await BK.take("weekly"), l = await BK.list(), d = await BK.download(l[0].id);
      const wp = await S.writtenPerformance(+document.querySelector("#site-select").value); return { took: !!t, n: l.length, json: d.text.startsWith("{"), source: wp.source }; });
    must(r.took && r.n >= 1 && r.json, "Backup not saved: " + JSON.stringify(r)); must(r.source === "", "Google data appeared from nowhere");
    await pg.click("nav button[data-v=generate]"); await sleep(400); await pg.click("#g-tour"); await sleep(800);
    must(await pg.locator(".tour-pop").isVisible(), "The tour didn't start"); await pg.keyboard.press("Escape"); await sleep(300); must(!(await pg.locator(".tour-pop").count()), "The tour didn't close");
  });
  await check("Trupeer setup, weekly AI trend and help pages", async () => {
    const r = await pg.evaluate(async () => { const S = await import("/js/services.js"), st = await import("/js/store.js"), id = +document.querySelector("#site-select").value;
      const a = await S.applyPreset(id, "trupeer"), again = await S.applyPreset(id, "trupeer"), site = (await st.get("sites")).find(x => x.id === id);
      const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), rows = [];
      for (const [w, m] of [[14, false], [7, true], [0, true]]) rows.push({ prompt: "q", engine: "demo", mentioned: m, brands: ["Loom"], checked_at: day(w), at: Date.now() - w * 864e5, run_id: "r" + w });
      const sm = S.visSummary(rows, site.url, { brand: "Trupeer", competitors: ["Loom"] });
      return { a, again, tone: !!site.style?.tone, weeks: sm.weekly.weeks.length, brands: sm.weekly.brands.map(b => b.name).join(",") }; });
    must(r.a.facts > 5 && r.a.documents === 2 && r.a.keywords > 10 && r.tone, "Setup not applied: " + JSON.stringify(r.a));
    must(r.again.documents === 0 && r.again.facts === 0, "Applying the setup twice duplicated things");
    must(r.weeks >= 2 && r.brands === "Trupeer,Loom", `Weekly trend wrong: ${r.weeks} weeks, ${r.brands}`);
    await pg.click("nav button[data-v=generate]"); await sleep(300); await pg.click(".help-btn[data-help=generate]"); await sleep(300);
    must(await pg.isVisible("#help-panel") && /How to use it/.test(await pg.innerText("#help-panel")), "Help didn't open"); await pg.keyboard.press("Escape"); await sleep(200);
    must(!(await pg.isVisible("#help-panel")), "Help didn't close");
  });
  await check("Core logic: learning from edits, rules, what ranks, freshness, specificity, built-in AI helpers, plan and numbers checks", async () => {
    const r = await pg.evaluate(async () => {
      const T = await import("/js/teach.js"), RS = await import("/js/research.js"), V = await import("/js/validators.js"), out = [];
      const d = "# T\n\nIn today’s fast-paced world, users need a way to record.\n\nUsers can press a key to start now.\n\nUsers then pick an area to record.", f = "# T\n\nTeams need a way to record.\n\nTeams can press a key to start now.\n\nTeams then pick an area to record.";
      const rules = T.rulesFromEdit(d, f); if (!rules.some(x => /teams.*users/i.test(x))) out.push("word swap not learned: " + rules.join("; "));
      if (T.rulesFromEdit(d, d).length) out.push("rules learned from an unchanged page");
      const sw = T.applySwaps("Users and [users](https://x.com/users) and superusers", [{ from: "users", to: "teams" }]).text; if (sw !== "Teams and [teams](https://x.com/users) and superusers") out.push("swap wrong: " + sw);
      const six = { sources: [1, 2, 3, 4, 5, 6].map(n => ({ n, outline: ["## Record with QuickTime Player", "## How do I record audio?", "## Learn more"] })) };
      const cv = RS.coverage(six, "x"); if (!cv || cv.must_cover[0].pages !== 6 || cv.must_cover.some(t => /learn more/i.test(t.topic))) out.push("coverage wrong");
      const y = new Date().getFullYear(), ck = V.check({ title_tag: `Best tools in ${y - 2}`, h1: "x", meta_description: "x".repeat(150), slug: "a", body_markdown: "# x\n\nFounded in 2019.", faqs: [] }, "tools", "blog_post", new Set(), "K", {});
      if (ck.checks.find(c => c.id === "freshness")?.status === "pass") out.push("old year in the title not flagged");
      const LL = await import("/js/llm.js"), lp = "Then click Save to keep the captions in your video. ", lt = "## Step 2\n\nOpen the editor first. " + lp.repeat(5);
      if (lt.slice(0, LL.findLoop(lt)) !== "## Step 2\n\nOpen the editor first. " + lp) out.push("repetition loop not trimmed");
      if (LL.findLoop("| ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |") !== -1) out.push("a table row was taken for a loop");
      if (LL.resolveLocalModel("Qwen3.5-4B-q4f16_1-MLC", { ok: true, f16: false }) !== "Qwen3.5-4B-q4f32_1-MLC") out.push("no 32-bit model for chips without 16-bit maths");
      if (LL.recommendLocalModel({ ok: true, memoryGB: 4 })?.id !== "Qwen3.5-2B-q4f16_1-MLC") out.push("wrong model suggested for 4 GB");
      const SV = await import("/js/services.js");
      const so = SV.strengthenOutline([{ h2: "Record your screen", h3: [] }, { h2: "Share the video", h3: [] }], ["Record screen with sound", "Edit and trim the recording", "Share the video link"]);
      if (!so.added.includes("Edit and trim the recording") || so.added.includes("Share the video link")) out.push("plan strengthening wrong: " + so.added.join("; "));
      const inv = SV.inventedNumbers("Teams save 47% of their time. It takes 5 minutes. Used by 300 users [SOURCE NEEDED: count]. Over 2,000 customers use it.", "about 2000 customers");
      if (inv.map(x => x.number).join("|") !== "47%") out.push("made-up numbers check wrong: " + inv.map(x => x.number).join("|"));
      if (!SV.introProblems("In today's fast-paced world, " + "many words here ".repeat(30), "trim video")) out.push("a bad introduction wasn't caught");
      const SP = await import("/js/specific.js"), sp = SP.analyse("# T\n\nIntro line that is short.\n\n## Vague\n\nIt plays a crucial role for various teams. It can help you unlock valuable insights. In this guide we will explore many ways it helps. It is essential to pick the right tools.\n\n## Concrete\n\nOpen Settings > Captions and pick English. For example, a 10-minute video takes about 2 minutes to caption.\n\n1. Click Record.\n2. Press Alt+S to stop.", { keyword: "captions" });
      const vg = sp.sections.find(x => x.heading === "Vague"), cc = sp.sections.find(x => x.heading === "Concrete");
      if (!vg || !cc || vg.score >= 50 || cc.score < 75) out.push(`specificity scores wrong (vague ${vg?.score}, concrete ${cc?.score})`);
      return out; });
    must(!r.length, r.join(" | "));
  });
  await check("Landing page and sign-in (accounts on) lead to Home", async () => {
    const p2 = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); await p2.route("**/fonts.g*/**", r => r.abort());
    await p2.goto(`http://localhost:${ACC_PORT}/app`, { waitUntil: "domcontentloaded" }); await sleep(2000);
    must(await p2.isVisible("#lp-title"), "The landing page didn't show");
    await p2.fill("#gs-c", "setup-123"); await p2.fill("#gs-n", "Test Owner"); await p2.fill("#gs-e", "owner@example.com"); await p2.fill("#gs-p", "long-password-1"); await p2.fill("#gs-w", "Test"); await p2.click("#gate-card button[type=submit]");
    await until(async () => !(await p2.isVisible("#gate")), 20000, "sign-in");
    must(/Home/.test(await p2.evaluate(() => document.querySelector("nav button[aria-current=true]")?.innerText || "")), "Didn't arrive at Home");
  });
  await check("No page errors anywhere", async () => { must(!errors.length, errors.slice(0, 3).join(" | ")); });

  await browser.close(); site.close(); fakeGoogle.close(); procs.forEach(p => p.kill());
  const bad = results.filter(r => !r.ok);
  console.log(`\n${results.length - bad.length} of ${results.length} checks passed.`);
  process.exit(bad.length ? 1 : 0);
}
main().catch(e => { console.error(e); procs.forEach(p => p.kill()); process.exit(1); });
