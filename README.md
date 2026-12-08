# listing

Page web pour obtenir le **nombre total de gardiens** d'un fichier Excel (le fichier change à chaque fois).

## Utilisation
Ouvrir `index.html` (ou la version en ligne) puis glisser un fichier `.xlsx`.
Le traitement se fait dans le navigateur : aucune donnée n'est envoyée.

## Fonctionnement
Pour chaque feuille :
1. repère la colonne dont l'en-tête contient « gardien » (accents/majuscules ignorés) ;
   somme si la colonne est numérique, sinon nombre de **noms distincts** (un gardien répété sur plusieurs adresses n'est compté qu'une fois) ;
2. sinon, compte les lignes où le mot « gardien » apparaît.
Si plusieurs colonnes correspondent, un menu permet de choisir. Le total additionne toutes les feuilles.
