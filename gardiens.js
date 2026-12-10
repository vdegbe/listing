// Logique pure (testable sans navigateur). `rows` = tableau de lignes (tableaux de cellules).
function norm(v) {
  return String(v == null ? "" : v).normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

// Mot-clé trouvé dans un en-tête : gardien ou régisseur (singulier/pluriel, accents ignorés).
function kindOf(c) {
  const n = norm(c);
  if (n.includes("gardien")) return "gardien";
  if (n.includes("regisseur")) return "regisseur";
  return null;
}

// Une ligne d'en-tête : au moins 3 cellules renseignées et un libellé court.
// Certains plannings contiennent aussi des nombres/formules sur la ligne d'en-tête.
function isHeaderRow(r) {
  const cells = (r || []).filter(c => norm(c) !== "");
  return cells.length >= 3 && cells.every(c => typeof c !== "string" || c.length < 80);
}

// Repère les colonnes « gardien » / « régisseur » dans la première ligne d'en-tête trouvée.
function findColumns(rows) {
  for (let h = 0; h < Math.min(rows.length, 60); h++) {
    if (!isHeaderRow(rows[h])) continue;
    const cols = [];
    rows[h].forEach((c, i) => { const kind = kindOf(c); if (kind) cols.push({ col: i, kind }); });
    if (cols.length) return { headerRow: h, cols };
  }
  return null;
}

// Colonne téléphone éventuelle (en-tête contenant tel / phone / mobile).
function findPhoneCol(rows, headerRow) {
  const h = rows[headerRow] || [];
  return h.findIndex(c => /(^|\W)(tel|telephone|phone|mobile|portable)/.test(norm(c)));
}

// Une cellule peut contenir un ou plusieurs blocs « Nom\nTéléphone ».
function parsePeople(v) {
  // Certains exports concatènent plusieurs personnes avec « _ » au lieu d'un saut de ligne.
  const lines = String(v).split(/[\r\n_]+/).map(s => s.trim()).filter(Boolean);
  const people = [];
  let current = null;
  const phoneRe = /(?:\+33|0)\s?[1-9](?:[\s.]?\d{2}){4}/g;
  const emailRe = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;

  for (const line of lines) {
    const phones = line.match(phoneRe) || [];
    const email = (line.match(emailRe) || [""])[0];
    // Les codes numériques entre parenthèses (quelle que soit leur longueur)
    // et la mention « faux » sont des annotations, pas des éléments du nom.
    const isFalseEntry = /\(\s*faux\s*\)/i.test(line);
    let namePart = line.replace(phoneRe, " ").replace(emailRe, " ")
      .replace(/\(\s*\d+\s*\)/g, " ")
      .replace(/\(\s*faux\s*\)/ig, " ")
      .replace(/\b(t[eé]l[eé]phone|t[eé]l\.?|portable|mobile)\b\s*[:.]?/ig, " ")
      .replace(/\s+/g, " ").trim();

    if (isFalseEntry || /\b(poste\s+vacant|employ[eé]\s+d[’']immeuble|responsable|r[eé]gisseur|gardien)\b/i.test(namePart)) { current = null; continue; }
    if (namePart && isLikelyPersonName(namePart)) {
      current = { name: namePart, phone: "", email: "" };
      people.push(current);
    } else if (namePart) {
      current = null;
    }
    if (!current && (phones.length || email)) {
      current = { name: "", phone: "", email: "" };
      people.push(current);
    }
    if (current) {
      if (phones.length) current.phone = [...new Set([...(current.phone ? current.phone.split(" / ") : []), ...phones.map(p => p.replace(/\s+/g, " ").trim())])].join(" / ");
      if (email) current.email = email;
    }
  }
  return people.filter(p => p.name);
}

// Un nom doit contenir des lettres et ne pas être une ponctuation/code.
function isLikelyPersonName(name) {
  const s = String(name || "").trim();
  return [...s].filter(ch => /\p{L}/u.test(ch)).length >= 2
    && /^[\p{L}][\p{L}\s'’.-]*$/u.test(s);
}

// Clé stable : ignore les titres (M., Mme...) et l'ordre prénom/nom.
function personKey(name) {
  const tokens = norm(name)
    .replace(/[’'.,;:()_-]/g, " ")
    .replace(/^(?:m|mme|mr|madame|monsieur)\s+/, "")
    .split(/\s+/)
    .filter(Boolean)
    .sort();
  return tokens.join(" ");
}

// Compatibilité avec les anciens appels : renvoie la première personne de la cellule.
function parsePerson(v) {
  return parsePeople(v)[0] || { name: "", phone: "", email: "" };
}

function addOther(map, value, row) {
  const key = norm(value);
  const item = map.get(key) || { value, count: 0, rows: [] };
  item.count++;
  item.rows.push(row);
  map.set(key, item);
}

// Compte pour une colonne : somme si numérique, sinon personnes distinctes.
function countColumn(rows, headerRow, col, kind) {
  const headerKey = norm(rows[headerRow][col]);
  const body = rows.slice(headerRow + 1);
  // En-têtes répétés plus bas dans la feuille : ignorés.
  const cells = body.map(r => (r || [])[col]).filter(v => norm(v) !== "" && norm(v) !== headerKey);
  const numeric = cells.length > 0 && cells.every(v => typeof v === "number" || /^\d+([.,]\d+)?$/.test(String(v).trim()));
  const label = String(rows[headerRow][col]).replace(/\s+/g, " ").trim();
  if (numeric) return { col, kind, label, n: cells.reduce((s, v) => s + Number(String(v).replace(",", ".")), 0), mode: "somme" };

  const phoneCol = findPhoneCol(rows, headerRow);
  const seen = new Map();
  let vacants = 0, mentions = 0;
  const otherMap = new Map();
  body.forEach((r, rowIndex) => {
    const v = (r || [])[col];
    if (norm(v) === "" || norm(v) === headerKey) return;
    if (norm(v).includes("vacant")) {
      vacants++;
      addOther(otherMap, "Poste vacant", rowIndex + headerRow + 2);
      return;
    }      // « 01 poste vacant »
    const lines = String(v).split(/[\\r\\n_]+/).map(x => x.trim()).filter(Boolean);
    lines.forEach(line => {
      if (parsePeople(line).length) return;
      const leftover = line.replace(/(?:\\+33|0)\\s?[1-9](?:[\\s.]?\\d{2}){4}/g, " ")
        .replace(/[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+/g, " ")
        .replace(/\\(\\s*\\d+\\s*\\)/g, " ")
        .replace(/\\b(t[eé]l[eé]phone|t[eé]l\\.?|portable|mobile)\\b\\s*[:.]?/ig, " ")
        .replace(/\\s+/g, " ").trim();
      if (leftover) addOther(otherMap, leftover, rowIndex + headerRow + 2);
    });
    const people = parsePeople(v);
    people.forEach(p => {
      if (!p.name) return;
      mentions++;
      const key = personKey(p.name);
      const e = seen.get(key) || { name: p.name, count: 0, phone: "", email: "" };
      e.count++;
      e.phone = e.phone || p.phone || (phoneCol >= 0 && norm(r[phoneCol]) ? String(r[phoneCol]).trim() : "");
      e.email = e.email || p.email;
      seen.set(key, e);
    });
  });
  const names = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return {
    col, kind, label, n: names.length, mentions, vacants, mode: "personnes distinctes", names, others: [...otherMap.values()].sort((a, b) => a.value.localeCompare(b.value, "fr")),
    hasPhone: names.some(p => p.phone), hasEmail: names.some(p => p.email),
  };
}

// Repli : lignes contenant le mot « gardien » ou « régisseur » dans une cellule.
function countRowsWithWord(rows) {
  return rows.filter(r => (r || []).some(c => kindOf(c))).length;
}

function analyzeSheet(rows) {
  const found = findColumns(rows);
  if (found) {
    const details = found.cols.map(c => countColumn(rows, found.headerRow, c.col, c.kind));
    return { method: "colonne", headerRow: found.headerRow, details, total: details[0].n };
  }
  return { method: "mot", total: countRowsWithWord(rows), details: [] };
}

if (typeof module !== "undefined") module.exports = { analyzeSheet, countColumn, parsePerson, parsePeople, personKey, norm };
