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
- Reiter **Ausdauer**: Wochenplan für heute und die nächsten 6 Tage. Schaut, wann Kraft war bzw. ansteht (Tag A/B im Wechsel, Krafttage einstellbar), und schlägt Ausdauertage vor: locker am Tag vor oder nach Kraft, Intervalle höchstens 1× pro Woche und nur ohne Kraft am Tag davor und danach. Bergtouren zählen mit (ab 3 Std. reicht in der Woche danach eine Einheit). Einheiten mit Timer (Intervalle mit Phasen und Ton) oder nachträglich eintragen; Dauer wird schrittweise gesteigert. Logik in `js/cardio.js`
- Strong-CSV-Import
- Funktioniert offline, gleicht mit GitHub ab, sobald wieder Netz da ist

## Einrichtung
1. **GitHub Pages aktivieren:** Repo `Trainingsapp` › Settings › Pages › Branch `main`, Ordner `/ (root)`. Die App läuft dann unter `https://kimbaleo.github.io/Trainingsapp/`.
2. **Token erstellen:** GitHub › Settings › Developer settings › Fine-grained tokens › Generate new token.
   - Repository access: *Only select repositories* › `Trainingsdaten`
   - Permissions › Repository › **Contents: Read and write**
   - Ablaufdatum nach Wunsch (z. B. 1 Jahr)
3. **Auf dem iPhone:** Seite in Safari öffnen › Teilen › *Zum Home-Bildschirm*. App öffnen › Einstellungen › Token einfügen › *Speichern und verbinden*.

Der Token wird nur im Speicher der App auf deinem Gerät abgelegt und nur an api.github.com geschickt.

## Datenformat (Repo `Trainingsdaten`)
- `data/plans.json`: `{ plans: [{ id, name, note, exercises: [{ name, sets, repsMin, repsMax, rest (Sek.), inc (kg), start (kg|null), note }] }] }`
- `data/workouts/<Jahr>.json`: `{ year, workouts: [{ id, start, name, plan, durationMin, notes, source, updatedAt, exercises: [{ name, notes, sets: [{ w, r, type? }] }] }] }`
  - Ausdauer-Einheiten stehen in derselben Datei mit `kind: "cardio"`, `exercises: []` und `cardio: { session, device, intensity (locker|intervall|berg), min, speed?, incline?, level?, hr?, hm?, km?, feel? }`
- Optional in `data/plans.json`: `cardio: { perWeek, intervalsPerWeek, strengthDays (0 = So … 6 = Sa), hr, sessions?, tips? }`. Fehlende Werte kommen aus `DEFAULT_CARDIO` in `js/cardio.js`.

Pläne kannst du also auch direkt auf GitHub bearbeiten; die App holt sie beim nächsten Öffnen.

## Strong-Export einspielen ohne App
```
node tools/import-strong.mjs strong.csv ../Trainingsdaten
```

## Entwicklung
Keine Abhängigkeiten, kein Build. Lokal starten: `python3 -m http.server` und `http://localhost:8000` öffnen. Nach Änderungen an App-Dateien `VERSION` in `sw.js` erhöhen.
