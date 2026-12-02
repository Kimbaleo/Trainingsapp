# Trainings-App

Eigene Trainings-App fürs iPhone, als Web-App (PWA) über GitHub Pages. Pläne und Trainings liegen als JSON im privaten Repo `Trainingsdaten`.

## Funktionen
- Trainingspläne (Tag A, B, Bonustag C) starten, Gewicht und Wiederholungen pro Satz eintragen und abhaken
- Vorschlag fürs Gewicht aus dem letzten Training (doppelte Progression: alle Sätze an der oberen Wdh.-Zahl → Gewicht steigt um den Steigerungsschritt)
- Pausentimer mit Ton, Bildschirm bleibt an
- Pläne direkt in der App ändern: Übungen, Sätze, Wiederholungen, Pausen, Steigerung, Startgewicht
- Verlauf mit Einheiten pro Woche und Diagramm pro Übung
- Piktogramm für jede Übung (in Training, Plänen und Verlauf), Zuordnung über den Übungsnamen in `js/pictos.js`
- Übungsauswahl nach Muskelgruppen (mit Suche) beim Hinzufügen im Training und in Plänen, Katalog in `js/catalog.js`
- Übung im Training ersetzen (⇄), wahlweise nur für dieses Training oder dauerhaft im Plan
- Strong-CSV-Import
- **Essen**: Mahlzeiten erfassen und kcal, Eiweiß, Fett, Kohlenhydrate, Ballaststoffe, Salz und Gemüse/Obst pro Tag aufsummieren
  - Suchen in der Lebensmittelliste (`js/foods.js`) mit Standardportionen und Mengen-Faktor, eigene Lebensmittel von der Packung
  - Vorlagen für typische Mahlzeiten (Frühstück, Abendbrot, Snack, Bier), eigene Vorlagen aus einer eingetragenen Mahlzeit
  - Sprechen/Tippen: Text wie „2 Scheiben Vollkornbrot, 125 g Hüttenkäse“ wird erkannt (ohne KI lokal, mit KI genauer)
  - Foto: die KI (Claude API) erkennt Lebensmittel und Mengen, vor dem Speichern prüfbar
  - Tagesauswertung mit Hinweisen (Regeln nach den Zielen) und auf Wunsch ausführliche Coach-Auswertung per KI
  - Tagesart Bürotag / Trainingstag / Wandertag mit eigenem kcal-Ziel, Ziele in den Einstellungen änderbar
- Funktioniert offline, gleicht mit GitHub ab, sobald wieder Netz da ist

## Einrichtung
1. **GitHub Pages aktivieren:** Repo `Trainingsapp` › Settings › Pages › Branch `main`, Ordner `/ (root)`. Die App läuft dann unter `https://kimbaleo.github.io/Trainingsapp/`.
2. **Token erstellen:** GitHub › Settings › Developer settings › Fine-grained tokens › Generate new token.
   - Repository access: *Only select repositories* › `Trainingsdaten`
   - Permissions › Repository › **Contents: Read and write**
   - Ablaufdatum nach Wunsch (z. B. 1 Jahr)
3. **Auf dem iPhone:** Seite in Safari öffnen › Teilen › *Zum Home-Bildschirm*. App öffnen › Einstellungen › Token einfügen › *Speichern und verbinden*.

Der Token wird nur im Speicher der App auf deinem Gerät abgelegt und nur an api.github.com geschickt.

4. **Optional, für Foto-Erkennung und KI:** Auf console.anthropic.com einen API-Schlüssel erstellen und Guthaben aufladen. In der App › Einstellungen › „KI für Foto und Sprache“ einfügen. Der Schlüssel bleibt nur auf dem Gerät und geht nur an api.anthropic.com.

## Datenformat (Repo `Trainingsdaten`)
- `data/plans.json`: `{ plans: [{ id, name, note, exercises: [{ name, sets, repsMin, repsMax, rest (Sek.), inc (kg), start (kg|null), note }] }] }`
- `data/workouts/<Jahr>.json`: `{ year, workouts: [{ id, start, name, plan, durationMin, notes, source, updatedAt, exercises: [{ name, notes, sets: [{ w, r, type? }] }] }] }`

- `data/nutrition.json`: `{ goals, foods (eigene Lebensmittel), templates: [{ id, name, meal, items: [[foodId, Gramm]] }] }`
- `data/meals/<Jahr>.json`: `{ year, entries: [{ id, date, meal (frueh|mittag|snack|abend), time, name, food, grams, per100: { kcal, p, f, c, fib, salt, alc }, cat, src, updatedAt }], days: { "YYYY-MM-DD": { type (normal|training|wander), ai, aiAt, updatedAt } } }`

Pläne kannst du also auch direkt auf GitHub bearbeiten; die App holt sie beim nächsten Öffnen.

## Strong-Export einspielen ohne App
```
node tools/import-strong.mjs strong.csv ../Trainingsdaten
```

## Entwicklung
Keine Abhängigkeiten, kein Build. Lokal starten: `python3 -m http.server` und `http://localhost:8000` öffnen. Nach Änderungen an App-Dateien `VERSION` in `sw.js` erhöhen.
