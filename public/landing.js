// landing.js - the front page: old links that carried app data (invites, Google sign-in returns) go on to the dashboard,
// and the example draft ticks off its checks once, then shows it's ready to publish.
if (/^#(invite=|gsc|ga4|report|view=)/.test(location.hash) || new URLSearchParams(location.search).has("nowizard")) location.replace("/app" + location.search + location.hash);
(() => {
  const items = [...document.querySelectorAll("#checks li")], v = document.getElementById("verdict"), t = document.getElementById("v-text"), c = document.getElementById("v-count");
  if (!items.length || !v) return;
  const finish = () => { items.forEach(li => li.classList.add("ok")); c.textContent = `${items.length} of ${items.length} passed`; t.textContent = "Ready to publish"; v.classList.add("ready"); };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
  let i = 0; const step = () => { if (i < items.length) { items[i].classList.add("ok"); i++; c.textContent = `${i} of ${items.length} passed`; setTimeout(step, 520); } else finish(); };
  const card = v.closest(".draft");   // start ticking once the card is on screen
  if (!("IntersectionObserver" in window) || !card) { setTimeout(step, 700); return; }
  const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); setTimeout(step, 400); } }, { threshold: .4 });
  io.observe(card);
})();
// "Plan this page": open the dashboard's Write a page with the search filled in
document.querySelectorAll("form[data-try]").forEach(f => f.addEventListener("submit", e => { e.preventDefault(); const q = f.querySelector("input").value.trim(); if (q) location.href = "/app#write=" + encodeURIComponent(q); }));
document.querySelectorAll("[data-ex]").forEach(b => b.addEventListener("click", () => { const i = document.getElementById("try-q"); i.value = b.textContent; i.focus(); }));
// the top bar gets a line once the page scrolls
{ const top = document.getElementById("top"), on = () => top && top.classList.toggle("scrolled", scrollY > 8); addEventListener("scroll", on, { passive: true }); on(); }
// ---------- motion (skipped entirely when the visitor asks for reduced motion) ----------
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
// sections animate once as they come into view; numbers count up; lists come in one item after another
{
  document.querySelectorAll(".checks.reveal").forEach(c => c.querySelectorAll("li").forEach((li, k) => li.style.setProperty("--k", k % 5 + Math.floor(k / 5))));
  document.querySelectorAll(".ais.reveal li, .watch.reveal li").forEach((li, k, all) => { li.style.transitionDelay = `${(k % 6) * 70}ms`; });
  const count = el => { const end = +el.dataset.count, t0 = performance.now(), dur = 1100; const f = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(end * e); if (p < 1) requestAnimationFrame(f); }; el.textContent = "0"; requestAnimationFrame(f); };
  const show = el => { el.classList.add("in"); if (!calm) el.querySelectorAll("[data-count]").forEach(count); if (el.matches("[data-count]") && !calm) count(el); };
  const els = document.querySelectorAll(".reveal");
  if (calm || !("IntersectionObserver" in window)) els.forEach(e => e.classList.add("in"));
  else { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px", threshold: .12 }); els.forEach(e => io.observe(e)); }
}
// the dashboard picture tilts back and settles flat as you scroll to it
{
  const fig = document.querySelector("[data-tilt]");
  if (fig && !calm) { let q = 0; const upd = () => { q = 0; const r = fig.getBoundingClientRect(), t = Math.max(0, Math.min(1, (r.top - innerHeight * 0.2) / (innerHeight * 0.55))); fig.style.setProperty("--tilt", t.toFixed(3)); };
    addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(upd); }, { passive: true }); addEventListener("resize", upd); upd(); }
}
// (the search box no longer types example searches; it stays still)
// the closing panel and the example draft keep a little life; everything else stays still once it has arrived
// ---------- gallery: four screens that play in turn; the dot under the current one fills as it plays ----------
{
  const g = document.querySelector("[data-gallery]");
  if (g) {
    const slides = [...g.querySelectorAll(".g-slide")], dots = [...g.querySelectorAll(".g-dot")], cap = g.querySelector(".g-cap"), play = g.querySelector("[data-play]");
    const DUR = 5500; let cur = 0, timer = null, userPaused = calm, hovering = false, visible = true;
    const go = i => { cur = (i + slides.length) % slides.length;
      slides.forEach((s, k) => { s.classList.toggle("on", k === cur); s.setAttribute("aria-hidden", String(k !== cur)); });
      dots.forEach((d, k) => { d.setAttribute("aria-selected", String(k === cur)); d.tabIndex = k === cur ? 0 : -1; const bar = d.querySelector("i"); bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = ""; });
      cap.textContent = dots[cur].dataset.cap; schedule(); };
    const running = () => !userPaused && !hovering && visible;
    const schedule = () => { clearTimeout(timer); g.classList.toggle("paused", !running()); if (running()) timer = setTimeout(() => go(cur + 1), DUR); };
    g.style.setProperty("--dur", DUR / 1000 + "s");
    dots.forEach((d, k) => { d.addEventListener("click", () => go(k));
      d.addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); go(cur + (e.key === "ArrowRight" ? 1 : -1)); dots[cur].focus(); } }); });
    play.addEventListener("click", () => { userPaused = !userPaused; play.setAttribute("aria-label", userPaused ? "Play the slideshow" : "Pause the slideshow"); if (!userPaused) go(cur); else schedule(); });
    if (userPaused) play.setAttribute("aria-label", "Play the slideshow");
    g.addEventListener("pointerenter", () => { hovering = true; schedule(); }); g.addEventListener("pointerleave", () => { hovering = false; go(cur); });
    if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); }, { threshold: .35 }).observe(g);
    go(0);
  }
}
// ---------- shelves: arrow buttons move one screenful; they dim at either end; cards slide in once ----------
document.querySelectorAll("[data-shelf]").forEach(sh => {
  const track = sh.querySelector(".shelf-track"), [prev, next] = sh.querySelectorAll(".paddle");
  [...track.children].forEach((c, k) => c.style.setProperty("--k", k));
  const upd = () => { const max = track.scrollWidth - track.clientWidth - 2; prev.disabled = track.scrollLeft <= 2; next.disabled = track.scrollLeft >= max; };
  const step = dir => { const card = track.children[0], gap = parseFloat(getComputedStyle(track).columnGap) || 20, per = Math.max(1, Math.floor(track.clientWidth / (card.offsetWidth + gap)));
    track.scrollBy({ left: dir * per * (card.offsetWidth + gap), behavior: calm ? "auto" : "smooth" }); };
  prev.addEventListener("click", () => step(-1)); next.addEventListener("click", () => step(1));
  track.addEventListener("scroll", () => requestAnimationFrame(upd), { passive: true }); addEventListener("resize", upd); upd();
  if (calm || !("IntersectionObserver" in window)) sh.classList.add("in");
  else { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { sh.classList.add("in"); io.disconnect(); } }, { threshold: .2 }); io.observe(sh); }
});
// ---------- "+" on a card opens its detail panel; Escape, the close button or a click outside closes it ----------
{
  const dlg = document.getElementById("mdl"), body = document.getElementById("mdl-body"); let opener = null;
  const close = () => { if (!dlg.open) return; if (calm) { dlg.close(); return; } dlg.classList.add("closing"); setTimeout(() => { dlg.classList.remove("closing"); dlg.close(); }, 240); };
  document.querySelectorAll("[data-modal]").forEach(b => b.addEventListener("click", () => {
    opener = b; body.innerHTML = document.getElementById(b.dataset.modal).innerHTML; const h = body.querySelector("h2"); if (h) h.id = "mdl-title";
    dlg.showModal(); dlg.querySelector("[data-close]").focus(); }));
  dlg.querySelector("[data-close]").addEventListener("click", close);
  dlg.addEventListener("cancel", e => { e.preventDefault(); close(); });
  dlg.addEventListener("click", e => { if (e.target === dlg) close(); });
  dlg.addEventListener("close", () => { opener && opener.focus(); });
}

