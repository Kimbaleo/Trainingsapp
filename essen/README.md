# Ernährungs-App

Eigene Web-App (PWA) zum Erfassen von Mahlzeiten, getrennt von der Trainings-App. Läuft unter `https://kimbaleo.github.io/Trainingsapp/essen/` und wird auf dem iPhone als eigenes Symbol auf den Home-Bildschirm gelegt.

## Funktionen
- Tagessummen für kcal, Eiweiß, Fett, Kohlenhydrate, Ballaststoffe, Salz und Gemüse/Obst gegen die Ziele
- Tagesart Bürotag / Trainingstag / Wandertag mit eigenem kcal-Ziel
- Suchen in der Lebensmittelliste (`js/foods.js`) mit Standardportionen und Mengen-Faktor, eigene Lebensmittel von der Packung
- Vorlagen für typische Mahlzeiten, eigene Vorlagen aus einer eingetragenen Mahlzeit
- Sprechen/Tippen: „2 Scheiben Vollkornbrot, 125 g Hüttenkäse“ wird erkannt (ohne KI lokal, mit KI genauer)
- Foto: die KI (Claude API) erkennt Lebensmittel und Mengen, vor dem Speichern prüfbar
- Tagesauswertung mit Hinweisen und auf Wunsch ausführliche Coach-Auswertung per KI
- Verlauf der letzten 30 Tage

## Einrichtung
1. In Safari `kimbaleo.github.io/Trainingsapp/essen/` öffnen › Teilen › *Zum Home-Bildschirm*.
2. App › Einstellungen › GitHub-Token einfügen (derselbe wie in der Trainings-App) › *Speichern und verbinden*.
3. Optional für Fotos: auf console.anthropic.com einen API-Schlüssel erstellen und Guthaben aufladen, in Einstellungen › „KI für Foto und Sprache“ einfügen. Bleibt nur auf dem Gerät.

## Daten (Repo `Trainingsdaten`)
- `data/nutrition.json`: `{ goals, foods (eigene Lebensmittel), templates: [{ id, name, meal, items: [[foodId, Gramm]] }] }`
- `data/meals/<Jahr>.json`: `{ year, entries: [{ id, date, meal (frueh|mittag|snack|abend), time, name, food, grams, per100: { kcal, p, f, c, fib, salt, alc }, cat, src, updatedAt }], days: { "YYYY-MM-DD": { type (normal|training|wander), ai, aiAt, updatedAt } } }`

Nach Änderungen `VERSION` in `essen/sw.js` erhöhen.
