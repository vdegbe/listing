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

// Compte pour une colonne : .
function countColumn(rows, headerRow, col) {
  const vals = rows.slice(headerRow + 1).map(r => (r || [])[col]).filter(v => norm(v) !== "");
  const numeric = vals.length > 0 && vals.every(v => typeof v === "number" || /^\d+([.,]\d+)?$/.test(String(v).trim()));
  if (numeric) return { n: vals.reduce((s, v) => s + Number(String(v).replace(",", ".")), 0), mode: "somme" };
  // Texte : un même gardien apparaît sur plusieurs adresses -> on compte les noms distincts.
  const seen = new Map();
  vals.forEach(v => {
    const key = norm(v).replace(/\s+/g, " ");
    const e = seen.get(key) || { name: String(v).trim().replace(/\s+/g, " "), count: 0 };
    e.count++; seen.set(key, e);
  });
  const names = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return { n: names.length, mentions: vals.length, mode: "noms distincts", names };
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
