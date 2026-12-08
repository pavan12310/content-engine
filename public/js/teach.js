// teach.js - how the AI learns your way of writing, the way ChatGPT and Claude learn about you (without retraining the model):
// examples from your best pages, rules learned from how you edit drafts before approving them, and your ratings. Everything learned
// goes into every writing request, for every AI provider. You can see, edit and delete all of it (Teach the AI).
import * as store from "./store.js";

const KEY = id => `teach:${id}`;
export async function get(id) { return { examples: [], rules: [], ratings: [], learned: [], ...((await store.get(KEY(id), null)) || {}) }; }
export const save = (id, t) => store.set(KEY(id), t);
const words = t => (String(t).match(/\S+/g) || []).length;
const plain = md => String(md || "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`>]/g, "").trim();
// a short sample of a page's writing: its introduction and one of its best passages (steps, a list, or concrete detail)
export function snippet(text, maxWords = 220) {
  const paras = String(text || "").split(/\n{2,}/).map(p => p.trim()).filter(p => words(p) >= 18 && !/cookie|subscribe|all rights reserved|privacy policy/i.test(p));
  if (!paras.length) return "";
  const intro = paras[0], rest = paras.slice(1);
  const best = rest.find(p => /^\s*(\d+[.)]|[-•*])\s/m.test(p)) || rest.find(p => /\d/.test(p) && words(p) <= 120) || rest[0] || "";
  let out = [intro, best].filter(Boolean).join("\n\n"), w = out.split(/\s+/);
  if (w.length > maxWords) out = w.slice(0, maxWords).join(" ") + " …";
  return out;
}
// add rules (merging duplicates); the most confirmed and most recent stay first; 25 at most
export function addRules(t, list, from) {
  const key = r => r.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
  for (const raw of list) { const rule = String(raw || "").trim().replace(/^[-•]\s*/, "").slice(0, 200); if (rule.length < 8) continue;
    const ex = t.rules.find(r => key(r.rule) === key(rule)); if (ex) { ex.count = (ex.count || 1) + 1; ex.at = Date.now(); continue; }
    t.rules.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), rule, from, count: 1, at: Date.now() }); }
  t.rules.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.count || 1) - (a.count || 1) || b.at - a.at);
  t.rules = t.rules.slice(0, 25); return t;
}
// what a "needs work" reason teaches
export const REASONS = {
  generic: ["Too generic", "Be specific: use concrete examples, numbers, named steps and real situations instead of general statements."],
  tone: ["Wrong tone", "Match the publisher's tone in the examples: same formality, sentence length and way of addressing the reader."],
  long: ["Too long or repetitive", "Keep it tight: paragraphs of 2 to 3 sentences, no repeated points, no filler introductions."],
  short: ["Too thin", "Go deeper: explain how and why, with the steps, trade-offs and an example for each main point."],
  inaccurate: ["Inaccurate or made up", "Only state facts from the sources or the publisher's knowledge; when unsure, use a placeholder instead of guessing."],
  structure: ["Poor structure", "Use clear H2 sections in the order the reader needs them, with numbered steps or lists where they help."],
  salesy: ["Too salesy", "Don't oversell: no hype words or exaggerated claims; let facts and examples do the persuading."]
};
// rules from how a draft was edited before approval (no AI needed): repeated word swaps, phrases deleted again and again, shorter intros
export function rulesFromEdit(draft, final) {
  const out = [], tok = s => plain(s).toLowerCase().match(/[\p{L}\p{N}'’-]+/gu) || [];
  const a = plain(draft), b = plain(final);
  const ia = a.split(/\n{2,}/).find(p => !/^#/.test(p) && words(p) >= 10) || "", ib = b.split(/\n{2,}/).find(p => !/^#/.test(p) && words(p) >= 5) || "";
  if (ia && ib && words(ib) <= words(ia) * 0.7 && words(ib) <= 90) out.push(`Keep the introduction short: ${Math.max(30, Math.ceil(words(ib) / 10) * 10)} words or fewer.`);
  // word swaps: match each draft sentence with its edited version, align the words, and count one-for-one replacements in the same spot
  const sents = x => x.split(/(?<=[.!?])\s+|\n+/).map(z => tok(z)).filter(z => z.length >= 3 && z.length <= 60);
  const SA = sents(a), SB = sents(b), pairs = new Map();
  for (const sa of SA) {
    let best = null, bs = 0; for (const sb of SB) { const A = new Set(sa), inter = sb.filter(w => A.has(w)).length / Math.max(sa.length, sb.length); if (inter > bs) { bs = inter; best = sb; } }
    if (!best || bs < 0.5 || bs === 1) continue;
    // longest common subsequence, then single-word gaps on both sides are replacements
    const n = sa.length, m = best.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--) L[x][y] = sa[x] === best[y] ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]);
    let x = 0, y = 0, ga = [], gb = [];
    const flush = () => { if (ga.length === 1 && gb.length === 1 && ga[0].length > 2 && gb[0].length > 2) { const k = `${ga[0]}→${gb[0]}`; pairs.set(k, (pairs.get(k) || 0) + 1); } ga = []; gb = []; };
    while (x < n && y < m) { if (sa[x] === best[y]) { flush(); x++; y++; } else if (L[x + 1][y] >= L[x][y + 1]) ga.push(sa[x++]); else gb.push(best[y++]); }
    while (x < n) ga.push(sa[x++]); while (y < m) gb.push(best[y++]); flush();
  }
  for (const [k, c] of [...pairs].filter(([, c]) => c >= 2).sort((p, q) => q[1] - p[1]).slice(0, 3)) { const [from, to] = k.split("→"); out.push(`Say “${to}”, not “${from}”.`); }
  // phrases deleted again and again: the sentence is still there in the final version, but every word of the phrase is gone from it
  const phrases = new Map(), finalSents = sents(b);
  for (const sa of SA) {
    let best = null, bs = 0; for (const sb of finalSents) { const A = new Set(sa), inter = sb.filter(w => A.has(w)).length / Math.max(sa.length, sb.length); if (inter > bs) { bs = inter; best = sb; } }
    if (!best || bs < 0.4) continue;   // rewritten from scratch: nothing to learn about phrases
    const keep = new Set(best);
    const swapped = new Set([...pairs.keys()].map(k => k.split("→")[0]));   // swapped words were replaced, not deleted
    for (let k = 0; k + 3 <= Math.min(sa.length, 8); k++) { const w3 = sa.slice(k, k + 3); if (w3.every(w => !keep.has(w) && !swapped.has(w))) { const p3 = w3.join(" "); phrases.set(p3, (phrases.get(p3) || 0) + 1); } }
  }
  const picked = [];   // overlapping phrases ("in today's fast-paced" / "today's fast-paced world") count once
  for (const [p] of [...phrases].filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1])) { const w = p.split(" "); if (picked.some(q => w.some(x => q.split(" ").includes(x)))) continue; picked.push(p); if (picked.length >= 2) break; }
  for (const p of picked) out.push(`Avoid phrases like “${p}…”.`);
  return out.slice(0, 5);
}
// the text added to every writing request: examples, then rules (trimmed for small models)
export function line(t, { small = false } = {}) {
  if (!t) return "";
  const ex = (t.examples || []).filter(e => e.text).slice(0, small ? 2 : 3), rules = (t.rules || []).slice(0, small ? 12 : 25);
  let out = "";
  if (ex.length) out += `\nTHE PUBLISHER'S OWN WRITING (examples from their best pages: match the tone, sentence and paragraph length, and formatting; never copy their facts or sentences):\n"""\n${ex.map(e => small ? e.text.split(/\s+/).slice(0, 110).join(" ") : e.text).join("\n---\n")}\n"""\n`;
  if (rules.length) out += `\nTHE PUBLISHER'S RULES (learned from their edits and feedback; always follow them):\n${rules.map(r => `- ${r.rule}`).join("\n")}\n`;
  return out;
}

