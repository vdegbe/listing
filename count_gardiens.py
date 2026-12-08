#!/usr/bin/env python3
"""Compte le nombre de gardiens dans un fichier Excel.

Deux cas gérés pour chaque feuille :
1. Une colonne dont l'en-tête contient "gardien" -> on compte ses lignes non vides.
2. Sinon, les lignes dont une cellule contient "gardien" (ex. colonne Fonction/Poste).

Usage : python count_gardiens.py data/fichier.xlsx
"""
import sys
import unicodedata
from openpyxl import load_workbook


def norm(v):
    s = unicodedata.normalize("NFD", str(v or "")).encode("ascii", "ignore").decode()
    return s.strip().lower()


def count_sheet(ws):
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return 0, "feuille vide"
    # 1) colonne d'en-tête "gardien"
    for hi, header in enumerate(rows[:10]):
        cols = [i for i, h in enumerate(header) if "gardien" in norm(h)]
        if cols:
            n = sum(
                1 for r in rows[hi + 1:]
                if any(i < len(r) and norm(r[i]) for i in cols)
            )
            return n, f"colonne(s) d'en-tête « gardien » (ligne {hi + 1})"
    # 2) lignes contenant le mot "gardien"
    n = sum(1 for r in rows if any("gardien" in norm(c) for c in r))
    return n, "lignes contenant le mot « gardien »"


def main(path):
    wb = load_workbook(path, read_only=True, data_only=True)
    total = 0
    for ws in wb.worksheets:
        n, how = count_sheet(ws)
        print(f"- {ws.title}: {n} ({how})")
        total += n
    print(f"\nTOTAL GARDIENS : {total}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