// ---------- scroll-linked motion: reading progress, the steps line, feature pictures; headings by word; pointer light; FAQ ----------
{
  // headings split into words (the text stays whole for screen readers)
  const heads = [...document.querySelectorAll("section.block h2, .end h2")].filter(h => !h.closest(".draft"));
  if (!calm && "IntersectionObserver" in window) {
    heads.forEach(h => { if (h.children.length) return; const words = h.textContent.trim().split(/\s+/);
      h.setAttribute("aria-label", h.textContent.trim());
      h.innerHTML = `<span aria-hidden="true">${words.map((w, i) => `<span class="w" style="--i:${i}">${w.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]))}</span>`).join(" ")}</span>`;
      h.classList.add("split"); });
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .5 });
    heads.forEach(h => io.observe(h));
  }
  const top = document.getElementById("top"), steps = document.querySelector(".steps"), lis = steps ? [...steps.children] : [], rows = [...document.querySelectorAll(".row")];
  let q = 0;
  const frame = () => { q = 0; const vh = innerHeight, max = document.documentElement.scrollHeight - vh;
    if (top) top.style.setProperty("--p", max > 0 ? (scrollY / max).toFixed(4) : 0);
    if (steps) { const r = steps.getBoundingClientRect(), p = calm ? 1 : Math.max(0, Math.min(1, (vh * .85 - r.top) / (vh * .45)));
      lis.forEach((li, i) => { const f = Math.max(0, Math.min(1, p * lis.length - i)); li.style.setProperty("--f", f.toFixed(3)); li.classList.toggle("lit", f > .05); }); }
    if (!calm) rows.forEach(row => { const r = row.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return;
      row.style.setProperty("--py", (((r.top + r.height / 2) - vh / 2) * -.08).toFixed(1)); }); };
  addEventListener("scroll", () => { if (!q) q = requestAnimationFrame(frame); }, { passive: true }); addEventListener("resize", frame); frame();
  // a soft light that follows the pointer across cards
  if (!calm) document.querySelectorAll(".fcard, .acard, .checks-head .draft").forEach(c => c.addEventListener("pointermove", e => {
    const r = c.getBoundingClientRect(); c.style.setProperty("--mx", `${e.clientX - r.left}px`); c.style.setProperty("--my", `${e.clientY - r.top}px`); }));
  // FAQ answers open and close smoothly instead of jumping
  if (!calm) document.querySelectorAll(".faq details").forEach(d => { const sum = d.querySelector("summary");
    sum.addEventListener("click", e => { e.preventDefault(); if (d.dataset.anim) return; d.dataset.anim = 1;
      const from = d.offsetHeight; if (!d.open) d.open = true; else d.classList.add("shutting");
      const to = d.classList.contains("shutting") ? sum.offsetHeight : d.scrollHeight;
      const a = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: 320, easing: "cubic-bezier(.2,.7,.2,1)" });
      d.style.overflow = "hidden";
      a.onfinish = () => { if (d.classList.contains("shutting")) { d.open = false; d.classList.remove("shutting"); } d.style.overflow = ""; delete d.dataset.anim; }; }); });
}
