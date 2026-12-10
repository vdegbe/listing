const { analyzeSheet, parsePerson } = require("./gardiens.js");
const assert = require("assert");
const names = r => r.details[0].names.map(x => [x.name, x.count]);

// Colonne texte : doublons et casse
assert.strictEqual(analyzeSheet([["Adresse","Gardien","x"],["1","Dupont",""],["2","",""],["3","Martin",""],["4"," dupont ",""]]).total, 2);
// Colonne numérique
assert.strictEqual(analyzeSheet([["Cité","Nb Gardiens","x"],["A",2,""],["B",3,""]]).total, 5);
// Repli sur le mot
assert.strictEqual(analyzeSheet([["Nom"],["X","Gardien"],["Y","Agent"],["Z","GARDIEN"]]).total, 2);
// Noms triés, regroupés
assert.deepStrictEqual(names(analyzeSheet([["a","Gardien","c"],["","Zoé Roy",""],["","Ali Ba",""],["","zoé roy",""]])), [["Ali Ba",1],["Zoé Roy",2]]);
// Téléphone en colonne
const tp = analyzeSheet([["Adresse","Gardiens","N° téléphone"],["a","Zoé","06 01 02 03 04"],["b","Zoé",""],["c","Ali","06 02 03 04 05"]]);
assert.strictEqual(tp.details[0].names.find(x => x.name === "Zoé").phone, "06 01 02 03 04");

// Régisseurs : en-têtes répétés, « Nom\nTél.\nmail », postes vacants
const reg = analyzeSheet([
  ["Titre"], ["a", "b", "c"],
  ["GROUPES", "REGISSEURS D'IMMEUBLES", "ADRESSES"],
  ["g1", "01 poste vacant", "x"],
  ["g2", "Alice DUPONT\nTél. 06 00 00 00 01\nalice@example.com", "y"],
  ["GROUPES", "REGISSEURS D'IMMEUBLES", "ADRESSES"],
  ["g3", "\n\nBob MARTIN\nTél. 06.00.00.00.02", "z"],
  ["g4", "Alice DUPONT\nTél. 06 00 00 00 01", "z"],
]);
assert.strictEqual(reg.total, 2);
assert.strictEqual(reg.details[0].kind, "regisseur");
assert.strictEqual(reg.details[0].vacants, 1);
assert.strictEqual(reg.details[0].names.find(x => x.name === "Alice DUPONT").email, "alice@example.com");
// Phrase de synthèse contenant « régisseur » ne doit pas servir d'en-tête
assert.strictEqual(analyzeSheet([["Eric SAME - Régisseur rattaché à secteur", "", 12], ["a", "REGISSEURS", "c"], ["", "Zoé", ""]]).total, 1);
assert.deepStrictEqual(parsePerson("Claire DURAND\nTél. 06 00 00 00 03"), { name: "Claire DURAND", phone: "06 00 00 00 03", email: "" });
assert.strictEqual(parsePerson("Michel Tellier").name, "Michel Tellier");
console.log("Tests unitaires OK");


// Planning opérationnel : en-tête avec une valeur numérique hors des libellés,
// cellule fusionnée/étendue et plusieurs gardiens dans une même cellule.
const planning = analyzeSheet([
  ["Titre du planning"],
  ["", "DATE", "HORAIRE", "GARDIENS", "PROGRAMME", "RESIDENCE", "ADRESSES", "COMMUNES", "LOGEMENTS", "", "REMARQUES", "RESPONSABLES", "", "", 0.25],
  ["", "28/12/2026", "JOURNEE", "M. Andre DUZEROL\\n06 21 31 26 98", 4315, "Résidence A", "73 avenue Carnot"],
  ["", "", "", "", 4303, "Résidence B", "78 avenue Carnot"],
  ["", "", "", "M. Jamal ZERYOUCH\\n06 70 37 09 17\\nSédar KINZONZI\\n07 89 51 81 07", 4305, "Résidence C"],
  ["", "", "", "Jamal ZERYOUCH\\n06 70 37 09 17", 4307, "Résidence D"],
  ["", "", "", "M. KTORZA Cédric\\n01 48 53 32 65", 4309, "Résidence E"],
  ["", "", "", "Cédric KTORZA\\n01 48 53 32 65", 4310, "Résidence F"]
]);
assert.strictEqual(planning.method, "colonne");
assert.strictEqual(planning.details[0].kind, "gardien");
assert.strictEqual(planning.total, 4); // Andre, Jamal, Sédar et Cédric
assert.strictEqual(planning.details[0].mentions, 6);
assert.strictEqual(planning.details[0].names.find(x => x.name.includes("ZERYOUCH")).count, 2);


