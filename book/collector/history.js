const key = "cop:collector-research:v2";
const legacyKey = "cop:collector-research:v1";
const kind = "city-on-paper-collector-research";
const fields = { id: 140, specimenId: 40, specimenTitle: 200, museumId: 140, title: 500,
  recorded: 32, height: 24, width: 24, notes: 8000, inscription: 4000, inscriptionSource: 12 };

function normalize(row) {
  if (!row || typeof row !== "object") throw Error("record");
  const copy = {};
  for (const [field, limit] of Object.entries(fields)) {
    const value = row[field] ?? "";
    if (typeof value !== "string" || value.length > limit) throw Error(field);
    copy[field] = value;
  }
  if (!copy.id || !Number.isFinite(Date.parse(copy.recorded))) throw Error("id or date");
  const fit = row.registration;
  copy.registration = null;
  if (fit != null) {
    const { inliers, candidates, residualPx } = fit;
    if (!Number.isSafeInteger(inliers) || !Number.isSafeInteger(candidates) || inliers < 0 ||
        candidates < inliers || !Number.isFinite(residualPx) || residualPx < 0) throw Error("registration");
    copy.registration = { inliers, candidates, residualPx };
  }
  return copy;
}

export function history(storage = localStorage) {
  const saved = JSON.parse(storage.getItem(key) || "[]").map(normalize);
  const seen = new Set(saved.map(row => row.id));
  const legacy = JSON.parse(storage.getItem(legacyKey) || "{}");
  for (const [museumId, row] of Object.entries(legacy)) {
    const id = "legacy:" + museumId;
    if (!seen.has(id)) saved.push(normalize({ ...row, museumId, id, specimenId: "", specimenTitle: "" }));
  }
  return saved.sort((a, b) => b.recorded.localeCompare(a.recorded));
}

export function appendResearch(record, storage = localStorage) {
  if (!record.specimenId) throw Error("specimen");
  const row = normalize({ ...record, id: crypto.randomUUID(), recorded: new Date().toISOString() });
  storage.setItem(key, JSON.stringify([row, ...history(storage)]));
  return row;
}

export function backupResearch(storage = localStorage) {
  return JSON.stringify({ kind, version: 2, entries: history(storage) }, null, 2);
}

export function restoreResearch(data, storage = localStorage) {
  const file = JSON.parse(data);
  if (file?.kind !== kind || file.version !== 2 || !Array.isArray(file.entries)) throw Error("backup");
  const current = history(storage);
  const byId = new Map(current.map(row => [row.id, row]));
  let count = 0;
  for (const entry of file.entries.map(normalize)) {
    const existing = byId.get(entry.id);
    if (existing) {
      if (JSON.stringify(existing) !== JSON.stringify(entry)) throw Error("conflicting backup entry");
      continue;
    }
    byId.set(entry.id, entry);
    count++;
  }
  storage.setItem(key, JSON.stringify([...byId.values()]));
  return count;
}
