// Wandelt einen Strong-CSV-Export in die Jahresdateien des Daten-Repos um.
// Aufruf: node tools/import-strong.mjs <strong.csv> <pfad/zum/daten-repo>
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { strongToWorkouts } from '../js/strong.js';

const [csv, out] = process.argv.slice(2);
if (!csv || !out) { console.error('Aufruf: node tools/import-strong.mjs <strong.csv> <daten-repo>'); process.exit(1); }
const list = strongToWorkouts(readFileSync(csv, 'utf8'));
const dir = join(out, 'data', 'workouts');
mkdirSync(dir, { recursive: true });
const byYear = {};
for (const w of list) { w.updatedAt = 1; (byYear[w.start.slice(0, 4)] ||= []).push(w); }
for (const [y, ws] of Object.entries(byYear)) {
  const file = join(dir, `${y}.json`);
  const existing = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).workouts : [];
  const ids = new Set(existing.map(w => w.id));
  const merged = [...existing, ...ws.filter(w => !ids.has(w.id))].sort((a, b) => a.start.localeCompare(b.start));
  writeFileSync(file, JSON.stringify({ year: +y, workouts: merged }, null, 1) + '\n');
  console.log(`${y}: ${merged.length} Einheiten`);
}