// Codes entre parenthèses dans la colonne GARDIENS : ils ne sont pas des personnes.
const a09 = analyzeSheet([
  ["DATE", "HORAIRE", "GARDIENS"],
  ["1", "JOURNEE", "Gilles POIRIER\n06 21 10 02 93\n( 902905)"],
  ["2", "JOURNEE", "(900804)"],
  ["3", "JOURNEE", "BOUNA DOUKOURE\n06.74.13.14.30\n(902902)"],
  ["4", "JOURNEE", "Gilles POIRIER\n06 21 10 02 93\n( 902905)"],
  ["5", "JOURNEE", "Xavier PETIT\n06 34 87 41 98 (902910)"],
  ["6", "JOURNEE", "Poste vacant"]
]);
assert.strictEqual(a09.total, 3);
assert.deepStrictEqual(a09.details[0].names.map(p => p.name), ["BOUNA DOUKOURE", "Gilles POIRIER", "Xavier PETIT"]);
assert.strictEqual(a09.details[0].mentions, 4);
assert.strictEqual(personKey("M. Jean DUPONT"), personKey("Dupont Jean"));


// A03 : les codes entre parenthèses et les téléphones ne font pas partie du nom.
// Les personnes concaténées avec « _ » doivent être séparées et « (faux) » ignoré.
const a03Names = parsePerson("Richard   EVENISSE\n07.88.30.77.10\n(902502)");
assert.strictEqual(a03Names.name, "Richard EVENISSE");
const a03Multiple = require("./gardiens.js").parsePeople("Arnaud LE BORGNE (1579) 06 25 60 34 03_Yannick GOURDAUT (2833) 06.80.72.79.30");
assert.deepStrictEqual(a03Multiple.map(p => p.name), ["Arnaud LE BORGNE", "Yannick GOURDAUT"]);
const a03False = require("./gardiens.js").parsePeople("Yohann ANTONIN (7814) 06 07 43 32 75 (faux)");
assert.deepStrictEqual(a03False, []);


// Les contenus qui ne ressemblent pas à un nom sont exclus et signalés dans les erreurs.
const invalidName = analyzeSheet([
  ["Adresse", "GARDIENS", "Téléphone"],
  ["A", "???", "06 70 19 01 83"],
  ["B", "Richard EVENISSE (902502)", "07.88.30.77.10"],
]);
assert.strictEqual(invalidName.total, 1);
assert.deepStrictEqual(invalidName.details[0].names.map(p => p.name), ["Richard EVENISSE"]);
assert.strictEqual(invalidName.details[0].vacants, 0);
const vacancyCheck = analyzeSheet([["Adresse", "Régisseurs", "x"], ["A", "Poste vacant", ""], ["B", "Jean DUPONT", ""]]);
assert.strictEqual(vacancyCheck.total, 1);
assert.strictEqual(vacancyCheck.details[0].vacants, 1);


// Les contenus qui ne sont pas des noms sont listés avec leur fréquence et leur ligne Excel.
const otherItems = analyzeSheet([
  ["Adresse", "GARDIENS", "Téléphone"],
  ["A", "???", ""],
  ["B", "Employé d'immeuble", ""],
  ["C", "Poste vacant", ""],
  ["D", "Jean DUPONT", ""]
]).details[0];
assert.strictEqual(otherItems.total, 1);
assert.deepStrictEqual(otherItems.others.map(x => x.value), ["???", "Employé d'immeuble", "Poste vacant"]);
assert.deepStrictEqual(otherItems.others.map(x => x.count), [1, 1, 1]);
assert.deepStrictEqual(otherItems.others.map(x => x.rows), [[2], [3], [4]]);
