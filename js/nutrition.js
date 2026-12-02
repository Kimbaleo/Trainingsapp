// Ernährung: lokaler Zustand, Abgleich mit dem Daten-Repo, Tagessummen und Auswertung.
import { FOODS, DEFAULT_GOALS, DEFAULT_TEMPLATES, MEALS } from './foods.js';

const KEY = 'trainingsapp.v1.ern.';
const CONF_PATH = 'data/nutrition.json';
const DIR = 'data/meals';

const load = (k, fallback) => {
  try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};
const save = (k, v) => {
  try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { console.warn('Speichern fehlgeschlagen', e); }
};

export const nstate = {
  entries: load('entries', {}),   // id -> Eintrag
  days: load('days', {}),         // 'YYYY-MM-DD' -> { type, ai, aiAt, updatedAt }
  conf: load('conf', null),       // { goals, foods (eigene), templates }
  pending: load('pending', { conf: false, years: [] }),
  apiKey: load('apikey', ''),     // Claude-API-Schlüssel, bleibt nur auf diesem Gerät
};
if (!nstate.conf) nstate.conf = { goals: { ...DEFAULT_GOALS }, foods: [], templates: DEFAULT_TEMPLATES.map(t => ({ ...t })) };
nstate.conf.goals = { ...DEFAULT_GOALS, ...nstate.conf.goals };

export function npersist(...keys) {
  const map = { entries: 'entries', days: 'days', conf: 'conf', pending: 'pending', apiKey: 'apikey' };
  for (const k of keys.length ? keys : Object.keys(map)) save(map[k], nstate[k]);
}

export const allFoods = () => [...nstate.conf.foods.map(f => ({ ...f, cat: f.cat || 'eigen', words: f.words || [] })), ...FOODS];
export const foodById = id => allFoods().find(f => f.id === id);

export const today = (d = new Date()) => {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const shiftDate = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return today(d); };

const mark = y => { if (!nstate.pending.years.includes(y)) nstate.pending.years.push(y); };

// Nährwerte eines Eintrags aus per100 und Gramm
export const KEYS = ['kcal', 'p', 'f', 'c', 'fib', 'salt', 'alc'];
export function valuesOf(e) {
  const o = {};
  for (const k of KEYS) o[k] = (e.per100?.[k] || 0) * (e.grams || 0) / 100;
  return o;
}
export function sum(list) {
  const o = Object.fromEntries(KEYS.map(k => [k, 0]));
  let vegFruit = 0;
  for (const e of list) {
    const v = valuesOf(e);
    for (const k of KEYS) o[k] += v[k];
    if (e.cat === 'gemuese' || e.cat === 'obst') vegFruit += e.grams || 0;
  }
  o.vegFruit = vegFruit;
  return o;
}

export function entriesOf(date) {
  return Object.values(nstate.entries).filter(e => !e.deleted && e.date === date)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
}

export function addEntry({ date, meal, name, food, grams, per100, cat, src }) {
  const d = new Date();
  const e = {
    id: 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    date, meal, time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
    name, food: food || null, grams: Math.round(grams), per100, cat: cat || 'sonstiges', src: src || 'liste', updatedAt: Date.now(),
  };
  nstate.entries[e.id] = e;
  mark(date.slice(0, 4));
  npersist('entries', 'pending');
  return e;
}

export function updateEntry(id, patch) {
  const e = nstate.entries[id];
  if (!e) return;
  Object.assign(e, patch, { updatedAt: Date.now() });
  mark(e.date.slice(0, 4));
  npersist('entries', 'pending');
}

export function deleteEntry(id) {
  const e = nstate.entries[id];
  if (!e) return;
  nstate.entries[id] = { id, date: e.date, deleted: true, updatedAt: Date.now() };
  mark(e.date.slice(0, 4));
  npersist('entries', 'pending');
}

export function dayInfo(date) { return nstate.days[date] || { type: 'normal' }; }
export function setDay(date, patch) {
  nstate.days[date] = { ...dayInfo(date), ...patch, updatedAt: Date.now() };
  mark(date.slice(0, 4));
  npersist('days', 'pending');
}

export function setConf(patch) {
  Object.assign(nstate.conf, patch);
  nstate.pending.conf = true;
  npersist('conf', 'pending');
}

export const nPendingCount = () => nstate.pending.years.length + (nstate.pending.conf ? 1 : 0);

