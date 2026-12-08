// tour.js - short guided tours: a spotlight on one part of the screen at a time, with a note on what it's for.
// Each tour runs once (remembered in this browser) and can be started again from its "Take the tour" link.
const KEY = id => `ce-tour-${id}`;
export const tourDone = id => { try { return localStorage.getItem(KEY(id)) === "1"; } catch { return false; } };
const markDone = id => { try { localStorage.setItem(KEY(id), "1"); } catch { } };
let active = null;

// steps: [{ el: "#selector" or () => element, title, text }]; steps whose element isn't on screen are skipped
export function runTour(id, steps, { onDone = () => {} } = {}) {
  if (active) active.close(false);
  const list = steps.filter(s => find(s));
  if (!list.length) return;
  let i = 0;
  const spot = document.createElement("div"); spot.className = "tour-spot"; spot.setAttribute("aria-hidden", "true");
  const pop = document.createElement("div"); pop.className = "tour-pop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-live", "polite"); pop.setAttribute("aria-label", "Guided tour");
  document.body.append(spot, pop);
  const prevFocus = document.activeElement;
  const place = () => {
    const s = list[i], el = find(s); if (!el) return;
    el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setTimeout(() => {
      const r = el.getBoundingClientRect(), pad = 6;
      Object.assign(spot.style, { top: `${r.top - pad}px`, left: `${r.left - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
      pop.innerHTML = `<p class="tour-count">${i + 1} of ${list.length}</p><h3>${s.title}</h3><p>${s.text}</p>
        <div class="tour-btns"><button type="button" class="btn ghost small" data-tskip>${i === list.length - 1 ? "Close" : "Skip the tour"}</button><span style="flex:1"></span>
        ${i ? `<button type="button" class="btn ghost small" data-tback>Back</button>` : ""}<button type="button" class="btn small" data-tnext>${i === list.length - 1 ? "Done" : "Next"}</button></div>`;
      const pw = Math.min(340, innerWidth - 24), below = r.bottom + 14 + 200 < innerHeight;
      pop.style.width = `${pw}px`; pop.style.left = `${Math.max(12, Math.min(innerWidth - pw - 12, r.left))}px`;
      pop.style.top = below ? `${r.bottom + 14}px` : `${Math.max(12, r.top - 14 - pop.offsetHeight)}px`;
      pop.querySelector("[data-tnext]").onclick = () => { if (i < list.length - 1) { i++; place(); } else close(true); };
      pop.querySelector("[data-tskip]").onclick = () => close(true);
      const back = pop.querySelector("[data-tback]"); if (back) back.onclick = () => { i--; place(); };
      pop.querySelector("[data-tnext]").focus({ preventScroll: true });
      setTimeout(() => { const r2 = el.getBoundingClientRect(); Object.assign(spot.style, { top: `${r2.top - pad}px`, left: `${r2.left - pad}px` }); }, 400);   // after smooth scrolling settles
    }, 260);
  };
  const onKey = e => { if (e.key === "Escape") close(true); };
  const onResize = () => place();
  function close(done) {
    spot.remove(); pop.remove(); document.removeEventListener("keydown", onKey); removeEventListener("resize", onResize); active = null;
    if (done) { markDone(id); onDone(); }
    try { prevFocus && prevFocus.focus && prevFocus.focus({ preventScroll: true }); } catch { }
  }
  document.addEventListener("keydown", onKey); addEventListener("resize", onResize);
  active = { close };
  place();
}
function find(s) { const el = typeof s.el === "function" ? s.el() : document.querySelector(s.el); return el && el.getClientRects().length ? el : null; }