// ---- enforcing rules, not just suggesting them ----
// "Say “teams”, not “users”." becomes a swap that's applied after writing; "Avoid phrases like “in today's…”." becomes a phrase to flag
export function enforceable(t) {
  const swaps = [], phrases = [];
  for (const r of t?.rules || []) {
    const s = String(r.rule || "");
    let m = s.match(/^say\s+[“"']([^”"']{1,40})[”"'],?\s+not\s+[“"']([^”"']{1,40})[”"']/i);
    if (m && m[1].trim().toLowerCase() !== m[2].trim().toLowerCase()) { swaps.push({ to: m[1].trim(), from: m[2].trim() }); continue; }
    m = s.match(/^avoid(?: phrases like| saying| the phrase)?\s+[“"']([^”"']{3,60}?)(?:…|\.\.\.)?[”"']/i);
    if (m) phrases.push(m[1].trim().replace(/…$/, ""));
  }
  return { swaps, phrases };
}
const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// apply the swaps to the text people read, keeping capitals ("Users" -> "Teams"); links, code and addresses are left alone
export function applySwaps(text, swaps) {
  let out = String(text || ""), done = [];
  if (!swaps?.length || !out) return { text: out, done };
  const keep = []; out = out.replace(/```[\s\S]*?```|`[^`]*`|\]\([^)]*\)|https?:\/\/\S+/g, m => { keep.push(m); return `\u0000${keep.length - 1}\u0000`; });
  for (const { from, to } of swaps) {
    let n = 0;
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${esc(from)}(?![\\p{L}\\p{N}])`, "giu"), m => { n++;
      return m === m.toUpperCase() && m.length > 1 ? to.toUpperCase() : m[0] === m[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to; });
    if (n) done.push({ from, to, n });
  }
  out = out.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]);
  return { text: out, done };
}
