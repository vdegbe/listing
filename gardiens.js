// Logique pure (testable sans navigateur). `rows` = tableau de lignes (tableaux de cellules).
function norm(v) {
  return String(v == null ? "" : v).normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

// Repère les colonnes dont l'en-tête contient "gardien" (dans les 10 premières lignes).
function findColumns(rows) {
  for (let h = 0; h < Math.min(rows.length, 10); h++) {
    const cols = [];
    (rows[h] || []).forEach((c, i) => { if (norm(c).includes("gardien")) cols.push(i); });
    if (cols.length) return { headerRow: h, cols };
  }
  return null;
}

// Colonne téléphone éventuelle (en-tête contenant tel / phone / mobile).
function findPhoneCol(rows, headerRow) {
  const h = rows[headerRow] || [];
  const i = h.findIndex(c => /(^|\W)(tel|telephone|phone|mobile|portable)/.test(norm(c)));
  return i >= 0 ? i : -1;
}

// Compte pour une colonne : somme si la colonne est numérique, sinon noms distincts.
function countColumn(rows, headerRow, col) {
  const body = rows.slice(headerRow + 1);
  const vals = body.map(r => (r || [])[col]).filter(v => norm(v) !== "");
  const numeric = vals.length > 0 && vals.every(v => typeof v === "number" || /^\d+([.,]\d+)?$/.test(String(v).trim()));
  if (numeric) return { n: vals.reduce((s, v) => s + Number(String(v).replace(",", ".")), 0), mode: "somme" };
  // Texte : un même gardien apparaît sur plusieurs adresses -> on compte les noms distincts.
  const phoneCol = findPhoneCol(rows, headerRow);
  const seen = new Map();
  body.forEach(r => {
    const v = (r || [])[col];
    if (norm(v) === "") return;
    const key = norm(v).replace(/\s+/g, " ");
    const e = seen.get(key) || { name: String(v).trim().replace(/\s+/g, " "), count: 0, phone: "" };
    e.count++;
    if (!e.phone && phoneCol >= 0 && norm(r[phoneCol])) e.phone = String(r[phoneCol]).trim();
    seen.set(key, e);
  });
  const names = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return { n: names.length, mentions: vals.length, mode: "noms distincts", names, hasPhone: phoneCol >= 0 };
}

// Repli : lignes contenant le mot "gardien" dans une cellule.
function countRowsWithWord(rows) {
  return rows.filter(r => (r || []).some(c => norm(c).includes("gardien"))).length;
}

function analyzeSheet(rows) {
  const found = findColumns(rows);
  if (found) {
    const details = found.cols.map(c => ({ col: c, label: String(rows[found.headerRow][c]), ...countColumn(rows, found.headerRow, c) }));
    // Plusieurs colonnes "gardien" : on retient la première par défaut (l'utilisateur peut changer).
    return { method: "colonne", headerRow: found.headerRow, details, total: details[0].n };
  }
  return { method: "mot", total: countRowsWithWord(rows), details: [] };
}

if (typeof module !== "undefined") module.exports = { analyzeSheet, countColumn, norm };
