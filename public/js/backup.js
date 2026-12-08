// backup.js - automatic weekly snapshots of everything this browser keeps (websites, keywords, pages, reports), so a mistake or
// cleared data can be undone. Snapshots live in their own browser database (not inside the data they back up, and kept even when
// "Delete all data" is used), compressed, the last 4 kept, plus one taken just before any restore.
import * as store from "./store.js";
const DBN = "content-engine-snapshots:" + store.dbName(), OS = "snaps", KEEP = 4, WEEK = 7 * 864e5;
let dbp;
const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open(DBN, 1); r.onupgradeneeded = () => r.result.createObjectStore(OS, { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(OS, mode), s = t.objectStore(OS), out = fn(s); t.oncomplete = () => res(out && "result" in out ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };

async function pack(obj) {
  const text = JSON.stringify(obj);
  if (typeof CompressionStream === "undefined") return { blob: new Blob([text], { type: "application/json" }), gz: false, raw: text.length };
  const blob = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
  return { blob, gz: true, raw: text.length };
}
async function unpack(snap) {
  const text = snap.gz ? await new Response(snap.blob.stream().pipeThrough(new DecompressionStream("gzip"))).text() : await snap.blob.text();
  return JSON.parse(text);
}
// list without the data itself, newest first
export async function list() { const all = await tx("readonly", s => s.getAll()); return (all || []).map(({ blob, ...m }) => ({ ...m, size: blob?.size || 0 })).sort((a, b) => b.at - a.at); }
export async function take(kind = "weekly") {
  const data = await store.exportAll(), keys = Object.keys(data.data || {}).length; if (!keys) return null;   // nothing to keep yet
  const { blob, gz, raw } = await pack(data), snap = { id: Date.now(), at: Date.now(), kind, keys, raw, gz, blob };
  await tx("readwrite", s => s.put(snap));
  const old = (await list()).filter(x => x.kind === kind).slice(kind === "weekly" ? KEEP : 1);   // keep the newest 4 weekly and 1 of each other kind
  for (const x of old) await tx("readwrite", s => s.delete(x.id));
  return { id: snap.id, at: snap.at, kind, keys, size: blob.size };
}
// once a week, quietly, when the app is idle
export async function auto() {
  try { const last = (await list()).find(x => x.kind === "weekly"); if (last && Date.now() - last.at < WEEK) return null; return await take("weekly"); } catch { return null; }
}
export async function restore(id) {
  const snap = await tx("readonly", s => s.get(id)); if (!snap) throw new Error("That backup is gone.");
  await take("before restore");   // so the restore itself can be undone
  const data = await unpack(snap); await store.clearAll(); await store.importAll(data); return true;
}
export async function download(id) {
  const snap = await tx("readonly", s => s.get(id)); if (!snap) throw new Error("That backup is gone.");
  const data = await unpack(snap); return { name: `content-engine-backup-${new Date(snap.at).toISOString().slice(0, 10)}.json`, text: JSON.stringify(data) };
}
// a downloaded copy is the only backup that survives losing this computer: remind once a month
export const markDownloaded = () => { try { localStorage.setItem("ce-backup-downloaded", String(Date.now())); } catch { } };
export const daysSinceDownload = () => { try { const t = +localStorage.getItem("ce-backup-downloaded"); return t ? Math.floor((Date.now() - t) / 864e5) : null; } catch { return null; } };
