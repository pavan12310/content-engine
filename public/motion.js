// motion.js - the landing page's product animations:
//  pinned "how it works" whose four scenes play as you scroll (site read, Google results into a plan, score gauges, ranking climb);
//  a draft that writes and checks itself; a before/after slider; an AI answer that quotes you; a plan preview in the hero;
//  magnetic buttons and a soft cursor light; feature-card previews; tally dots under the numbers; a wipe into the dashboard.
// With reduced motion everything shows in its finished state and nothing moves on its own.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) document.documentElement.classList.add("calm");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = x => 1 - Math.pow(1 - clamp(x), 3);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const once = (el, fn, threshold = .35) => { if (!el) return; if (!("IntersectionObserver" in window)) return fn();
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold }); io.observe(el); };
  // loops that repeat (typing demos) wait while their card is off screen, so nothing works in the background
  const onScreen = el => { if (el.__vis === undefined && "IntersectionObserver" in window) { el.__vis = true; new IntersectionObserver(es => { el.__vis = es[es.length - 1].isIntersecting; }).observe(el); } return el.__vis !== false; };
  const whileAway = async el => { while (!onScreen(el) || document.hidden) await wait(500); };
  const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

  // ---------- 10 (+2, 3, 5). pinned how-it-works ----------
  const pin = $("[data-pin]");
  if (pin) {
    const steps = $$(".psteps li", pin), scenes = $$(".scene", pin);
    const tiles = $$(".tiles i", pin), nRead = $("[data-n]", pin), res = $$(".res", pin), ol = $$(".o-l", pin);
    const gs = $$(".g", pin), note = $("[data-fixnote]", pin), rows = $$(".r", pin), me = $(".r.me", pin), pos = $("[data-pos]", pin), clicks = $(".clicks", pin);
    const render = p => {   // p: 0..1 through the whole pinned section
      const k = Math.min(3, Math.floor(p * 4)), q = clamp(p * 4 - k);
      steps.forEach((li, i) => { li.classList.toggle("on", i === k); li.style.setProperty("--f", i < k ? 1 : i === k ? q.toFixed(3) : 0); });
      scenes.forEach((s, i) => s.classList.toggle("on", i === k));
      const at = i => i < k ? 1 : i > k ? 0 : q;
      // read: pages light up one by one
      const r = at(0), lit = Math.round(r * 1.15 * tiles.length); tiles.forEach((t, i) => t.classList.toggle("on", i < lit)); nRead.textContent = Math.min(tiles.length, lit) * 4;
      // plan: a scan passes each result, the outline fills in
      const pl = at(1); res.forEach((e, i) => e.style.setProperty("--scan", clamp(pl * 1.6 * res.length - i).toFixed(3)));
      ol.forEach((e, i) => e.classList.toggle("on", pl > .35 + i * .12));
      // write and check: gauges fill; one dips below its minimum, then gets fixed
      const sc = at(2);
      gs.forEach((g, i) => { const v = +g.dataset.v, min = +g.dataset.min, dip = g.dataset.dip;
        let x = ease(sc * 1.6 - i * .08) * v; if (dip) x = sc < .55 ? ease(sc * 1.6 - i * .08) * 58 : 58 + ease((sc - .55) / .3) * (v - 58);
        g.style.setProperty("--v", x.toFixed(1)); $("b", g).textContent = Math.round(x); g.classList.toggle("low", x < min && x > 1); });
      note.classList.toggle("on", sc > .6);
      // measure: your page climbs from #9 to #2 and clicks rise
      const m = at(3), step = Math.round(ease(m * 1.3) * 3), slot = 4 - step;   // slot 4 -> 1
      rows.forEach(row => { if (row === me) return; const base = +row.style.getPropertyValue("--r"); row.style.top = `${(base >= slot ? base + 1 : base) * 44}px`; });
      me.style.top = `${slot * 44}px`; pos.textContent = "#" + [9, 6, 4, 2][step];
      clicks.style.setProperty("--c", ease(m * 1.2).toFixed(3));
    };
    if (calm) { render(.999); steps.forEach(li => li.classList.add("on")); scenes.forEach(s => s.classList.add("on")); [0, 1, 2, 3].forEach(() => {}); }
    else { let q = 0; const f = () => { q = 0; const r = pin.getBoundingClientRect(), total = r.height - innerHeight; render(clamp(-r.top / Math.max(1, total), 0, .9999)); };
      addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(f); }, { passive: true }); addEventListener("resize", f); f(); }
  }

  // ---------- 1. a draft that writes and checks itself ----------
  const live = $("[data-live]");
  if (live) {
    const body = $("[data-body]", live), st = $("[data-st]", live);
    const FINAL = `<h4>How to make a training video</h4>
      <p>Plan one task per video, write the steps, record your screen, then edit the script so the voiceover fixes itself.</p>
      <p><span class="flag fixed">Keep it under 3 minutes: completion drops sharply after that</span><span class="chip cite">[2] Wistia</span></p>
      <p>Teams that switched to short videos answered <span class="chip ph">[ADD DATA: your % fewer tickets]</span> fewer support tickets.</p>`;
    const run = async () => {
      if (calm) { body.innerHTML = FINAL; st.textContent = "Ready for review"; st.classList.add("done"); return; }
      for (;;) { await whileAway(live);
        body.innerHTML = ""; st.textContent = "Writing…"; st.classList.remove("done");
        const type = async (el, text, speed = 16) => { const c = document.createElement("span"); c.className = "caret";
          for (let i = 1; i <= text.length; i++) { el.textContent = text.slice(0, i); el.append(c); await wait(speed + Math.random() * 18); } c.remove(); };
        const h4 = document.createElement("h4"); body.append(h4); await type(h4, "How to make a training video", 28);
        const p1 = document.createElement("p"); body.append(p1); await type(p1, "Plan one task per video, write the steps, record your screen, then edit the script so the voiceover fixes itself.");
        const p2 = document.createElement("p"); const s2 = document.createElement("span"); s2.className = "flag"; p2.append(s2); body.append(p2);
        await type(s2, "Training videos are really important and can help in many ways.");
        await wait(350); st.textContent = "Checking…"; s2.classList.add("vague");
        const why = document.createElement("span"); why.className = "chip ph"; why.textContent = "vague"; p2.append(why); await wait(1200);
        why.remove(); s2.classList.remove("vague"); await type(s2, "Keep it under 3 minutes: completion drops sharply after that", 10); s2.classList.add("fixed");
        const c2 = document.createElement("span"); c2.className = "chip cite"; c2.textContent = "[2] Wistia"; p2.append(c2); await wait(600);
        const p3 = document.createElement("p"); body.append(p3); await type(p3, "Teams that switched to short videos answered 40% fewer support tickets.");
        await wait(300); p3.innerHTML = 'Teams that switched to short videos answered <span class="chip ph">[ADD DATA: your % fewer tickets]</span> fewer support tickets.';
        const note = document.createElement("span"); note.className = "chip ok"; note.textContent = "number had no source: placeholder added"; p3.append(note);
        await wait(900); st.textContent = "Ready for review"; st.classList.add("done");
        await wait(5200);
      }
    };
    once(live, run);
  }

  // ---------- 4. before / after slider (nudges itself once so people see it moves) ----------
  const ba = $("[data-ba]");
  if (ba) { const box = $(".ba-box", ba), r = $("input", ba), set = v => box.style.setProperty("--x", v + "%");
    r.addEventListener("input", () => set(r.value)); set(r.value);
    if (!calm) once(ba, async () => { for (const v of [50, 78, 22, 50]) { const from = +r.value, t0 = performance.now();
      await new Promise(res => { const f = t => { const k = ease((t - t0) / 700); r.value = from + (v - from) * k; set(r.value); k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); }); await wait(250); } }, .6); }

  // ---------- 6. an AI answer that quotes your page ----------
  const chat = $("[data-chat]");
  if (chat) { const ans = $("[data-ans]", chat);
    const TXT = "Most training videos work best at 2 to 3 minutes. Cover one task, show each step on screen, and let viewers replay it. Completion drops sharply after about 3 minutes";
    const SRC = ' <span class="src glow">yoursite.com</span>';
    const run = async () => { if (calm) { ans.innerHTML = esc(TXT) + "." + SRC; return; }
      for (;;) { await whileAway(chat); ans.textContent = ""; const words = TXT.split(" ");
        for (let i = 0; i < words.length; i++) { ans.textContent += (i ? " " : "") + words[i]; await wait(45 + Math.random() * 50); }
        ans.innerHTML = esc(TXT) + "." + SRC; await wait(1600); $(".src", ans)?.classList.remove("glow"); await wait(5500); } };
    once(chat, run); }

  // ---------- 7. hero: "Plan this page" shows a quick plan first ----------
  const hform = $(".hero form[data-try]"), hp = $("[data-hplan]");
  if (hform && hp) {
    const col = hp.closest(".globe-col");
    const titleCase = s => s.charAt(0).toUpperCase() + s.slice(1);
    hform.addEventListener("submit", async e => {
      const q = hform.querySelector("input").value.trim(); if (!q) return;
      e.preventDefault(); e.stopImmediatePropagation();
      $("[data-hk]", hp).innerHTML = `Plan for <b>${esc(q)}</b>`;
      const items = [["Answer first", `${titleCase(q)}: the short answer in the first paragraph`], ["Sections", "The steps, in order, with an example for each"],
        ["Sections", "Common mistakes, and how to avoid them"], ["Questions people ask", "How long does it take? What do I need?"], ["Sources to read", "The 5 pages ranking now, and People also ask"]];
      const body = $("[data-hb]", hp); body.innerHTML = ""; let last = "";
      items.forEach(([h, t]) => { if (h !== last) { const x = document.createElement("h4"); x.textContent = h; body.append(x); last = h; } const p = document.createElement("p"); p.className = "hp-i"; p.textContent = t; body.append(p); });
      const go = $("[data-hgo]", hp); go.href = "/app#write=" + encodeURIComponent(q); go.classList.remove("on");
      hp.hidden = false; hp.classList.remove("in"); void hp.offsetWidth; hp.classList.add("in"); col.classList.add("planning");
      if (innerWidth < 900) hp.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      for (const p of $$(".hp-i", hp)) { await wait(calm ? 0 : 380); p.classList.add("on"); }
      await wait(calm ? 0 : 300); go.classList.add("on"); go.focus({ preventScroll: true });
    }, true);
    $("[data-hx]", hp).addEventListener("click", () => { hp.hidden = true; col.classList.remove("planning"); });
  }

  // ---------- 8. magnetic buttons and a soft cursor light in the hero ----------
  if (!calm && matchMedia("(pointer: fine)").matches) {
    $$(".btn").forEach(b => { if (b.closest("form")) return; b.classList.add("mag");
      b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px,${(e.clientY - r.top - r.height / 2) * .28}px)`; });
      b.addEventListener("pointerleave", () => { b.style.transform = ""; }); });
    const glow = $(".cglow"), hero = $(".hero");
    if (glow && hero) { let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
      const tick = () => { x += (tx - x) * .12; y += (ty - y) * .12; glow.style.transform = `translate(${x}px,${y}px)`; raf = Math.abs(tx - x) + Math.abs(ty - y) > .5 ? requestAnimationFrame(tick) : 0; };
      addEventListener("pointermove", e => { tx = e.clientX; ty = e.clientY; const r = hero.getBoundingClientRect(); glow.classList.toggle("on", e.clientY > r.top && e.clientY < r.bottom); if (!raf) raf = requestAnimationFrame(tick); }, { passive: true }); }
  }

  // ---------- 9. feature cards: a tiny live readout on hover ----------
  const DEMOS = { "Site health": ["Checking 42 pages…", "3 problems found", "Fixed: 2 of 3"], "Content decay": ["Clicks −38% on 2 pages", "Update drafted", "Ready to review"],
    "Teach the AI": ["Your edit: “cut the intro”", "New rule learned", "Applied to every draft"], "Compare two AIs": ["Claude: 91", "ChatGPT: 87", "Keeping Claude's"],
    "Calendar and approvals": ["Idea → Brief", "Brief → Writing", "Approved ✓"], "Knowledge base": ["12 facts added", "Used in 4 drafts", "0 invented numbers"],
    "Publishing": ["Approved ✓", "Sent to WordPress", "Indexed by Google"], "Weekly email": ["Monday 9:00", "3 things changed", "2 to-dos for you"] };
  $$(".fcard").forEach(c => { const t = $("h3", c)?.textContent.trim(), lines = DEMOS[t]; if (!lines) return;
    const d = document.createElement("div"); d.className = "f-demo"; d.setAttribute("aria-hidden", "true"); d.innerHTML = `<span>${esc(lines[0])}</span>`; c.append(d);
    let timer = 0, i = 0; const sp = $("span", d);
    const startCycle = () => { if (calm || timer) return; i = 0; sp.textContent = lines[0]; timer = setInterval(() => { i = (i + 1) % lines.length; sp.textContent = lines[i]; }, 1100); };
    const stop = () => { clearInterval(timer); timer = 0; };
    c.addEventListener("pointerenter", startCycle); c.addEventListener("pointerleave", stop); c.addEventListener("focusin", startCycle); c.addEventListener("focusout", stop); });

  // ---------- 11. tally dots under each number ----------
  $$(".facts b[data-count]").forEach(b => { const n = +b.dataset.count, t = document.createElement("div"); t.className = "tally"; t.setAttribute("aria-hidden", "true");
    t.innerHTML = "<i></i>".repeat(n); b.parentElement.append(t);
    const dots = $$("i", t); if (calm) return dots.forEach(d => d.classList.add("on"));
    once(t, () => dots.forEach((d, i) => setTimeout(() => d.classList.add("on"), 150 + i * (900 / n))), .6); });

  // ---------- 12. a coral wipe into the dashboard ----------
  const wipe = $(".wipe");
  if (wipe && !calm) document.addEventListener("click", e => {
    const a = e.target.closest("a[href^='/app']"); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); const r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    wipe.style.setProperty("--wx", x + "px"); wipe.style.setProperty("--wy", y + "px"); wipe.style.setProperty("--ws", Math.ceil(far / 5) + 2);
    wipe.classList.add("go"); setTimeout(() => { location.href = a.href; }, 620);
  });
  addEventListener("pageshow", () => wipe && wipe.classList.remove("go"));   // coming back with the Back button
})();
