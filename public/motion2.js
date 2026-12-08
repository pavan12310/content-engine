// motion2.js - the second set of landing-page animations, added alongside motion.js without changing it:
//  activity ticker, underline under "quoted by AI.", proof cards drifting by the globe, tools strip, "ten tabs" tidying into one card,
//  a Google result that builds itself, a sideways week, before/after numbers, questions typed above the FAQ, section lines,
//  a top bar that steps aside while you read, a back-to-top ring, and a small burst on button clicks.
// With reduced motion everything shows finished and nothing moves on its own.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => 1 - Math.pow(1 - clamp(x), 3);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const once = (el, fn, threshold = .4) => { if (!el) return; if (!("IntersectionObserver" in window)) return fn();
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold }); io.observe(el); };
  // loops that repeat (typing demos) wait while their card is off screen, so nothing works in the background
  const onScreen = el => { if (el.__vis === undefined && "IntersectionObserver" in window) { el.__vis = true; new IntersectionObserver(es => { el.__vis = es[es.length - 1].isIntersecting; }).observe(el); } return el.__vis !== false; };
  const whileAway = async el => { while (!onScreen(el) || document.hidden) await wait(500); };
  const type = async (el, text, speed) => { for (let i = 1; i <= text.length; i++) { el.textContent = text.slice(0, i); await wait(speed + Math.random() * speed); } };

  // 4. proof cards drift a little with scroll
  const pfs = $$(".pf");
  if (pfs.length && !calm) { let q = 0; const f = () => { q = 0; const y = scrollY; pfs.forEach((p, i) => p.style.setProperty("--sy", (-y * [.12, .2, .08][i]).toFixed(1))); };
    addEventListener("scroll", () => { if (!q && scrollY < innerHeight * 1.2) q = requestAnimationFrame(f); }, { passive: true }); }

  // 1. tools strip: repeat the row so the loop is seamless
  const row = $(".logo-row"); if (row && !calm) { row.innerHTML += row.innerHTML.replace(/<span>/g, '<span aria-hidden="true">'); }

  // 6. eight tools fly into the one card as you scroll; its checklist ticks as they land
  const tidy = $("[data-tidy]");
  if (tidy) { const mess = $(".mess", tidy), bits = $$(".bit", tidy), one = $(".one", tidy), items = $$(".one li", tidy);
    const spots = [[6, 8, -8], [52, 4, 6], [14, 30, 5], [58, 26, -6], [4, 54, 9], [46, 50, -4], [22, 76, -5], [60, 74, 7]];
    const dots = ["#F0457F", "#FF5A36", "#FF8A3D", "#FFB547", "#F0457F", "#FF5A36", "#FF8A3D", "#FFB547"];
    bits.forEach((b, i) => { const [l, t, r] = spots[i % spots.length]; b.style.left = l + "%"; b.style.top = t + "%"; b.style.setProperty("--rot", r + "deg"); b.style.setProperty("--dot", dots[i]); });
    const aim = () => { const o = one.getBoundingClientRect(), m = mess.getBoundingClientRect();
      bits.forEach(b => { const cx = m.left + b.offsetLeft + b.offsetWidth / 2, cy = m.top + b.offsetTop + b.offsetHeight / 2;
        b.style.setProperty("--tx", (o.left + o.width * .22 - cx).toFixed(0) + "px"); b.style.setProperty("--ty", (o.top + o.height * .5 - cy).toFixed(0) + "px"); }); };
    // T runs 0 -> 1 over the whole play; each tool leaves in turn, slowly, and its row on the card ticks as it lands
    const N = bits.length, slot = .55 / N, fly = .45;
    const set = T => { one.style.setProperty("--t", clamp(T * 1.6).toFixed(3)); mess.style.setProperty("--t", T.toFixed(3));
      bits.forEach((b, i) => { const u = clamp((T - i * slot) / fly); b.style.setProperty("--t", (u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2).toFixed(3)); });
      items.forEach((li, i) => li.classList.toggle("on", T > .22 + i * .17)); };
    aim(); set(calm ? 1 : 0);
    // plays forward once the section is properly on screen; scroll back up past it and the tools fly back out to the board
    if (!calm) { let T = 0, goal = 0, raf = 0, last = 0, hold = 0;
      const step = n => { const dt = last ? n - last : 16; last = n;
        if (hold > 0) { hold -= dt; raf = requestAnimationFrame(step); return; }
        T = goal > T ? Math.min(goal, T + dt / 2600) : Math.max(goal, T - dt / 1800);   // in over about 2.6s, back out over about 1.8s
        aim(); set(T); raf = T !== goal ? requestAnimationFrame(step) : (last = 0, 0); };
      const want = g => { if (g === goal) return; if (g === 1 && T === 0) hold = 200; goal = g; if (!raf) raf = requestAnimationFrame(step); };
      let q = 0; const check = () => { q = 0; const r = mess.getBoundingClientRect();
        if (r.top < innerHeight * .55 && r.bottom > 0) want(1);   // in view: tidy up
        else if (r.top > innerHeight * .8) want(0); };          // section pushed back down the screen (scrolled up): scatter again
      addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(check); }, { passive: true }); check(); }
    addEventListener("resize", aim); }

  // 8. the Google result builds itself
  const gp = $("[data-gp]");
  if (gp) { const t = $("[data-gt]", gp), d = $("[data-gd]", gp), l = $("[data-gl]", gp), cs = $$("[data-gc]", gp);
    const T = "How to Make a Training Video in 5 Simple Steps", D = "Plan one task per video, record your screen, then edit the script so the voiceover fixes itself. Keep it under 3 minutes. Free checklist inside.";
    once(gp, async () => { if (calm) { t.textContent = T; d.textContent = D; l.classList.add("on"); cs.forEach(c => c.classList.add("on")); $("[data-gb]", gp)?.classList.add("on"); return; }
      await type(t, T, 18); cs[0].classList.add("on"); await type(d, D, 7); cs[1].classList.add("on"); await wait(250); l.classList.add("on"); await wait(400); cs[2].classList.add("on"); await wait(300); $("[data-gb]", gp)?.classList.add("on"); }); }

  // 5. the week: the line fills and each day lights as the section scrolls up (sideways on phones)
  const wk = $("[data-week]");
  if (wk) { const track = $(".wk-track", wk), lis = $$(".wk-track li", wk);
    const set = p => { track.style.setProperty("--w", p.toFixed(3)); lis.forEach((li, i) => li.classList.toggle("on", p >= i / (lis.length - 1) - .02)); };
    if (calm) set(1);
    else { let q = 0; const f = () => { q = 0; if (innerWidth < 900) { const max = wk.scrollWidth - wk.clientWidth; set(max > 0 ? Math.max(.08, wk.scrollLeft / max) : 1); return; }
        const r = wk.getBoundingClientRect(); set(clamp((innerHeight * .85 - r.top) / (innerHeight * .5))); };
      addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(f); }, { passive: true }); wk.addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(f); }, { passive: true }); addEventListener("resize", f); f(); } }

  // 9. before / after: bars grow and the numbers count up
  const ba2 = $("[data-ba2]");
  if (ba2) { const nums = $$("[data-to]", ba2);
    once(ba2, () => { ba2.classList.add("in"); nums.forEach(el => { const to = +el.dataset.to; if (calm) return; const t0 = performance.now();
      const f = t => { const k = ease((t - t0) / 1300); el.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(f); }; el.textContent = "0"; requestAnimationFrame(f); }); }, .35); }

  // 7. questions typed above the FAQ, answers flip up
  const ask = $("[data-ask]");
  if (ask) { const q = $("[data-aq]", ask), a = $("[data-aa]", ask);
    const QA = [["Is it free?", "Yes. Bring your own AI key, or use the free AI that runs in your browser."], ["Where is my data kept?", "In your own browser. Your keys never leave it."],
      ["Will Google penalise AI-written pages?", "Google rewards helpful pages, however they're written. Every draft is checked for that."], ["Does it publish by itself?", "Never without a person approving it."]];
    if (calm) { q.textContent = QA[0][0]; a.textContent = QA[0][1]; a.classList.add("on"); $(".caret", ask)?.remove(); }
    else once(ask, async () => { for (let i = 0; ; i = (i + 1) % QA.length) { await whileAway(ask); a.classList.remove("on"); q.textContent = ""; await wait(300);
      await type(q, QA[i][0], 32); await wait(350); a.textContent = QA[i][1]; a.classList.add("on"); await wait(3600); } }); }

  // 11. top bar steps aside while reading down; the current section lights in the menu; 12. back-to-top ring
  const top = $("#top"), links = $$(".bar nav a"), tt = $(".totop");
  const targets = links.map(a => { const id = a.getAttribute("href").slice(1), el = document.getElementById(id); return el && (el.closest("section") || el); });
  let lastY = scrollY, q = 0;
  const frame = () => { q = 0; const y = scrollY, dy = y - lastY; lastY = y;
    const planOpen = !!$("[data-hplan]:not([hidden])");
    if (top && !calm) { if (y < 120 || dy < -4 || planOpen) top.classList.remove("away"); else if (dy > 6) top.classList.add("away"); }
    let cur = -1; targets.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .4) cur = i; });
    links.forEach((a, i) => a.classList.toggle("cur", i === cur));
    if (tt) { const max = document.documentElement.scrollHeight - innerHeight; tt.style.setProperty("--p", max > 0 ? (y / max).toFixed(4) : 0); tt.classList.toggle("on", y > innerHeight * 1.2); } };
  addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(frame); }, { passive: true }); frame();
  top?.addEventListener("focusin", () => top.classList.remove("away"));
  tt?.addEventListener("click", () => { scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); $(".brand")?.focus({ preventScroll: true }); });

  // 13. a small coral burst when a button is pressed
  if (!calm) document.addEventListener("pointerdown", e => { const b = e.target.closest(".btn"); if (!b) return;
    const cols = ["#F0457F", "#FF5A36", "#FF8A3D", "#FFB547"];
    for (let i = 0; i < 10; i++) { const s = document.createElement("i"); s.className = "spark"; const a = Math.PI * 2 * i / 10 + Math.random() * .4, d = 26 + Math.random() * 22;
      Object.assign(s.style, { left: e.clientX - 3 + "px", top: e.clientY - 3 + "px" }); s.style.setProperty("--x", Math.cos(a) * d + "px"); s.style.setProperty("--y", Math.sin(a) * d + "px"); s.style.setProperty("--c", cols[i % 4]);
      document.body.append(s); setTimeout(() => s.remove(), 650); } });
})();
