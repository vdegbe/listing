const { analyzeSheet } = require("./gardiens.js");
const assert = require("assert");
// colonne texte
assert.strictEqual(analyzeSheet([["Adresse","Gardien"],["1","Dupont"],["2",""],["3","Martin"],["4"," dupont "]]).total, 2);
// colonne numérique "Nb gardiens"
assert.strictEqual(analyzeSheet([["Cité","Nb Gardiens"],["A",2],["B",3]]).total, 5);
// repli sur le mot
assert.strictEqual(analyzeSheet([["Nom","Poste"],["X","Gardien"],["Y","Agent"],["Z","GARDIEN"]]).total, 2);
console.log("OK");
// Fichier réel (si présent) : Agence d'Orly -> 21 gardiens distincts
const fs = require("fs");
const p = process.argv[2];
if (p) {
  const XLSX = require("xlsx");
  const ws = XLSX.readFile(p).Sheets["Feuil1"];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: true });
  const r = analyzeSheet(rows);
  console.log("Fichier réel:", r.total, r.details[0]);
  assert.strictEqual(r.total, 21);
}
// Noms affichés
const t = analyzeSheet([["Gardien"],["Zoé Roy"],["Ali Ba"],["zoé roy"]]);
assert.deepStrictEqual(t.details[0].names.map(x => [x.name, x.count]), [["Ali Ba",1],["Zoé Roy",2]]);
console.log("Noms OK");
// Téléphone associé
const tp = analyzeSheet([["Adresse","Gardiens","N° téléphone"],["a","Zoé","06 01"],["b","Zoé",""],["c","Ali","06 02"]]);
assert.strictEqual(tp.details[0].names.find(x => x.name === "Zoé").phone, "06 01");
assert.strictEqual(tp.details[0].hasPhone, true);
console.log("Tel OK");
