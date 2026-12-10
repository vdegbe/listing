const { analyzeSheet, parsePerson, personKey } = require("./gardiens.js");
const assert = require("assert");
const names = r => r.details[0].names.map(x => [x.name, x.count]);

assert.strictEqual(analyzeSheet([["Adresse","Gardien","x"],["1","Dupont",""],["2","",""],["3","Martin",""],["4"," dupont ",""]]).total, 2);
assert.strictEqual(analyzeSheet([["Cité","Nb Gardiens","x"],["A",2,""],["B",3,""]]).total, 5);
assert.strictEqual(analyzeSheet([["Nom"],["X","Agent"],["Y","Agent"],["Z","Agent"]]).method, "introuvable");
assert.deepStrictEqual(names(analyzeSheet([["a","Gardien","c"],["","Zoé Roy",""],["","Ali Ba",""],["","zoé roy",""]])), [["Ali Ba",1],["Zoé Roy",2]]);

const tp = analyzeSheet([["Adresse","Gardiens","N° téléphone"],["a","Zoé","06 01 02 03 04"],["b","Zoé",""],["c","Ali","06 02 03 04 05"]]);
assert.strictEqual(tp.details[0].names.find(x => x.name === "Zoé").phone, "06 01 02 03 04");

const reg = analyzeSheet([
  ["GROUPES", "REGISSEURS D'IMMEUBLES", "ADRESSES"],
  ["g1", "01 poste vacant", "x"],
  ["g2", "Alice DUPONT\nTél. 06 00 00 00 01\nalice@example.com", "y"],
  ["GROUPES", "REGISSEURS D'IMMEUBLES", "ADRESSES"],
  ["g3", "Bob MARTIN\nTél. 06.00.00.00.02", "z"],
  ["g4", "Alice DUPONT\nTél. 06 00 00 00 01", "z"]
]);
assert.strictEqual(reg.total, 2);
assert.strictEqual(reg.details[0].kind, "regisseur");
assert.strictEqual(reg.details[0].vacants, 1);
assert.strictEqual(reg.details[0].names.find(x => x.name === "Alice DUPONT").email, "alice@example.com");

assert.deepStrictEqual(parsePerson("Claire DURAND\nTél. 06 00 00 00 03"), { name: "Claire DURAND", phone: "06 00 00 00 03", email: "" });
assert.strictEqual(personKey("M. Jean DUPONT"), personKey("Dupont Jean"));
assert.strictEqual(personKey("Mme Zoé Roy"), personKey("Roy Zoe"));

const planning = analyzeSheet([
  ["Titre du planning"],
  ["", "DATE", "HORAIRE", "GARDIENS", "PROGRAMME", "RESIDENCE", "ADRESSES", "COMMUNES", "LOGEMENTS", "", "REMARQUES", "RESPONSABLES", "", "", 0.25],
  ["", "28/12/2026", "JOURNEE", "M. Andre DUZEROL\n06 21 31 26 98", 4315, "Résidence A"],
  ["", "", "", "", 4303, "Résidence B"],
  ["", "", "", "M. Jamal ZERYOUCH\n06 70 37 09 17\nSédar KINZONZI\n07 89 51 81 07", 4305, "Résidence C"],
  ["", "", "", "Jamal ZERYOUCH\n06 70 37 09 17", 4307, "Résidence D"],
  ["", "", "", "M. KTORZA Cédric\n01 48 53 32 65", 4309, "Résidence E"],
  ["", "", "", "Cédric KTORZA\n01 48 53 32 65", 4310, "Résidence F"]
]);
assert.strictEqual(planning.total, 4);
assert.strictEqual(planning.details[0].mentions, 6);
assert.strictEqual(planning.details[0].names.find(x => x.name.includes("ZERYOUCH")).count, 2);

// Sans en-tête gardien, détection de données avec téléphones, mais confirmation obligatoire.
const inferred = analyzeSheet([
  ["Planning", "Adresse"],
  ["Jean DUPONT\n06 01 02 03 04", "1 rue A"],
  ["Marie MARTIN\n06 02 03 04 05", "2 rue B"]
]);
assert.strictEqual(inferred.method, "heuristique");
assert.strictEqual(inferred.needsConfirmation, true);
console.log("Tests unitaires OK");
