// specific.js - how concrete the writing is, section by section (no AI).
// Readers and Google's helpful-content systems reward pages that give real detail: steps, numbers, names, examples.
// AI drafts tend to drift into vague sentences that would fit any topic. This finds them, scores each section,
// and gives the editor pass (services.js) exact instructions for the weakest sections.

// words and phrases that sound like content but say nothing on their own
export const VAGUE = ["various", "numerous", "a variety of", "a wide range of", "a range of", "a number of", "a lot of", "lots of", "many different",
  "countless", "myriad", "plethora", "significantly", "greatly", "drastically", "dramatically", "seamless", "seamlessly", "robust", "powerful",
  "cutting-edge", "state-of-the-art", "game-changer", "game changer", "game-changing", "next level", "leverage", "utilize", "utilise", "unlock",
  "elevate", "empower", "supercharge", "revolutionize", "revolutionise", "transform your", "streamline", "enhance", "optimize your", "optimise your",
  "boost your", "take your", "plays a crucial role", "plays a key role", "plays a vital role", "is crucial", "is essential", "is vital", "is key",
  "it is important", "it's important", "key factor", "best practices", "effective way", "effective ways", "valuable insights", "actionable insights",
  "in many ways", "a great way", "an excellent way", "the right tools", "the right strategy", "make sure to", "ensure that", "whether you're",
  "whether you are", "look no further", "at the end of the day", "when it comes to", "in terms of", "a crucial", "an essential", "invaluable",
  "comprehensive", "holistic", "dynamic", "innovative", "efficient and effective", "user-friendly", "high-quality", "top-notch", "world-class"];
// talking about the page instead of saying something
export const META_TALK = ["in this section", "in this article", "in this guide", "in this post", "this article will", "this guide will",
  "we will explore", "we'll explore", "we will discuss", "we'll discuss", "we will look at", "we'll look at", "let's take a look", "let's look at",
  "let's explore", "read on to", "keep reading", "as mentioned above", "as we mentioned", "as discussed", "without further ado", "now that you know"];