// ---------- Abgleich mit GitHub ----------
function mergeRemote(data) {
  for (const re of data.entries || []) {
    const le = nstate.entries[re.id];
    if (!le || (re.updatedAt || 0) > (le.updatedAt || 0)) nstate.entries[re.id] = re;
  }
  for (const [d, rd] of Object.entries(data.days || {})) {
    const ld = nstate.days[d];
    if (!ld || (rd.updatedAt || 0) > (ld.updatedAt || 0)) nstate.days[d] = rd;
  }
}

function yearData(y) {
  const entries = Object.values(nstate.entries).filter(e => e.date.slice(0, 4) === y)
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const days = Object.fromEntries(Object.entries(nstate.days).filter(([d]) => d.slice(0, 4) === y).sort());
  return { year: +y, entries, days };
}

export async function syncNutrition(store) {
  try {
    const remote = await store.getJSON(CONF_PATH);
    if (nstate.pending.conf || !remote) {
      await store.putJSON(CONF_PATH, nstate.conf, remote?.sha, 'Ernährung: Ziele und Vorlagen aktualisiert');
      nstate.pending.conf = false;
    } else {
      nstate.conf = { ...nstate.conf, ...remote.data, goals: { ...DEFAULT_GOALS, ...remote.data.goals } };
    }

    const files = await store.listDir(DIR);
    const shas = {};
    for (const f of files) {
      const m = /^(\d{4})\.json$/.exec(f.name);
      if (!m) continue;
      const r = await store.getJSON(`${DIR}/${f.name}`);
      if (r) { shas[m[1]] = r.sha; mergeRemote(r.data); }
    }
    for (const y of [...nstate.pending.years]) {
      const path = `${DIR}/${y}.json`;
      try {
        await store.putJSON(path, yearData(y), shas[y], `Mahlzeiten ${y} aktualisiert`);
      } catch (e) {
        if (e.status !== 409 && e.status !== 422) throw e;
        const r = await store.getJSON(path);
        if (r) mergeRemote(r.data);
        await store.putJSON(path, yearData(y), r?.sha, `Mahlzeiten ${y} aktualisiert`);
      }
      nstate.pending.years = nstate.pending.years.filter(x => x !== y);
    }
  } finally {
    npersist('entries', 'days', 'conf', 'pending');
  }
}

// ---------- Ziele und Auswertung ----------
export function goalsFor(date) {
  const g = nstate.conf.goals;
  const type = dayInfo(date).type;
  const kcal = type === 'wander' ? g.kcalWander : type === 'training' ? g.kcalTraining : g.kcal;
  return { ...g, kcal, type };
}

const r0 = n => Math.round(n);
const fmt = n => r0(n).toLocaleString('de-DE');

// Eiweißreiche Ergänzungen ohne Pulver, passend zu Jans Gewohnheiten
const PROTEIN_IDEAS = [
  [15, '125 g Magerquark (+15 g Eiweiß, 85 kcal)'],
  [12, '100 g Hüttenkäse (+12 g Eiweiß, 100 kcal)'],
  [17, '150 g Skyr (+17 g Eiweiß, 95 kcal)'],
  [12, '2 Eier (+14 g Eiweiß, 160 kcal)'],
  [25, '1 Dose Thunfisch naturell (+32 g Eiweiß, 145 kcal)'],
  [17, '100 g Räuchertofu (+17 g Eiweiß, 160 kcal)'],
];

