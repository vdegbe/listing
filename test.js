const { analyzeSheet } = require("./gardiens.js");
const assert = require("assert");
// colonne texte
assert.strictEqual(analyzeSheet([["Adresse","Gardien"],["1","Dupont"],["2",""],["3","Martin"]]).total, 2);
// colonne numérique "Nb gardiens"
assert.strictEqual(analyzeSheet([["Cité","Nb Gardiens"],["A",2],["B",3]]).total, 5);
// repli sur le mot
assert.strictEqual(analyzeSheet([["Nom","Poste"],["X","Gardien"],["Y","Agent"],["Z","GARDIEN"]]).total, 2);
console.log("OK");