const HEDGE = /\b(can|could|may|might|often|typically|generally|usually|sometimes|potentially|arguably|perhaps)\b/gi;
const EXAMPLE = /\b(for example|for instance|e\.g\.|such as|like this|here's how|here is how|imagine|say you|suppose|in practice|case study|we tested|we found|in our)\b/i;
const PLACE = /\[(ADD|SOURCE|EXPERT|INSERT)[^\]]*\]/i;

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const VAGUE_RE = new RegExp(`(?<![\\p{L}])(${VAGUE.map(esc).join("|")})(?![\\p{L}])`, "giu");
const META_RE = new RegExp(`(${META_TALK.map(esc).join("|")})`, "gi");
const words = t => (String(t).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []);
const strip = t => String(t).replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/`[^`]*`/g, " CODE ").replace(/[*_>#]/g, " ");

// is this sentence concrete? a number, a named thing, code, a quote, a link or a placeholder for real proof
function concrete(raw, plain) {
  if (/\d/.test(plain)) return "number";
  if (/`[^`]+`/.test(raw) || /\]\(https?:/.test(raw)) return "named";
  if (PLACE.test(raw)) return "placeholder";
  if (/[“"][^”"]{3,}[”"]/.test(raw)) return "quote";
  // a capitalised word that isn't the first word of the sentence (a product, place, menu or setting name)
  const w = words(plain); if (w.slice(1).some(x => /^\p{Lu}[\p{L}]+/u.test(x) && !/^(I|I'm|I've|You|We|The|This|That|It|If|When|Then|And|But|Or)$/.test(x))) return "named";
  if (EXAMPLE.test(plain)) return "example";
  return "";
}

const splitSentences = t => String(t).split(/(?<=[.!?])\s+(?=[\p{Lu}\d“"(\[])/u).map(x => x.trim()).filter(Boolean);

// one sentence: vague (a vague word or page-talk, and nothing concrete)?
export function isVague(raw) { const plain = strip(raw); VAGUE_RE.lastIndex = 0; META_RE.lastIndex = 0;
  return !concrete(raw, plain) && (VAGUE_RE.test(plain) || META_RE.test(plain)); }
// split markdown into H2 sections (the intro is "__intro__"); the FAQ is left out: short direct answers are its job
export function sectionsOf(md) {
  const out = []; let cur = { heading: "__intro__", lines: [] };
  for (const line of String(md || "").split("\n")) {
    if (/^# (?!#)/.test(line)) continue;
    const m = line.match(/^## (?!#)(.+)$/); if (m) { out.push(cur); cur = { heading: m[1].trim(), lines: [] }; continue; }
    cur.lines.push(line);
  }
  out.push(cur);
  return out.map(s => ({ heading: s.heading, text: s.lines.join("\n").trim() })).filter(s => s.text && !/faq|frequently asked/i.test(s.heading));
}

// score one section 0-100 and say exactly what's vague
export function scoreSection(text, { keyword = "" } = {}) {
  const blocks = String(text).split(/\n\n+/), prose = [], structure = { list: 0, table: 0, code: 0, h3: 0 };
  for (const b of blocks) {
    const t = b.trim(); if (!t) continue;
    if (/^\s*\|.+\|/m.test(t)) { structure.table++; continue; }
    if (/^```/.test(t)) { structure.code++; continue; }
    if (/^###\s/.test(t)) { structure.h3++; const rest = t.split("\n").slice(1).join("\n"); if (rest.trim()) prose.push(rest); continue; }
    if (/^\s*([-*]|\d+\.)\s/m.test(t)) structure.list++;
    prose.push(t);
  }
  const sents = prose.flatMap(p => p.split("\n")).flatMap(splitSentences).filter(s => words(strip(s)).length >= 4);
  const n = sents.length, wc = words(strip(text)).length;
  let concreteN = 0, examples = 0; const vague = [], meta = [], hedgy = [], vagueHits = new Map();
  for (const raw of sents) {
    const plain = strip(raw), kind = concrete(raw, plain); if (kind) concreteN++; if (kind === "example" || EXAMPLE.test(plain)) examples++;
    const vh = [...plain.matchAll(VAGUE_RE)].map(m => m[1].toLowerCase()); vh.forEach(v => vagueHits.set(v, (vagueHits.get(v) || 0) + 1));
    const mt = plain.match(META_RE); if (mt) meta.push(raw);
    const hedges = (plain.match(HEDGE) || []).length;
    if (vh.length && !kind) vague.push({ text: raw, words: [...new Set(vh)] });
    else if (hedges >= 2 && !kind) hedgy.push(raw);
  }
  // the same opening word again and again reads as machine-made
  const openers = new Map(); for (const s of sents.filter(x => !/\]\(https?:/.test(x))) { const f = (words(strip(s))[0] || "").toLowerCase(); if (f.length > 1) openers.set(f, (openers.get(f) || 0) + 1); }
  const repeatOpen = [...openers].filter(([w, c]) => c >= 3 && c / Math.max(1, n) >= 0.34 && !/^(\d+|step)$/.test(w)).map(([w]) => w);
  const share = n ? concreteN / n : 0, hasStructure = structure.list + structure.table + structure.code > 0;
  let score = 40 + Math.round(45 * share) + (examples ? 8 : 0) + (hasStructure ? 7 : 0);
  score -= Math.min(30, vague.length * 7) + Math.min(15, meta.length * 8) + Math.min(10, hedgy.length * 4) + (repeatOpen.length ? 6 : 0);
  if (n <= 1 && !hasStructure) score -= 10;   // a one-line section
  score = Math.max(0, Math.min(100, score));
  const issues = [];
  if (vague.length) issues.push(`${vague.length} vague sentence${vague.length > 1 ? "s" : ""} (${[...new Set(vague.flatMap(v => v.words))].slice(0, 4).map(w => `“${w}”`).join(", ")}): replace with the actual detail`);
  if (meta.length) issues.push(`talks about the page instead of the topic (“${(meta[0].match(META_RE) || [""])[0]}”): cut it`);
  if (wc >= 110 && !examples && !hasStructure) issues.push("no example, steps or table: add one short worked example or a numbered list");
  else if (wc >= 110 && !examples) issues.push("no example: add one short, real-world example");
  if (n >= 3 && share < 0.3) issues.push(`only ${concreteN} of ${n} sentences carry a specific detail (a number, a name, a setting, an example)`);
  if (hedgy.length >= 2) issues.push(`${hedgy.length} sentences hedge (“can”, “may”, “often”…) without saying when or how much`);
  if (repeatOpen.length) issues.push(`too many sentences start with “${repeatOpen[0]}”`);
  return { score, words: wc, sentences: n, concrete: concreteN, examples, structure, vague, meta, hedgy, repeatOpen, issues };
}

// the whole page: each section's score, the page score (weighted by length) and the weakest sections first
export function analyse(md, { keyword = "" } = {}) {
  const secs = sectionsOf(md).map(s => ({ heading: s.heading, ...scoreSection(s.text, { keyword }) })).filter(s => s.words >= 25);
  const tot = secs.reduce((t, s) => t + s.words, 0);
  const score = tot ? Math.round(secs.reduce((t, s) => t + s.score * s.words, 0) / tot) : 0;
  const weakest = [...secs].sort((a, b) => a.score - b.score);
  const vagueCount = secs.reduce((t, s) => t + s.vague.length, 0);
  return { score, sections: secs, weakest, vagueCount };
}

// instructions for the editor pass: what to change in one section, quoting the sentences
export function editNotes(sec) {
  const quotes = [...sec.vague.slice(0, 3).map(v => `“${v.text.slice(0, 140)}”`), ...sec.meta.slice(0, 1).map(m => `“${m.slice(0, 120)}”`), ...sec.hedgy.slice(0, 1).map(h => `“${h.slice(0, 120)}”`)];
  const uq = [...new Set(quotes)];
  return [...sec.issues, ...(uq.length ? [`sentences to replace or cut: ${uq.join(" ")}`] : [])].join("; ");
}

// for the review screen: the sentences to highlight
export function vagueHighlights(md, keyword = "") {
  return analyse(md, { keyword }).sections.flatMap(s => [
    ...s.vague.map(v => ({ text: v.text.replace(/^(#{1,6} |> |[-*] |\d+\. )+/, "").slice(0, 160), type: "vague", message: `Vague: ${v.words.map(w => `“${w}”`).join(", ")} without a specific detail. Say what, how much or which one.` })),
    ...s.meta.map(m => ({ text: m.replace(/^(#{1,6} |> |[-*] |\d+\. )+/, "").slice(0, 160), type: "vague", message: "Talks about the page instead of the topic. Cut it and get to the point." }))]);
}