// Regelbasierte Hinweise; done = Tag ist vorbei oder es ist abends
export function evaluate(date, done) {
  const list = entriesOf(date);
  const g = goalsFor(date);
  const t = sum(list);
  const good = [], tips = [];
  if (!list.length) return { t, g, good, tips: ['Noch nichts eingetragen.'] };

  const kLow = g.kcal - g.kcalTol, kHigh = g.kcal + g.kcalTol;
  // Kalorien
  if (t.kcal > kHigh + 150) tips.push(`Kalorien: ${fmt(t.kcal)} kcal, ${fmt(t.kcal - g.kcal)} über dem Ziel. ${t.alc > 10 ? 'Das Bier macht davon gut ' + fmt(t.alc * 7) + ' kcal aus. ' : ''}Morgen beim Abendbrot eine Scheibe Brot weniger oder den Snack weglassen.`);
  else if (done && t.kcal < kLow - 200) tips.push(`Kalorien: nur ${fmt(t.kcal)} kcal. Zu wenig bremst den Muskelaufbau, gerade an Trainingstagen. Lieber eine Mahlzeit etwas größer machen.`);
  else if (t.kcal >= kLow && t.kcal <= kHigh + 150) good.push(`Kalorien im Ziel (${fmt(t.kcal)} von ${fmt(g.kcal)} kcal).`);
  else if (!done) good.push(`Noch ca. ${fmt(g.kcal - t.kcal)} kcal offen.`);

  // Eiweiß
  const pMiss = g.pMin - t.p;
  if (pMiss > 5) {
    const idea = PROTEIN_IDEAS.find(([n]) => n >= Math.min(pMiss, 17)) || PROTEIN_IDEAS[0];
    tips.push(done
      ? `Eiweiß: ${r0(t.p)} g, ${r0(pMiss)} g unter dem Ziel von ${g.pMin} g. Morgen z. B. ${idea[1]} einplanen.`
      : `Eiweiß: noch ${r0(pMiss)} g offen. Z. B. ${idea[1]}.`);
  } else good.push(`Eiweiß erreicht: ${r0(t.p)} g.`);

  // Eiweiß pro Hauptmahlzeit
  for (const m of MEALS.filter(m => m.main)) {
    const ml = list.filter(e => e.meal === m.id);
    if (!ml.length) continue;
    const p = sum(ml).p;
    if (p < g.pMeal - 5) tips.push(`${m.name}: nur ${r0(p)} g Eiweiß (Ziel ${g.pMeal}–40 g). ${m.id === 'frueh' ? 'Mehr Topping: z. B. 200 g Hüttenkäse statt 2 Eier, oder zusätzlich 1 EL Hefeflocken.' : m.id === 'abend' ? 'Zusätzlich 125 g Magerquark oder Hüttenkäse dazu.' : 'In der Kantine die Fleisch- oder Fischportion nehmen, dazu Quark als Nachtisch.'}`);
  }

  // Fett, Kohlenhydrate
  if (t.f > g.fMax + 15) tips.push(`Fett: ${r0(t.f)} g (Ziel ${g.fMin}–${g.fMax} g). Meist steckt es in Käse, Wurst, Nüssen, Chips oder Soßen.`);
  if (done && t.c > g.cMax + 40) tips.push(`Kohlenhydrate: ${r0(t.c)} g (Ziel ${g.cMin}–${g.cMax} g). An Bürotagen etwas weniger Brot und Beilage.`);

  // Ballaststoffe, Gemüse/Obst
  if (done && t.fib < g.fib - 3) tips.push(`Ballaststoffe: ${r0(t.fib)} g (Ziel ${g.fib} g). Mehr Gemüse, Hülsenfrüchte, Vollkorn und Leinsamen.`);
  else if (t.fib >= g.fib) good.push(`Ballaststoffe gut: ${r0(t.fib)} g.`);
  if (done && t.vegFruit < g.vegFruit) tips.push(`Gemüse & Obst: ca. ${fmt(t.vegFruit)} g (Ziel ${fmt(g.vegFruit)} g). Z. B. Rohkost zum Abendbrot (Gurke, Paprika, Tomate) und ein Stück Obst als Snack.`);
  else if (t.vegFruit >= g.vegFruit) good.push(`Gemüse & Obst: ${fmt(t.vegFruit)} g, super.`);

  // Salz
  if (t.salt > g.salt + 0.5) {
    const top = list.map(e => [e.name, valuesOf(e).salt]).sort((a, b) => b[1] - a[1]).slice(0, 2).filter(x => x[1] > 0.5).map(x => x[0]);
    tips.push(`Salz: ${t.salt.toFixed(1).replace('.', ',')} g (max. ${g.salt} g).${top.length ? ' Größte Quellen: ' + top.join(', ') + '.' : ''} Viel Wasser trinken, kaliumreich essen (Gemüse, Bohnen, Kartoffeln).`);
  }

  // Alkohol
  if (t.alc > 0) tips.push(`Alkohol: ca. ${r0(t.alc)} g (${fmt(t.alc * 7)} kcal). Alkohol bremst Regeneration und Fettabbau; nicht am Abend vor dem Training. Dazu Wasser trinken und eiweißreich essen.`);

  return { t, g, good, tips };
}

// Einfache Kurzübersicht der letzten Tage (für die Wochenleiste)
export function lastDays(date, n = 7) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = shiftDate(date, -i);
    const list = entriesOf(d);
    out.push({ date: d, n: list.length, ...sum(list), goal: goalsFor(d).kcal });
  }
  return out;
}

export function exportNutrition() {
  return { conf: nstate.conf, entries: Object.values(nstate.entries).filter(e => !e.deleted), days: nstate.days };
}
