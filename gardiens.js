// Moteur d'analyse hybride : en-têtes explicites + indices dans les données.
// Le traitement reste local dans le navigateur.
function norm(v) {
  return String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

function kindOf(c) {
  const n = norm(c);
  if (/\b(gardien|gardiens|gardienne|gardiennes)\b/.test(n)) return "gardien";
  if (/\b(regisseur|regisseurs|regisseuse|regisseuses)\b/.test(n)) return "regisseur";
  return null;
}

function isHeaderRow(r) {
  const cells = (r || []).filter(c => norm(c) !== "");
  return cells.length >= 2 && cells.every(c => typeof c !== "string" || c.length < 100);
}

function findColumns(rows) {
  // On parcourt toute la feuille : certains fichiers ont plusieurs lignes de titre.
  for (let h = 0; h < Math.min(rows.length, 150); h++) {
    if (!isHeaderRow(rows[h])) continue;
    const cols = [];
    rows[h].forEach((c, i) => {
      const kind = kindOf(c);
      if (kind) cols.push({ col: i, kind, label: String(c).trim(), confidence: "élevée", reason: "En-tête explicite" });
    });
    if (cols.length) return { headerRow: h, cols };
  }
  return null;
}

function findPhoneCol(rows, headerRow) {
  const h = rows[headerRow] || [];
  return h.findIndex(c => /(^|\W)(tel|telephone|phone|mobile|portable)/.test(norm(c)));
}

const phoneRe = /(?:\+33|0)\s?[1-9](?:[\s.]?\d{2}){4}/g;
const emailRe = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;

function parsePeople(v) {
  const lines = String(v == null ? "" : v).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const people = [];
  let current = null;
  for (const line of lines) {
    const phones = line.match(phoneRe) || [];
    const email = (line.match(emailRe) || [""])[0];
    const namePart = line.replace(phoneRe, " ").replace(emailRe, " ")
      .replace(/\b(t[eé]l[eé]phone|t[eé]l\.?|portable|mobile)\b\s*[:.]?/ig, " ")
      .replace(/\s+/g, " ").trim();
    if (namePart && !/^[-–:;,.]+$/.test(namePart)) {
      current = { name: namePart, phone: "", email: "" };
      people.push(current);
    }
    if (current) {
      if (phones.length) current.phone = [...new Set([...(current.phone ? current.phone.split(" / ") : []), ...phones.map(p => p.replace(/\s+/g, " ").trim())])].join(" / ");
      if (email) current.email = email;
    }
  }
  return people.filter(p => p.name);
}

function personKey(name) {
  const tokens = norm(name)
    .replace(/[’'.,;:()_-]/g, " ")
    .replace(/^(?:m|mme|mr|madame|monsieur)\s+/, "")
    .split(/\s+/)
    .filter(Boolean)
    .sort();
  return tokens.join(" ");
}

function parsePerson(v) {
  return parsePeople(v)[0] || { name: "", phone: "", email: "" };
}

function isNumeric(v) {
  return typeof v === "number" || (String(v).trim() !== "" && /^\d+([.,]\d+)?$/.test(String(v).trim()));
}

function countColumn(rows, headerRow, col, kind, meta = {}) {
  const headerKey = norm(rows[headerRow] && rows[headerRow][col]);
  const body = rows.slice(headerRow + 1);
  const cells = body.map(r => (r || [])[col]).filter(v => norm(v) !== "" && norm(v) !== headerKey);
  const label = String(meta.label || (rows[headerRow] || [])[col] || ("Colonne " + (col + 1))).replace(/\s+/g, " ").trim();
  const numeric = cells.length > 0 && cells.every(isNumeric);
  if (numeric) {
    return { col, kind, label, n: cells.reduce((s, v) => s + Number(String(v).replace(",", ".")), 0), mode: "somme", names: null, confidence: meta.confidence || "élevée", reason: meta.reason || "Valeurs numériques sous un en-tête explicite" };
  }

  const phoneCol = findPhoneCol(rows, headerRow);
  const seen = new Map();
  let vacants = 0, mentions = 0;
  body.forEach(r => {
    const v = (r || [])[col];
    if (norm(v) === "" || norm(v) === headerKey) return;
    if (/\b(vacant|vacance|non pourvu)\b/.test(norm(v))) { vacants++; return; }
    parsePeople(v).forEach(p => {
      if (!p.name) return;
      mentions++;
      const key = personKey(p.name);
      if (!key) return;
      const e = seen.get(key) || { name: p.name, count: 0, phone: "", email: "" };
      e.count++;
      e.phone = e.phone || p.phone || (phoneCol >= 0 && norm(r[phoneCol]) ? String(r[phoneCol]).trim() : "");
      e.email = e.email || p.email;
      seen.set(key, e);
    });
  });
  const names = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return {
    col, kind, label, n: names.length, mentions, vacants, mode: "personnes distinctes", names,
    hasPhone: names.some(p => p.phone), hasEmail: names.some(p => p.email),
    confidence: meta.confidence || "élevée", reason: meta.reason || "En-tête explicite"
  };
}

// Secours : cherche une colonne de personnes à partir des données (notamment noms + téléphones).
// Ce résultat est volontairement à confirmer : une colonne de responsables peut lui ressembler.
function inferColumns(rows) {
  const width = Math.max(0, ...rows.map(r => (r || []).length));
  const candidates = [];
  for (let col = 0; col < width; col++) {
    let phoneCells = 0, personCells = 0, multilineCells = 0, headerRow = -1, header = "";
    for (let h = 0; h < Math.min(rows.length, 150); h++) {
      const v = norm((rows[h] || [])[col]);
      if (/\b(nom|agent|personnel|intervenant|equipe|équipe)\b/.test(v)) { headerRow = h; header = String(rows[h][col]); break; }
    }
    const start = headerRow >= 0 ? headerRow + 1 : 0;
    for (let r = start; r < rows.length; r++) {
      const v = (rows[r] || [])[col];
      if (!norm(v)) continue;
      const phones = String(v).match(phoneRe) || [];
      if (phones.length) {
        phoneCells++;
        if (parsePeople(v).length) personCells++;
      }
      if (String(v).includes("\n") && parsePeople(v).length) multilineCells++;
    }
    const score = phoneCells * 3 + personCells * 2 + multilineCells + (headerRow >= 0 ? 2 : 0);
    if (phoneCells >= 1 && personCells >= 1 && score >= 6) {
      candidates.push({
        col, kind: "gardien", label: header || ("Colonne " + (col + 1)),
        confidence: "à confirmer",
        reason: "Colonne repérée grâce aux noms et numéros de téléphone",
        score, headerRow: headerRow >= 0 ? headerRow : 0
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 6);
}

function countRowsWithWord(rows) {
  return rows.filter(r => (r || []).some(c => kindOf(c))).length;
}

function analyzeSheet(rows) {
  const found = findColumns(rows);
  if (found) {
    const details = found.cols.map(c => countColumn(rows, found.headerRow, c.col, c.kind, c));
    return {
      method: "colonne", headerRow: found.headerRow, details,
      total: details[0].n, needsConfirmation: details.length > 1,
      confidence: details.length > 1 ? "à confirmer" : "élevée"
    };
  }
  const inferred = inferColumns(rows);
  if (inferred.length) {
    const details = inferred.map(c => countColumn(rows, c.headerRow, c.col, c.kind, c));
    return { method: "heuristique", headerRow: inferred[0].headerRow, details, total: details[0].n, needsConfirmation: true, confidence: "à confirmer" };
  }
  return { method: "introuvable", total: 0, details: [], needsConfirmation: true, confidence: "faible", fallbackMentions: countRowsWithWord(rows) };
}

if (typeof module !== "undefined") module.exports = {
  analyzeSheet, countColumn, parsePerson, parsePeople, personKey, norm, inferColumns
};
