// Import von Strong-CSV-Exporten (deutsche oder englische Spaltennamen).

export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const COLS = {
  date: ['Datum', 'Date'],
  workout: ['Workout-Name', 'Workout Name'],
  duration: ['Dauer', 'Duration'],
  exercise: ['Name der Übung', 'Exercise Name'],
  order: ['Reihenfolge festlegen', 'Set Order'],
  weight: ['Gewicht', 'Weight'],
  reps: ['Wiederh.', 'Reps'],
  distance: ['Entfernung', 'Distance'],
  seconds: ['Sekunden', 'Seconds'],
  notes: ['Notizen', 'Notes'],
  workoutNotes: ['Workout-Notizen', 'Workout Notes'],
  rpe: ['RPE'],
};

function parseDuration(s) {
  if (!s) return null;
  let min = 0;
  const h = /(\d+)\s*h/.exec(s); if (h) min += +h[1] * 60;
  const m = /(\d+)\s*min/.exec(s); if (m) min += +m[1];
  if (!h && !m && /^\d+$/.test(s.trim())) min = +s;
  return min || null;
}

const num = v => {
  if (v == null || v === '') return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

export function strongToWorkouts(text) {
  const rows = parseCSV(text);
  if (!rows.length) throw new Error('Leere Datei');
  const header = rows[0].map(h => h.trim());
  const idx = {};
  for (const [key, names] of Object.entries(COLS)) idx[key] = header.findIndex(h => names.includes(h));
  for (const k of ['date', 'workout', 'exercise', 'weight', 'reps']) {
    if (idx[k] < 0) throw new Error('Das sieht nicht wie ein Strong-Export aus (Spalte fehlt: ' + COLS[k][0] + ')');
  }
  const get = (r, k) => (idx[k] >= 0 ? (r[idx[k]] ?? '').trim() : '');
  const byKey = new Map();
  for (const r of rows.slice(1)) {
    const order = get(r, 'order');
    if (/ruhezeit|rest/i.test(order)) continue;
    const date = get(r, 'date');
    if (!date) continue;
    const name = get(r, 'workout');
    const key = date + '|' + name;
    let w = byKey.get(key);
    if (!w) {
      const start = date.replace(' ', 'T');
      w = {
        id: 'strong-' + start.replace(/[^0-9]/g, ''),
        start, name, plan: null,
        durationMin: parseDuration(get(r, 'duration')),
        notes: get(r, 'workoutNotes'),
        source: 'strong',
        exercises: [],
      };
      byKey.set(key, w);
    }
    if (!w.notes && get(r, 'workoutNotes')) w.notes = get(r, 'workoutNotes');
    const exName = get(r, 'exercise');
    let ex = w.exercises[w.exercises.length - 1];
    if (!ex || ex.name !== exName) {
      ex = { name: exName, notes: '', sets: [] };
      w.exercises.push(ex);
    }
    const note = get(r, 'notes');
    if (note && !ex.notes) ex.notes = note;
    const set = { w: num(get(r, 'weight')) ?? 0, r: num(get(r, 'reps')) ?? 0 };
    if (order && !/^\d+$/.test(order)) set.type = order; // z. B. W = Aufwärmen, D = Dropsatz
    const sec = num(get(r, 'seconds')); if (sec) set.sec = sec;
    const dist = num(get(r, 'distance')); if (dist) set.dist = dist;
    const rpe = num(get(r, 'rpe')); if (rpe) set.rpe = rpe;
    ex.sets.push(set);
  }
  return [...byKey.values()].sort((a, b) => a.start.localeCompare(b.start));
}
