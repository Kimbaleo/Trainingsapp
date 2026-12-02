// Lokaler Zustand (localStorage) und Abgleich mit dem GitHub-Daten-Repo.
import { GitHubStore } from './github.js';
import { syncNutrition, nPendingCount } from './nutrition.js';

const KEY = 'trainingsapp.v1';
const PLANS_PATH = 'data/plans.json';
const WORKOUT_DIR = 'data/workouts';

const load = (k, fallback) => {
  try { const v = localStorage.getItem(KEY + '.' + k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
};
const save = (k, v) => {
  try { localStorage.setItem(KEY + '.' + k, JSON.stringify(v)); } catch (e) { console.warn('Speichern fehlgeschlagen', e); }
};

export const state = {
  settings: load('settings', { owner: '', repo: '', branch: 'main', token: '' }),
  plans: load('plans', null),            // { plans: [...] }
  workouts: load('workouts', {}),        // id -> workout
  pending: load('pending', { plans: false, years: [] }),
  active: load('active', null),          // laufendes Training
  meta: load('meta', { lastSync: null, lastError: null }),
};

export function persist(...keys) {
  for (const k of keys.length ? keys : Object.keys(state)) save(k, state[k]);
}

export const gh = () => new GitHubStore(state.settings);
export const yearOf = w => w.start.slice(0, 4);
export const now = () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

export function workoutList() {
  return Object.values(state.workouts).filter(w => !w.deleted).sort((a, b) => b.start.localeCompare(a.start));
}

function markYear(y) {
  if (!state.pending.years.includes(y)) state.pending.years.push(y);
}

export function upsertWorkout(w) {
  w.updatedAt = Date.now();
  state.workouts[w.id] = w;
  markYear(yearOf(w));
  persist('workouts', 'pending');
}

export function deleteWorkout(id) {
  const w = state.workouts[id];
  if (!w) return;
  state.workouts[id] = { id, start: w.start, deleted: true, updatedAt: Date.now() };
  markYear(yearOf(w));
  persist('workouts', 'pending');
}

export function importWorkouts(list) {
  let added = 0;
  for (const w of list) {
    if (state.workouts[w.id]) continue;
    w.updatedAt = 1; // Importe verlieren immer gegen spätere Änderungen
    state.workouts[w.id] = w;
    markYear(yearOf(w));
    added++;
  }
  persist('workouts', 'pending');
  return added;
}

export function setPlans(plans) {
  state.plans = plans;
  state.pending.plans = true;
  persist('plans', 'pending');
}

export async function loadDefaultPlans() {
  if (state.plans) return;
  try {
    const r = await fetch('./data/plans.json', { cache: 'no-store' });
    if (r.ok) { state.plans = await r.json(); persist('plans'); }
  } catch {}
  if (!state.plans) state.plans = { plans: [] };
}

function mergeRemote(list) {
  for (const rw of list) {
    const lw = state.workouts[rw.id];
    if (!lw || (rw.updatedAt || 0) > (lw.updatedAt || 0)) state.workouts[rw.id] = rw;
  }
}

let syncing = null;
export function sync() {
  if (!syncing) syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}

async function doSync() {
  const store = gh();
  if (!store.configured) return { skipped: true };
  try {
    // Pläne
    const remotePlans = await store.getJSON(PLANS_PATH);
    if (state.pending.plans || !remotePlans) {
      if (state.plans) await store.putJSON(PLANS_PATH, state.plans, remotePlans?.sha, 'Pläne aktualisiert');
      state.pending.plans = false;
    } else {
      state.plans = remotePlans.data;
    }

    // Trainings, eine Datei pro Jahr
    const files = await store.listDir(WORKOUT_DIR);
    const remote = {};
    for (const f of files) {
      const m = /^(\d{4})\.json$/.exec(f.name);
      if (!m) continue;
      const r = await store.getJSON(`${WORKOUT_DIR}/${f.name}`);
      if (r) { remote[m[1]] = r.sha; mergeRemote(r.data.workouts || []); }
    }
    for (const y of [...state.pending.years]) {
      const list = Object.values(state.workouts).filter(w => yearOf(w) === y).sort((a, b) => a.start.localeCompare(b.start));
      const path = `${WORKOUT_DIR}/${y}.json`;
      try {
        await store.putJSON(path, { year: +y, workouts: list }, remote[y], `Trainings ${y} aktualisiert`);
      } catch (e) {
        if (e.status !== 409 && e.status !== 422) throw e;
        // Jemand anderes hat zwischendurch geschrieben: neu holen, mischen, nochmal.
        const r = await store.getJSON(path);
        if (r) mergeRemote(r.data.workouts || []);
        const merged = Object.values(state.workouts).filter(w => yearOf(w) === y).sort((a, b) => a.start.localeCompare(b.start));
        await store.putJSON(path, { year: +y, workouts: merged }, r?.sha, `Trainings ${y} aktualisiert`);
      }
      state.pending.years = state.pending.years.filter(x => x !== y);
    }
    // Ernährung (Ziele, Vorlagen, Mahlzeiten)
    await syncNutrition(store);
    state.meta = { lastSync: Date.now(), lastError: null };
    return { ok: true };
  } catch (e) {
    state.meta.lastError = e.message;
    throw e;
  } finally {
    persist('plans', 'workouts', 'pending', 'meta');
  }
}

export const pendingCount = () => state.pending.years.length + (state.pending.plans ? 1 : 0) + nPendingCount();
