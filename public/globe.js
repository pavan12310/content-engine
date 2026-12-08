// globe.js - a turning globe on the right of the hero, with search terms (keywords, citations, AI answers...) rolling around it.
// Plain 2D canvas: a dotted sphere coloured top to bottom pink, coral, orange, amber with faint meridians, two tilted orbit rings, and term chips on a larger sphere, sorted by depth.
// A search types itself above the globe, drops into it, and the terms that matter for it light up and link to it; in between,
// pairs of terms link up over the globe with a pulse running along. The globe is lit from the upper left, with a rim of light.
// It gathers itself in on load, leans toward the pointer, can be dragged to spin (with a little inertia), and clicking a term
// puts it in the "Plan this page" box. Pauses off screen or in a background tab; with reduced motion it only redraws when used.
(() => {
  const cv = document.querySelector(".globe"); if (!cv) return;
  const ctx = cv.getContext("2d"); if (!ctx) return;
  const col = cv.closest(".globe-col") || cv.parentElement;
  const TERMS = ["keywords", "search intent", "People also ask", "citations", "AI Overviews", "ChatGPT", "E-E-A-T", "schema markup",
    "internal links", "meta title", "featured snippet", "backlinks", "topic clusters", "Core Web Vitals", "Perplexity", "canonical",
    "alt text", "sitemap", "content decay", "Gemini", "llms.txt", "rankings"];
  const fib = (n, i) => { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const DOTS = Array.from({ length: 640 }, (_, i) => ({ p: fib(640, i), tw: Math.random() * 6.28, s: Math.random() }));
  const GRID = [];   // meridians and latitude lines, computed once
  for (let m = 0; m < 6; m++) { const lon = m / 6 * Math.PI; GRID.push(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * 6.283; return [Math.cos(a) * Math.cos(lon), Math.sin(a), Math.cos(a) * Math.sin(lon)]; })); }
  for (const lat of [-.6, -.3, 0, .3, .6]) { const r = Math.cos(lat), y = Math.sin(lat); GRID.push(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * 6.283; return [Math.cos(a) * r, y, Math.sin(a) * r]; })); }
  const WORDS = TERMS.map((t, i) => ({ t, p: fib(TERMS.length, i), hi: 0, hov: 0 }));
  const STORIES = [
    ["how to make a training video", ["search intent", "People also ask", "featured snippet"]],
    ["is my page quoted by ChatGPT?", ["ChatGPT", "citations", "AI Overviews"]],
    ["best screen recorder for mac", ["keywords", "backlinks", "rankings"]],
    ["why did my traffic drop?", ["content decay", "Core Web Vitals", "internal links"]],
    ["what is an SOP", ["E-E-A-T", "schema markup", "meta title"]]];
  const CYCLE = 7;   // seconds per search
  const byName = Object.fromEntries(WORDS.map(w => [w.t, w]));
  const still = matchMedia("(prefers-reduced-motion: reduce)"), dark = matchMedia("(prefers-color-scheme: dark)");
  let C = {}, W = 0, H = 0, dpr = 1, font = "system-ui";
  const colors = () => { const s = getComputedStyle(document.documentElement), v = k => s.getPropertyValue(k).trim();
    C = { teal: v("--brand") || "#D23A17", ink: v("--ink") || "#16202C", card: v("--card") || "#fff", line: v("--line") || "#DDE3EA",
      muted: v("--muted") || "#55606F", on: v("--brand-ink") || "#fff", amber: "#FF8A3D", hi: v("--hi") || "#FFE1D6",
      sun: ["--c1", "--c2", "--c3", "--c4"].map((k, i) => v(k) || ["#F0457F", "#FF5A36", "#FF8A3D", "#FFB547"][i]) };
    font = getComputedStyle(document.body).fontFamily || font; WORDS && WORDS.forEach(w => { w.w13 = 0; }); };
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
  // rotate around y (spin) then x (tilt)
  const rot = ([x, y, z], a, b) => { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const x1 = x * ca + z * sa, z1 = -x * sa + z * ca; return [x1, y * cb - z1 * sb, y * sb + z1 * cb]; };
  const rgba = (hex, a) => { const m = /^#([0-9a-f]{6})$/i.exec(hex); if (!m) return hex; const n = parseInt(m[1], 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`; };
  const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const sunAt = (u, a) => { const st = C.sun.map(hex), x = Math.max(0, Math.min(.999, u)) * 3, i = Math.floor(x), f = x - i, A = st[i], B = st[i + 1];
    return `rgba(${Math.round(A[0] + (B[0] - A[0]) * f)},${Math.round(A[1] + (B[1] - A[1]) * f)},${Math.round(A[2] + (B[2] - A[2]) * f)},${Math.max(0, Math.min(1, a))})`; };
  const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // a point on the great circle from a to b, lifted off the surface in the middle
  const arcPt = (a, b, u, lift) => { const om = Math.acos(Math.max(-1, Math.min(1, dot(a, b)))), so = Math.sin(om) || 1e-6,
    ka = Math.sin((1 - u) * om) / so, kb = Math.sin(u * om) / so, h = 1.3 + lift * Math.sin(Math.PI * u);
    return [(a[0] * ka + b[0] * kb) * h, (a[1] * ka + b[1] * kb) * h, (a[2] * ka + b[2] * kb) * h]; };

  // ---------- state ----------
  let spin = 0, vel = 0, tilt = -.32, tiltT = -.32, lean = 0, leanT = 0, last = 0, born = performance.now();
  let links = [], nextLink = 1.8, chips = [], hover = null, drag = null;
  const view = () => { const r = cv.getBoundingClientRect(); return { r, cx: r.left + W / 2, cy: r.top + H / 2, R: Math.min(W, H) * .30 }; };

  const spawn = t => {   // light up two terms and link them over the globe
    const front = WORDS.filter(w => rot(w.p, spin * 1.15 + .4, tilt)[2] > .1 && !links.some(l => l.a === w || l.b === w));
    if (!front.length) return;
    const a = front[Math.floor(Math.random() * front.length)];
    const cands = WORDS.filter(w => w !== a && dot(w.p, a.p) < .75 && dot(w.p, a.p) > -.2);
    const b = cands[Math.floor(Math.random() * cands.length)]; if (!b) return;
    links.push({ a, b, t0: t, life: 2.8 });
  };

  const draw = (t, dt) => {
    const g = ctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const intro = still.matches ? 1 : ease((performance.now() - born) / 1600);
    lean += (leanT - lean) * .05; tilt += (tiltT - tilt) * .05;
    if (!drag) { vel *= Math.pow(.92, dt * 60); spin += dt * (still.matches ? 0 : .14) + vel * dt; }
    const sp = spin + lean + (1 - intro) * 2.2, tl = tilt, cx = W / 2, cy = H / 2, R = Math.min(W, H) * .30 * (.7 + .3 * intro);
    const P = (p, k = 1) => [cx + p[0] * R * k, cy - p[1] * R * k];

    // soft glow behind the globe, breathing slowly
    const glow = g.createRadialGradient(cx, cy, R * .15, cx, cy, R * 1.45);
    glow.addColorStop(0, sunAt(.45, .14 * (.9 + .1 * Math.sin(t * .8)) * intro)); glow.addColorStop(.6, sunAt(.75, .05 * intro)); glow.addColorStop(1, sunAt(.9, 0));
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.strokeStyle = rgba(C.teal, .22 * intro); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.stroke();

    // faint meridians and latitude lines give it a body (segments grouped by brightness: a few strokes, not hundreds)
    g.lineWidth = .8;
    const LB = 6, lb = Array.from({ length: LB }, () => []);
    for (const pts of GRID) { let prev = null;
      for (const q of pts) { const p = rot(q, sp, tl); if (prev) { const f = ((prev[2] + p[2]) / 2 + 1) / 2; if (f >= .45) lb[Math.min(LB - 1, Math.floor((f - .45) / .55 * LB))].push(prev, p); } prev = p; } }
    lb.forEach((segs, i) => { if (!segs.length) return; g.strokeStyle = rgba(C.teal, ((i + .5) / LB * .55) * .32 * intro); g.beginPath();
      for (let j = 0; j < segs.length; j += 2) { const A = P(segs[j]), B = P(segs[j + 1]); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); } g.stroke(); });

    // dotted sphere: dots fall into place on load and twinkle a little (grouped by colour band and brightness, one fill each)
    const CB = 8, AB = 8, buckets = new Map(), twOn = !still.matches, ia = Math.min(1, intro * 1.4);
    for (const d of DOTS) { const k = intro < 1 ? 1 + (1 - ease(intro * 1.3 - d.s * .3)) * 1.6 : 1;
      const p = rot(d.p, sp, tl), f = (p[2] + 1) / 2, tw = twOn ? .8 + .2 * Math.sin(t * 2 + d.tw) : 1;
      const lit = .5 + .5 * Math.max(0, -.45 * p[0] + .55 * p[1] + .7 * p[2]);   // light from the upper left
      const al = (.14 + f * .8) * lit * tw * ia; if (al < .02) continue;
      const ci = Math.min(CB - 1, Math.floor((1 - p[1]) / 2 * CB)), ai = Math.min(AB - 1, Math.floor(al * AB)), key = ci * AB + ai;
      const [x, y] = P(p, k); let arr = buckets.get(key); if (!arr) buckets.set(key, arr = []); arr.push(x, y, .7 + f * 1.3); }
    for (const [key, arr] of buckets) { const ci = Math.floor(key / AB), ai = key % AB; g.fillStyle = sunAt((ci + .5) / CB, (ai + .5) / AB); g.beginPath();
      for (let j = 0; j < arr.length; j += 3) { g.moveTo(arr[j] + arr[j + 2], arr[j + 1]); g.arc(arr[j], arr[j + 1], arr[j + 2], 0, 6.283); } g.fill(); }

    // a rim of light on the lit side
    { const rim = g.createLinearGradient(cx - R, cy - R, cx + R * .2, cy + R * .2);
      rim.addColorStop(0, sunAt(.1, .8 * intro)); rim.addColorStop(1, sunAt(.5, 0));
      g.strokeStyle = rim; g.lineWidth = 2.2; g.beginPath(); g.arc(cx, cy, R + .5, Math.PI * .9, Math.PI * 1.75); g.stroke(); }

    // two orbit rings with a few beads travelling along them (plain dots grouped into a few fills)
    for (const [k, inc, spd] of [[1.28, .5, 1], [1.5, -.28, -.6]]) { const rb = Array.from({ length: 5 }, () => []);
      for (let i = 0; i < 160; i++) { const a = i / 160 * 6.283 + t * .2 * spd, p = rot(rot([Math.cos(a) * k, 0, Math.sin(a) * k], 0, inc), sp * .3, tl);
        const f = (p[2] / k + 1) / 2, [x, y] = P(p);
        if (i % 40 === 0) { g.fillStyle = rgba(C.amber, (.4 + f * .5) * intro); g.beginPath(); g.arc(x, y, 1.6 + f * 1.6, 0, 6.283); g.fill(); }
        else rb[Math.min(4, Math.floor(f * 5))].push(x, y, i % 4 ? .9 : 1.7); }
      rb.forEach((arr, i) => { if (!arr.length) return; g.fillStyle = rgba(C.teal, (.06 + (i + .5) / 5 * .32) * intro); g.beginPath();
        for (let j = 0; j < arr.length; j += 3) { g.moveTo(arr[j] + arr[j + 2], arr[j + 1]); g.arc(arr[j], arr[j + 1], arr[j + 2], 0, 6.283); } g.fill(); }); }

    // where every term is this frame
    const list = WORDS.map(w => { const p = rot(w.p, sp * 1.15 + .4, tl), [x, y] = P(p, 1.3); return { w, x, y, z: p[2] }; }).sort((a, b) => a.z - b.z);
    const at = Object.fromEntries(list.map(o => [o.w.t, o]));

    // the search story: type, drop into the globe, light up the terms that matter
    const st = still.matches ? 3.4 : Math.max(0, t - 1.6), k = Math.floor(st / CYCLE) % STORIES.length, ph = st % CYCLE;
    const [query, terms] = STORIES[k], typed = ph < 1.5 ? Math.floor(query.length * ease(ph / 1.4)) : query.length;
    const storyA = (ph < 5.4 ? 1 : Math.max(0, 1 - (ph - 5.4) / .6)) * Math.min(1, intro * 1.5), qy = cy - R * 1.62, hit0 = [cx - R * .12, cy - R * .62];
    if (ph > 1.5 && storyA > 0) {
      const drop = ease((ph - 1.5) / .45);   // the search drops into the globe
      g.strokeStyle = rgba(C.teal, .6 * storyA); g.lineWidth = 1.5; g.setLineDash([3, 4]);
      g.beginPath(); g.moveTo(cx, qy + 14); g.lineTo(cx + (hit0[0] - cx) * drop, qy + 14 + (hit0[1] - qy - 14) * drop); g.stroke(); g.setLineDash([]);
      if (ph > 1.95) { const rr = Math.min(1, (ph - 1.95) / .6);
        g.strokeStyle = rgba(C.amber, (1 - rr) * .7 * storyA); g.beginPath(); g.ellipse(hit0[0], hit0[1], 6 + rr * 30, (6 + rr * 30) * .45, 0, 0, 6.283); g.stroke();
        const core = g.createRadialGradient(hit0[0], hit0[1], 0, hit0[0], hit0[1], 9); core.addColorStop(0, rgba(C.amber, .9 * storyA)); core.addColorStop(1, rgba(C.amber, 0));
        g.fillStyle = core; g.beginPath(); g.arc(hit0[0], hit0[1], 9, 0, 6.283); g.fill(); }
      terms.forEach((name, i) => { const o = at[name], w = byName[name]; if (!o) return; const s0 = 2.0 + i * .22, u = ease((ph - s0) / .55); if (u <= 0) return;
        const mx = (hit0[0] + o.x) / 2 + (o.y - hit0[1]) * .25, my = (hit0[1] + o.y) / 2 - (o.x - hit0[0]) * .25;
        const bz = v => [(1 - v) * (1 - v) * hit0[0] + 2 * (1 - v) * v * mx + v * v * o.x, (1 - v) * (1 - v) * hit0[1] + 2 * (1 - v) * v * my + v * v * o.y];
        g.strokeStyle = rgba(C.teal, .75 * storyA); g.lineWidth = 1.6; g.beginPath(); g.moveTo(hit0[0], hit0[1]);
        for (let j = 1; j <= 24 * u; j++) { const q = bz(j / 24); g.lineTo(q[0], q[1]); } g.stroke();
        if (u < 1) { const q = bz(u); g.fillStyle = rgba(C.amber, .95); g.beginPath(); g.arc(q[0], q[1], 3, 0, 6.283); g.fill(); }
        w.story = Math.max(0, Math.min(1, (ph - s0 - .35) / .2)) * storyA; });
    }
    WORDS.forEach(w => { if (!terms.includes(w.t) || ph <= 1.5) w.story = 0; });

    // links between terms: the arc draws out, a pulse runs along it, then it fades
    WORDS.forEach(w => { w.hi = w.story || 0; });
    for (const L of links) { const age = (t - L.t0) / L.life; if (age > 1) continue;
      const grow = ease(age / .45), fade = age < .7 ? 1 : 1 - (age - .7) / .3, n = 40, lift = .22 + .12 * (1 - dot(L.a.p, L.b.p));
      const pts = []; for (let i = 0; i <= n * grow; i++) pts.push(rot(arcPt(L.a.p, L.b.p, i / n, lift), sp * 1.15 + .4, tl));
      g.lineWidth = 1.6;
      for (let i = 1; i < pts.length; i++) { const f = ((pts[i][2] + pts[i - 1][2]) / 2 / 1.5 + 1) / 2, A = P(pts[i - 1]), B = P(pts[i]);
        g.strokeStyle = rgba(C.teal, (.15 + f * .7) * fade); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); }
      const u = Math.min(1, age / .55), pp = rot(arcPt(L.a.p, L.b.p, u, lift), sp * 1.15 + .4, tl), [qx, qy] = P(pp);
      if (age < .6) { const halo = g.createRadialGradient(qx, qy, 0, qx, qy, 10); halo.addColorStop(0, rgba(C.amber, .9)); halo.addColorStop(1, rgba(C.amber, 0));
        g.fillStyle = halo; g.beginPath(); g.arc(qx, qy, 10, 0, 6.283); g.fill(); }
      const hiA = Math.min(1, age / .15) * fade, hiB = Math.max(0, Math.min(1, (age - .45) / .15)) * fade;
      L.a.hi = Math.max(L.a.hi, hiA); L.b.hi = Math.max(L.b.hi, hiB);
      // a ripple where the link lands
      if (age > .45 && age < .9) { const rp = rot(L.b.p, sp * 1.15 + .4, tl), [rx, ry] = P(rp, 1.3), rr = (age - .45) / .45;
        g.strokeStyle = rgba(C.teal, (1 - rr) * .5); g.lineWidth = 1.2; g.beginPath(); g.arc(rx, ry, 8 + rr * 26, 0, 6.283); g.stroke(); } }
    links = links.filter(L => (t - L.t0) / L.life <= 1);

    // search terms rolling around, back to front
    chips = [];
    list.forEach((o, idx) => { const w = o.w; w.hov += ((hover === w ? 1 : 0) - w.hov) * .2;
      const on = Math.max(w.hi, w.hov), f = (o.z + 1) / 2, s = (.72 + f * .4) * (1 + .1 * on), fs = 13 * s;
      const appear = still.matches ? 1 : ease((performance.now() - born - 500 - WORDS.indexOf(w) * 45) / 600);
      if (appear <= 0) return;
      if (!w.w13) { g.font = `600 13px ${font}`; w.w13 = g.measureText(w.t).width; }
      g.font = `600 ${fs}px ${font}`; const tw = w.w13 * s, ph = fs + 12 * s, pw = tw + 26 * s, x0 = o.x - pw / 2, y0 = o.y - ph / 2;
      g.globalAlpha = (.18 + f * .82) * appear + on * (1 - (.18 + f * .82)) * appear;
      if (on > .01) { g.shadowColor = rgba(C.hi, .7 * on); g.shadowBlur = 16 * on; }
      g.fillStyle = on > .5 ? C.hi : C.card; g.strokeStyle = on > .01 || f > .55 ? rgba(C.teal, .55 + .45 * on) : C.line; g.lineWidth = 1;
      g.beginPath(); g.roundRect ? g.roundRect(x0, y0, pw, ph, ph / 2) : g.rect(x0, y0, pw, ph); g.fill(); g.stroke(); g.shadowBlur = 0;
      g.fillStyle = on > .5 ? "#17120F" : C.teal; g.beginPath(); g.arc(x0 + 10 * s, o.y, 2.6 * s, 0, 6.283); g.fill();
      g.fillStyle = on > .5 ? "#17120F" : f > .5 ? C.ink : C.muted; g.textBaseline = "middle"; g.fillText(w.t, x0 + 17 * s, o.y + .5);
      if (f > .45) chips.push({ w, x0, y0, pw, ph, z: o.z, idx }); });
    g.globalAlpha = 1;

    // the search itself, typed into a little search box above the globe
    if (storyA > 0) { g.font = `500 14px ${font}`; const full = g.measureText(query).width, bw = full + 58, bh = 34, bx = cx - bw / 2, by = qy - bh / 2 + 14;
      g.globalAlpha = storyA; g.shadowColor = "rgba(22,32,44,.18)"; g.shadowBlur = 18; g.shadowOffsetY = 6;
      g.fillStyle = C.card; g.beginPath(); g.roundRect ? g.roundRect(bx, by, bw, bh, bh / 2) : g.rect(bx, by, bw, bh); g.fill();
      g.shadowBlur = 0; g.shadowOffsetY = 0; g.strokeStyle = rgba(C.teal, .5); g.lineWidth = 1; g.stroke();
      g.strokeStyle = C.teal; g.lineWidth = 1.6; g.beginPath(); g.arc(bx + 19, by + bh / 2 - 1, 5, 0, 6.283); g.moveTo(bx + 22.5, by + bh / 2 + 2.5); g.lineTo(bx + 26, by + bh / 2 + 6); g.stroke();
      const txt = query.slice(0, typed); g.fillStyle = C.ink; g.textBaseline = "middle"; g.fillText(txt, bx + 36, by + bh / 2 + .5);
      if (ph < 1.9 && Math.floor(t * 2.5) % 2 === 0) { const cxr = bx + 37 + g.measureText(txt).width; g.fillStyle = C.teal; g.fillRect(cxr, by + 9, 1.5, bh - 18); }
      g.globalAlpha = 1; }
  };

  // ---------- pointer: lean, hover a term, drag to spin, click a term to try it ----------
  const hit = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null; for (const c of chips) if (x >= c.x0 && x <= c.x0 + c.pw && y >= c.y0 && y <= c.y0 + c.ph && (!best || c.z > best.z)) best = c;
    return best && best.w; };
  addEventListener("pointermove", e => { leanT = (e.clientX / innerWidth - .5) * .4; tiltT = -.32 + (e.clientY / innerHeight - .5) * .25;
    if (drag) { const dx = e.clientX - drag.x; drag.x = e.clientX; const d = dx / (Math.min(W, H) * .3); spin += d; drag.moved += Math.abs(dx);
      const now = performance.now(), ddt = Math.max(1, now - drag.t) / 1000; vel = vel * .5 + (d / ddt) * .5; drag.t = now; kick(); return; }
    if (e.target && col.contains(e.target)) { const h = hit(e); if (h !== hover) { hover = h; col.style.cursor = h ? "pointer" : "grab"; kick(); } }
    else if (hover) { hover = null; kick(); } }, { passive: true });
  col.addEventListener("pointerdown", e => { if (e.button) return; drag = { x: e.clientX, t: performance.now(), moved: 0, w: hit(e) }; vel = 0; col.style.cursor = "grabbing"; });
  addEventListener("pointerup", e => { if (!drag) return; const d = drag; drag = null; col.style.cursor = hover ? "pointer" : "grab";
    if (d.moved < 4 && d.w) { const i = document.getElementById("try-q"); if (i) { i.value = d.w.t; i.classList.remove("typing"); i.focus({ preventScroll: true }); i.dispatchEvent(new Event("input", { bubbles: true })); } }
    vel = Math.max(-3, Math.min(3, vel)); kick(); });
  col.addEventListener("pointerleave", () => { if (hover) { hover = null; kick(); } });
  col.style.cursor = "grab"; col.style.touchAction = "pan-y";

  // ---------- loop ----------
  let visible = true, raf = 0, t = 0;
  const loop = now => { const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now; t += dt;
    const phase = Math.max(0, t - 1.6) % CYCLE;
    if (!still.matches && visible && t > nextLink && (phase > 5.2 || phase < 1.2)) { spawn(t); nextLink = t + 1.2 + Math.random() * .6; }
    draw(t, dt);
    const busy = !still.matches || drag || Math.abs(vel) > .002 || WORDS.some(w => Math.abs((hover === w ? 1 : 0) - w.hov) > .01);
    raf = visible && !document.hidden && busy ? requestAnimationFrame(loop) : 0; if (!raf) last = 0; };
  const kick = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };
  colors(); size(); draw(0, 0); cv.classList.add("on");
  new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; kick(); }, { rootMargin: "60px" }).observe(cv);
  document.addEventListener("visibilitychange", kick);
  still.addEventListener?.("change", kick);
  dark.addEventListener?.("change", () => { colors(); kick(); });
  addEventListener("resize", () => { size(); draw(t, 0); kick(); }, { passive: true });
  document.fonts?.ready.then(() => { colors(); kick(); });
  kick();
})();
