import {
  state, persist, sync, pendingCount, workoutList, upsertWorkout, deleteWorkout,
  importWorkouts, setPlans, loadDefaultPlans, now, gh,
} from './store.js';
import { strongToWorkouts } from './strong.js';
import { picto } from './pictos.js';
import { CATALOG, catalogEntry } from './catalog.js';
import {
  planWeek, cardioConfig, suggestMinutes, sessionById, cardioSummary, isCardio, parseDay, BERG, DEVICES, WEEKDAYS,
} from './cardio.js';

// ---------- Helfer ----------
const toTop = () => document.getElementById('main')?.scrollTo(0, 0);
// Nur den Inhaltsbereich scrollen. scrollIntoView verschiebt auf dem iPhone auch die ganze Seite,
// dann rutscht die untere Leiste hoch und darunter bleibt ein leerer Streifen.
const scrollToEl = (el, block = 'start') => {
  const m = document.getElementById('main');
  if (!el || !m) return;
  const top = el.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop;
  m.scrollTo({ top: block === 'center' ? top - (m.clientHeight - el.offsetHeight) / 2 : top - 8, behavior: 'smooth' });
};
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kg = n => (n == null || n === '' || isNaN(n)) ? '' : (+n).toLocaleString('de-DE', { maximumFractionDigits: 2 });
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmtDate = s => new Date(s).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' });
const fmtShort = s => new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
const fmtRest = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const range = (a, b) => a === b ? `${a}` : `${a}–${b}`;
const e1rm = (w, r) => r > 0 ? w * (1 + r / 30) : 0;
const working = sets => sets.filter(s => !s.type || s.type === 'F');
const clone = o => JSON.parse(JSON.stringify(o));

const ui = { tab: 'train', planEdit: null, detail: null, histMode: 'sessions', exercise: null, rest: null, toast: null };

function toast(msg, ms = 2500) {
  ui.toast = msg; renderToast();
  clearTimeout(toast.t); toast.t = setTimeout(() => { ui.toast = null; renderToast(); }, ms);
}
function renderToast() {
  const el = $('#toast');
  el.textContent = ui.toast || '';
  el.classList.toggle('show', !!ui.toast);
}

// ---------- Verlauf und Vorschläge ----------
function lastPerformance(name, excludeId) {
  for (const w of workoutList()) {
    if (w.id === excludeId) continue;
    const ex = w.exercises.find(e => e.name === name && working(e.sets).length);
    if (ex) return { date: w.start, source: w.source, sets: working(ex.sets) };
  }
  return null;
}

// Arbeitsgewicht des letzten Trainings: das am häufigsten genutzte Gewicht, bei Gleichstand das zuletzt genutzte.
function workWeight(sets) {
  const count = new Map();
  for (const s of sets) count.set(s.w, (count.get(s.w) || 0) + 1);
  const max = Math.max(...count.values());
  return [...sets].reverse().find(s => count.get(s.w) === max).w;
}

function suggest(pe) {
  const last = lastPerformance(pe.name);
  const assisted = /assist/i.test(pe.name); // Gewicht = Unterstützung: weniger ist schwerer
  // Startgewicht aus dem Plan gilt, solange es keine App-Einträge seit dem Festlegen gibt.
  const useStart = pe.start != null && (!last || last.source === 'strong' || (pe.startFrom && last.date < pe.startFrom));
  if (useStart) return { w: pe.start, hint: 'Startgewicht aus dem Plan', last, up: false };
  if (!last) return { w: '', hint: 'Noch keine Daten', last: null, up: false };
  const base = workWeight(last.sets);
  const atBase = last.sets.filter(s => s.w === base);
  const allHit = atBase.length >= pe.sets && atBase.every(s => s.r >= pe.repsMax);
  if (allHit && pe.inc) {
    const w = +(assisted ? Math.max(0, base - pe.inc) : base + pe.inc).toFixed(2);
    return { w, hint: assisted ? `Alle Sätze geschafft: ${kg(pe.inc)} kg weniger Unterstützung` : `Alle Sätze geschafft: +${kg(pe.inc)} kg`, last, up: true };
  }
  return { w: base, hint: allHit ? 'Ziel erreicht' : `Gewicht halten, Ziel ${pe.repsMax} Wdh. in allen Sätzen`, last, up: false };
}

function exerciseNames() {
  const names = new Set();
  for (const p of state.plans?.plans || []) for (const e of p.exercises) names.add(e.name);
  for (const w of workoutList()) for (const e of w.exercises) names.add(e.name);
  return [...names].sort((a, b) => a.localeCompare(b));
}

// ---------- Training ----------
function makeActiveExercise(pe) {
  const s = suggest(pe);
  return {
    name: pe.name,
    target: { sets: pe.sets, repsMin: pe.repsMin, repsMax: pe.repsMax, rest: pe.rest, note: pe.note || '', inc: pe.inc },
    hint: s.hint, up: s.up,
    lastText: s.last ? `${fmtShort(s.last.date)}: ${s.last.sets.map(x => `${kg(x.w)}×${x.r}`).join(', ')}` : '',
    lastReps: s.last ? s.last.sets.map(x => x.r) : [],
    notes: '',
    sets: Array.from({ length: pe.sets }, () => ({ w: s.w === '' ? '' : s.w, r: '', done: false })),
  };
}

function startWorkout(planId) {
  const plan = state.plans.plans.find(p => p.id === planId);
  state.active = {
    id: 'app-' + Date.now(),
    start: now(), startedMs: Date.now(),
    plan: plan ? plan.id : null,
    name: plan ? plan.name : 'Freies Training',
    notes: '',
    exercises: plan ? plan.exercises.map(makeActiveExercise) : [],
  };
  persist('active');
  wakeLock(true);
  render();
  toTop();
}

async function finishWorkout() {
  const a = state.active;
  const exercises = a.exercises.map(e => ({
    name: e.name, notes: e.notes, ...(e.replaces ? { replaces: e.replaces } : {}),
    sets: e.sets.filter(s => s.done && num(s.r) != null).map(s => ({ w: num(s.w) ?? 0, r: num(s.r) })),
  })).filter(e => e.sets.length);
  if (!exercises.length) {
    if (!confirm('Kein Satz abgehakt. Training verwerfen?')) return;
    state.active = null; persist('active'); wakeLock(false); stopRest(); render(); return;
  }
  const done = exercises.reduce((n, e) => n + e.sets.length, 0);
  if (!confirm(`Training beenden und ${done} Sätze speichern?`)) return;
  const w = {
    id: a.id, start: a.start, name: a.name, plan: a.plan,
    durationMin: Math.max(1, Math.round((Date.now() - a.startedMs) / 60000)),
    notes: a.notes, source: 'app', exercises,
  };
  upsertWorkout(w);
  state.active = null; persist('active');
  wakeLock(false); stopRest();
  ui.tab = 'history'; ui.detail = w.id;
  render();
  toast('Training gespeichert');
  trySync();
}

function cancelWorkout() {
  if (!confirm('Training abbrechen? Eingetragene Sätze gehen verloren.')) return;
  state.active = null; persist('active'); wakeLock(false); stopRest(); render();
}

// Pausentimer
let restTimer = null, audioCtx = null;
function saveRest() { if (state.active) { state.active.rest = ui.rest; persist('active'); } }
function startRest(sec) {
  if (!sec) return;
  ui.restDone = null;
  ui.rest = { endAt: Date.now() + sec * 1000, total: sec };
  saveRest();
  initAudio();
  clearInterval(restTimer);
  restTimer = setInterval(tickRest, 250);
  tickRest();
}
function initAudio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch {} }
function stopRest() { clearInterval(restTimer); ui.rest = null; ui.restDone = null; saveRest(); renderRest(); }
function tickRest() {
  if (!ui.rest) return;
  const left = (ui.rest.endAt - Date.now()) / 1000;
  if (left <= 0) return restDone(-left);
  renderRest();
}
// Pause abgelaufen: Ton, Vibration und Hinweis, auch wenn die App erst später wieder geöffnet wird.
function restDone(lateSec = 0) {
  clearInterval(restTimer);
  ui.rest = null; saveRest();
  ui.restDone = { late: lateSec > 3 ? Math.round(lateSec) : 0 };
  try { audioCtx?.resume(); } catch {}
  beep(); navigator.vibrate?.([200, 100, 200, 100, 200]);
  renderRest();
  clearTimeout(restDone.t);
  restDone.t = setTimeout(() => { ui.restDone = null; renderRest(); }, 10000);
}
// Nach dem Zurückkehren in die App oder einem Neustart den gespeicherten Timer fortsetzen.
function resumeRest() {
  const r = state.active?.rest;
  if (!r) return;
  const left = (r.endAt - Date.now()) / 1000;
  if (left > 0) {
    ui.rest = r; clearInterval(restTimer); restTimer = setInterval(tickRest, 250); tickRest();
  } else if (-left < 15 * 60) restDone(-left);
  else { ui.rest = null; saveRest(); }
}
function beep() {
  if (!audioCtx) return;
  try {
    for (const t of [0, 0.3, 0.6]) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.4, audioCtx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t + 0.25);
      o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.25);
    }
  } catch {}
}
function renderRest() {
  const el = $('#rest');
  el.classList.toggle('over', !!ui.restDone);
  if (ui.restDone) {
    el.hidden = false;
    el.querySelector('.rest-label').textContent = 'Pause';
    el.querySelector('.rest-time').textContent = ui.restDone.late ? `vorbei (seit ${fmtRest(ui.restDone.late)})` : 'vorbei';
    el.querySelector('.rest-bar').style.width = '0%';
    return;
  }
  if (!ui.rest) { el.hidden = true; return; }
  const left = Math.max(0, (ui.rest.endAt - Date.now()) / 1000);
  el.hidden = false;
  el.querySelector('.rest-label').textContent = 'Pause';
  el.querySelector('.rest-time').textContent = fmtRest(Math.ceil(left));
  el.querySelector('.rest-bar').style.width = `${(left / ui.rest.total) * 100}%`;
}

let lock = null;
async function wakeLock(on) {
  try {
    if (on && 'wakeLock' in navigator && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch {}
}


// ---------- Übungsauswahl (Liste nach Muskelgruppen) und Abfragen ----------
const DEFAULT_EX = { sets: 3, repsMin: 8, repsMax: 12, rest: 90, inc: 2.5 };
function planExerciseFor(name) {
  const known = (state.plans?.plans || []).flatMap(p => p.exercises).find(e => e.name === name);
  if (known) return clone(known);
  const c = catalogEntry(name) || DEFAULT_EX;
  return { name, sets: c.sets, repsMin: c.repsMin, repsMax: c.repsMax, rest: c.rest, inc: c.inc, start: null, note: '' };
}

function swapExercise(i, name, permanent) {
  const old = state.active.exercises[i];
  const orig = old.replaces || old.name;
  const c = catalogEntry(name);
  const t = old.target || planExerciseFor(name);
  const pe = { name, sets: t.sets, repsMin: t.repsMin, repsMax: t.repsMax, rest: t.rest, inc: c ? c.inc : (t.inc ?? 2.5), start: null, note: '' };
  const ne = makeActiveExercise(pe);
  ne.replaces = orig; ne.swapPermanent = permanent; ne.notes = old.notes;
  state.active.exercises[i] = ne;
  persist('active');
  if (permanent) {
    const plans = clone(state.plans);
    const p = plans.plans.find(x => x.id === state.active.plan);
    const k = p.exercises.findIndex(x => x.name === orig);
    if (k >= 0) p.exercises[k] = { ...p.exercises[k], name, start: null, inc: pe.inc, note: '' };
    setPlans(plans);
    toast(`${name} steht jetzt fest im Plan`);
    trySync();
  } else toast(`${name} nur für heute`);
  render();
}

function openPicker(title, onPick) {
  ui.sheet = { mode: 'picker', title, onPick };
  renderSheet();
}
function openChoice(title, text, options) {
  ui.sheet = { mode: 'choice', title, text, options };
  renderSheet();
}
function closeSheet() { ui.sheet = null; renderSheet(); }

function pickGroups(q) {
  const norm = x => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const words = norm(q).split(/\s+/).filter(Boolean);
  const hit = (e, g) => words.every(w => norm(`${e.name} ${e.de || ''} ${g}`).includes(w));
  const known = new Set(CATALOG.flatMap(g => g.items.map(e => e.name)));
  const own = exerciseNames().filter(n => !known.has(n)).map(name => ({ name, de: '' }));
  const groups = [...CATALOG, { group: 'Weitere aus deinem Verlauf', items: own }];
  return groups.map(g => ({ group: g.group, items: g.items.filter(e => hit(e, g.group)) })).filter(g => g.items.length);
}

function renderPickList() {
  const q = $('#pick-q')?.value.trim() || '';
  const groups = pickGroups(q);
  const exact = groups.some(g => g.items.some(e => e.name.toLowerCase() === q.toLowerCase()));
  $('#pick-list').innerHTML =
    (q && !exact ? `<button class="pick-item custom" data-action="pick-custom"><span class="plus">+</span><span><strong>„${esc(q)}“</strong><br><span>als eigene Übung verwenden</span></span></button>` : '') +
    groups.map((g, k) => `<div class="pg-anchor" id="pg-${k}"></div><h3 class="pick-group">${esc(g.group)}</h3>` + g.items.map(e => `
      <button class="pick-item" data-action="pick" data-name="${esc(e.name)}">
        ${picto(e.name, 'picto sm')}<span><strong>${esc(e.name)}</strong>${e.de ? `<br><span>${esc(e.de)}</span>` : ''}</span>
      </button>`).join('')).join('') +
    (!groups.length && !q ? '<p class="empty">Keine Übungen gefunden.</p>' : '');
}

function renderSheet() {
  const el = $('#sheet');
  document.body.classList.toggle('sheet-open', !!ui.sheet);
  if (!ui.sheet) { el.innerHTML = ''; return; }
  const s = ui.sheet;
  if (s.mode === 'picker') {
    el.innerHTML = `<div class="backdrop" data-action="sheet-close"></div>
      <div class="sheet" role="dialog" aria-label="${esc(s.title)}">
        <div class="sheet-head"><strong>${esc(s.title)}</strong><button class="back" data-action="sheet-close">Schließen</button></div>
        <input id="pick-q" type="search" placeholder="Suchen, z. B. Brust, Latzug, Curl" autocomplete="off" autocorrect="off">
        <div class="chips">${CATALOG.map((g, k) => `<button data-action="pick-jump" data-k="${k}">${esc(g.group.replace('Beine: Oberschenkel', 'Beine'))}</button>`).join('')}</div>
        <div class="pick-list" id="pick-list"></div>
      </div>`;
    renderPickList();
  } else {
    el.innerHTML = `<div class="backdrop" data-action="sheet-close"></div>
      <div class="sheet choice" role="dialog" aria-label="${esc(s.title)}">
        <strong class="choice-title">${esc(s.title)}</strong>
        <p class="sub">${esc(s.text)}</p>
        ${s.options.map((o, k) => `<button class="btn wide ${o.primary ? 'primary' : ''}" data-action="choice" data-k="${k}">${esc(o.label)}</button>`).join('')}
        <button class="btn wide ghost" data-action="sheet-close">Abbrechen</button>
      </div>`;
  }
}


// ---------- Supersätze: Übung mit Pause 0 bildet mit der nächsten ein Paar ----------
function supersets(list, restOf) {
  const out = []; let n = 0;
  for (let i = 0; i < list.length; i++) {
    if (out[i]) continue;
    if (restOf(list[i]) === 0 && i + 1 < list.length) {
      n++; out[i] = { n, pos: 1 }; out[i + 1] = { n, pos: 2 };
    }
  }
  return out;
}
const ssClass = s => s ? `ss ss-${s.pos}` : '';
const ssHead = s => s?.pos === 1 ? `<div class="ss-label"><span>Supersatz ${s.n}</span> im Wechsel: je 1 Satz, dann Pause</div>` : '';
const shortName = n => n.replace(/\s*\(.*\)$/, '');

// ---------- Sync ----------
async function trySync(manual = false) {
  if (!gh().configured) { if (manual) toast('Erst GitHub in den Einstellungen verbinden'); renderHeader(); return; }
  if (!navigator.onLine) { if (manual) toast('Offline, wird später übertragen'); renderHeader(); return; }
  renderHeader(true);
  try {
    await sync();
    if (manual) toast('Mit GitHub abgeglichen');
  } catch (e) {
    toast('Sync fehlgeschlagen: ' + e.message, 5000);
  }
  render();
}

// ---------- Rendering ----------
function renderHeader(busy = false) {
  const n = pendingCount();
  let label, cls;
  if (!gh().configured) { label = 'lokal'; cls = 'muted'; }
  else if (busy) { label = 'synchronisiere …'; cls = 'muted'; }
  else if (state.meta.lastError) { label = 'Sync-Fehler'; cls = 'warn'; }
  else if (n) { label = `${n} ausstehend`; cls = 'warn'; }
  else { label = 'synchronisiert'; cls = 'ok'; }
  $('#sync').className = 'sync ' + cls;
  $('#sync').textContent = label;
}

function render() {
  renderHeader();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  const main = $('#main');
  const views = { train: viewTrain, cardio: viewCardio, plans: viewPlans, history: viewHistory, settings: viewSettings };
  main.innerHTML = views[ui.tab]();
  renderRest();
  if (ui.tab === 'train' && state.active) startClock();
  if (ui.tab === 'cardio' && state.cardioRun && !ui.cardioLog) startRunClock(); else clearInterval(runTimer);
}

let clock = null;
function startClock() {
  clearInterval(clock);
  const tick = () => {
    const el = $('#clock');
    if (!el || !state.active) return clearInterval(clock);
    const s = Math.floor((Date.now() - state.active.startedMs) / 1000);
    el.textContent = `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  tick(); clock = setInterval(tick, 1000);
}

function viewTrain() {
  if (state.active) return viewActive();
  const plans = state.plans?.plans || [];
  const last = workoutList().find(w => !isCardio(w));
  const lastByPlan = id => workoutList().find(w => w.plan === id);
  return `
    <h1>Training</h1>
    ${last ? `<p class="sub">Zuletzt: ${esc(last.name)}, ${fmtDate(last.start)}</p>` : ''}
    ${cardioHint()}
    <div class="cards">
      ${plans.map(p => {
        const lp = lastByPlan(p.id);
        return `<button class="card plan" data-action="start" data-id="${esc(p.id)}">
          <span class="card-title">${esc(p.name)}</span>
          <span class="card-sub">${p.exercises.length} Übungen${p.note ? ' · ' + esc(p.note) : ''}</span>
          <span class="card-sub">${lp ? 'Zuletzt ' + fmtShort(lp.start) : 'Noch nicht gemacht'}</span>
          <span class="card-go">Starten</span>
        </button>`;
      }).join('')}
      <button class="card ghost" data-action="start" data-id="">
        <span class="card-title">Freies Training</span>
        <span class="card-sub">Ohne Plan, Übungen selbst hinzufügen</span>
      </button>
    </div>`;
}

// Hinweis auf dem Training-Reiter, was heute laut Wochenplan dran ist.
function cardioHint() {
  if (state.cardioRun) return `<button class="cardio-hint" data-action="go-cardio">♥ Ausdauer läuft gerade <span>›</span></button>`;
  const d = planWeek(workoutList(), state.plans).days[0];
  if (d.type === 'cardio') return `<button class="cardio-hint" data-action="go-cardio">♥ Heute Ausdauer: ${esc(d.session?.name || '')} (${d.intensity}) <span>›</span></button>`;
  if (d.type === 'kraft') return `<p class="cardio-hint plain">Heute laut Wochenplan: <strong>${esc(d.plan?.name || 'Krafttraining')}</strong></p>`;
  return '';
}

// Tipps fürs nächste Training: Stichpunkte pro Plan (plans.json: tips, tipsDate).
function tipsBox(plan, open = true) {
  if (!plan?.tips?.length) return '';
  return `<details class="tips"${open ? ' open' : ''}>
    <summary>💡 Tipps fürs nächste Training${plan.tipsDate ? `<span class="tips-date">${fmtShort(plan.tipsDate)}</span>` : ''}</summary>
    <ul>${plan.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
  </details>`;
}

function viewActive() {
  const a = state.active;
  return `
    <div class="active-head">
      <div><h1>${esc(a.name)}</h1><span class="sub" id="clock"></span></div>
      <button class="btn primary" data-action="finish">Fertig</button>
    </div>
    ${tipsBox(state.plans?.plans?.find(p => p.id === a.plan))}
    ${(ss => a.exercises.map((e, i) => `
      ${ssHead(ss[i])}<section class="ex ${ssClass(ss[i])}">
        <div class="ex-head">
          <div class="ex-title">${picto(e.name)}<h2>${esc(e.name)}</h2></div>
          <div class="ex-tools">
            <button class="icon" data-action="ex-swap" data-i="${i}" aria-label="Übung ersetzen">⇄</button>
            <button class="icon" data-action="ex-up" data-i="${i}" aria-label="Nach oben">↑</button>
            <button class="icon" data-action="ex-del" data-i="${i}" aria-label="Entfernen">✕</button>
          </div>
        </div>
        ${e.replaces ? `<p class="swapped">Ersetzt ${esc(e.replaces)}${e.swapPermanent ? ', dauerhaft im Plan' : ', nur heute'}</p>` : ''}
        ${e.target ? `<p class="target">${e.target.sets} × ${range(e.target.repsMin, e.target.repsMax)} · ${ss[i]?.pos === 1 ? `keine Pause, direkt weiter zu ${esc(shortName(a.exercises[i + 1].name))}` : `Pause ${fmtRest(e.target.rest)}${ss[i] ? ' nach dem Paar' : ''}`}${e.target.note && !/^Supersatz/.test(e.target.note) ? ' · ' + esc(e.target.note) : ''}</p>` : ''}
        ${e.lastText ? `<p class="last">Letztes Mal ${esc(e.lastText)}</p>` : ''}
        ${e.hint ? `<p class="hint ${e.up ? 'up' : ''}">${esc(e.hint)}</p>` : ''}
        <div class="sets">
          <div class="set-row head"><span>Satz</span><span>kg</span><span>Wdh.</span><span></span></div>
          ${e.sets.map((s, j) => `
            <div class="set-row ${s.done ? 'done' : ''}">
              <span class="set-no">${j + 1}</span>
              <input inputmode="decimal" data-i="${i}" data-j="${j}" data-f="w" value="${esc(s.w === '' ? '' : kg(s.w))}" placeholder="kg" aria-label="Gewicht Satz ${j + 1}">
              <input inputmode="numeric" data-i="${i}" data-j="${j}" data-f="r" value="${esc(s.r)}" placeholder="${esc(e.lastReps[j] ?? e.target?.repsMax ?? '')}" aria-label="Wiederholungen Satz ${j + 1}">
              <button class="check" data-action="set-done" data-i="${i}" data-j="${j}" aria-label="Satz abhaken">✓</button>
            </div>`).join('')}
        </div>
        <div class="row">
          <button class="btn small" data-action="set-add" data-i="${i}">+ Satz</button>
          ${e.sets.length > 1 ? `<button class="btn small ghost" data-action="set-del" data-i="${i}">− Satz</button>` : ''}
          <input class="note" data-i="${i}" data-f="notes" value="${esc(e.notes)}" placeholder="Notiz">
        </div>
      </section>`).join(''))(supersets(a.exercises, x => x.target?.rest))}
    <button class="btn wide" data-action="ex-add">+ Übung hinzufügen</button>
    <label class="block">Notiz zum Training
      <textarea data-f="wnotes" rows="2">${esc(a.notes)}</textarea>
    </label>
    <button class="btn danger wide" data-action="cancel">Training abbrechen</button>`;
}

function viewPlans() {
  const plans = state.plans?.plans || [];
  if (ui.planEdit) return viewPlanEdit();
  return `
    <h1>Pläne</h1>
    <p class="sub">Tippe auf einen Plan, um Übungen, Sätze, Wiederholungen und Pausen zu ändern.</p>
    <div class="list">
      ${plans.map(p => `
        <button class="list-item" data-action="plan-edit" data-id="${esc(p.id)}">
          <strong>${esc(p.name)}</strong>
          <span>${p.exercises.map(e => esc(e.name)).join(', ')}</span>
        </button>${tipsBox(p, false)}`).join('')}
    </div>
    <button class="btn wide" data-action="plan-new">+ Neuer Plan</button>`;
}

function viewPlanEdit() {
  const p = ui.planEdit;
  const field = (i, f, label, mode = 'numeric') =>
    `<label>${label}<input inputmode="${mode}" data-pe="${i}" data-f="${f}" value="${esc(p.exercises[i][f] ?? '')}"></label>`;
  return `
    <div class="active-head">
      <h1>${p.isNew ? 'Neuer Plan' : 'Plan bearbeiten'}</h1>
      <button class="btn primary" data-action="plan-save">Speichern</button>
    </div>
    <label class="block">Name<input data-pp="name" value="${esc(p.name)}"></label>
    <label class="block">Beschreibung<input data-pp="note" value="${esc(p.note)}"></label>
    <label class="block">Tipps fürs nächste Training <span class="sub">(ein Tipp pro Zeile)</span>
      <textarea data-pp="tipsText" rows="5" placeholder="z. B. Bankdrücken +2,5 kg">${esc(p.tipsText ?? '')}</textarea>
    </label>
    <datalist id="ex-names">${exerciseNames().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    ${(ss => p.exercises.map((e, i) => `
      ${ssHead(ss[i])}<section class="ex edit ${ssClass(ss[i])}">
        <div class="ex-head">
          <button class="picto-btn" data-action="pe-pick" data-i="${i}" aria-label="Übung aus Liste wählen">${picto(e.name, 'picto sm')}</button>
          <input class="ex-name" list="ex-names" data-pe="${i}" data-f="name" value="${esc(e.name)}" placeholder="Übung" aria-label="Übungsname">
          <div class="ex-tools">
            <button class="icon" data-action="pe-up" data-i="${i}" aria-label="Nach oben">↑</button>
            <button class="icon" data-action="pe-down" data-i="${i}" aria-label="Nach unten">↓</button>
            <button class="icon" data-action="pe-del" data-i="${i}" aria-label="Entfernen">✕</button>
          </div>
        </div>
        <div class="grid">
          ${field(i, 'sets', 'Sätze')}
          ${field(i, 'repsMin', 'Wdh. min')}
          ${field(i, 'repsMax', 'Wdh. max')}
          ${field(i, 'rest', 'Pause (s)')}
          ${field(i, 'inc', 'Steigerung kg', 'decimal')}
          ${field(i, 'start', 'Startgewicht', 'decimal')}
        </div>
        <input class="note" data-pe="${i}" data-f="note" value="${esc(e.note)}" placeholder="Hinweis (optional)">
      </section>`).join(''))(supersets(p.exercises, x => num(x.rest)))}
    <button class="btn wide" data-action="pe-add">+ Übung</button>
    <div class="row spread">
      <button class="btn ghost" data-action="plan-cancel">Abbrechen</button>
      ${p.isNew ? '' : '<button class="btn danger" data-action="plan-del">Plan löschen</button>'}
    </div>`;
}

function viewHistory() {
  if (ui.detail) return viewWorkout(state.workouts[ui.detail]);
  if (ui.exercise) return viewExercise(ui.exercise);
  const list = workoutList();
  const tabs = `<div class="seg">
    <button class="${ui.histMode === 'sessions' ? 'on' : ''}" data-action="hist-mode" data-m="sessions">Einheiten</button>
    <button class="${ui.histMode === 'exercises' ? 'on' : ''}" data-action="hist-mode" data-m="exercises">Übungen</button>
  </div>`;
  if (!list.length) return `<h1>Verlauf</h1>${tabs}<p class="empty">Noch keine Trainings. Starte eins oder importiere deinen Strong-Export in den Einstellungen.</p>`;
  if (ui.histMode === 'exercises') {
    const stats = new Map();
    for (const w of list) for (const e of w.exercises) {
      const s = stats.get(e.name) || { n: 0, last: w.start };
      s.n++; stats.set(e.name, s);
    }
    return `<h1>Verlauf</h1>${tabs}<div class="list">
      ${[...stats].sort((a, b) => b[1].last.localeCompare(a[1].last)).map(([name, s]) => `
        <button class="list-item" data-action="exercise" data-name="${esc(name)}">
          <span class="li-row">${picto(name, 'picto sm')}<span><strong>${esc(name)}</strong><br><span>${s.n}× · zuletzt ${fmtShort(s.last)}</span></span></span>
        </button>`).join('')}</div>`;
  }
  // Wochen-Zähler der letzten 8 Wochen
  const weeks = weekCounts(list, 8);
  return `<h1>Verlauf</h1>${tabs}
    <div class="weeks" aria-label="Einheiten pro Woche, letzte 8 Wochen">
      ${weeks.map(w => `<div class="wk"><div class="wk-bar cardio" style="height:${w.c * 12}px"></div><div class="wk-bar" style="height:${w.n * 18 + 3}px"></div><span>${w.n}${w.c ? `<em>+${w.c}</em>` : ''}</span></div>`).join('')}
    </div>
    <p class="sub center">Pro Woche (letzte 8): <span class="k-kraft"></span> Kraft, Ziel 2 <span class="k-cardio"></span> Ausdauer</p>
    <div class="list">
      ${list.slice(0, 200).map(w => {
        if (isCardio(w)) return `<button class="list-item cardio" data-action="workout" data-id="${esc(w.id)}">
          <strong>♥ ${esc(w.name)}</strong>
          <span>${fmtDate(w.start)} · ${esc(cardioSummary(w.cardio))}</span>
        </button>`;
        const sets = w.exercises.reduce((n, e) => n + working(e.sets).length, 0);
        return `<button class="list-item" data-action="workout" data-id="${esc(w.id)}">
          <strong>${esc(w.name)}</strong>
          <span>${fmtDate(w.start)} · ${w.durationMin ? w.durationMin + ' Min. · ' : ''}${sets} Sätze</span>
        </button>`;
      }).join('')}
    </div>`;
}

function weekCounts(list, n) {
  const monday = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };
  const thisWeek = monday(new Date());
  const out = Array.from({ length: n }, (_, i) => ({ start: thisWeek - (n - 1 - i) * 7 * 864e5, n: 0, c: 0 }));
  for (const w of list) {
    const m = monday(w.start);
    const slot = out.find(o => Math.abs(o.start - m) < 864e5 * 0.5);
    if (slot) isCardio(w) ? slot.c++ : slot.n++;
  }
  return out;
}

function viewWorkout(w) {
  if (!w || w.deleted) { ui.detail = null; return viewHistory(); }
  if (isCardio(w)) {
    const c = w.cardio || {};
    return `
    <button class="back" data-action="back">‹ Verlauf</button>
    <h1>♥ ${esc(w.name)}</h1>
    <p class="sub">${fmtDate(w.start)}${c.device && c.device !== w.name ? ' · ' + esc(c.device) : ''}${c.intensity ? ' · ' + esc(c.intensity) : ''}</p>
    <section class="ex"><p class="target">${esc(cardioSummary(c))}</p>${c.feel ? `<p class="sub">Gefühl: ${esc(c.feel)}</p>` : ''}</section>
    ${w.notes ? `<p class="note-text">${esc(w.notes)}</p>` : ''}
    <button class="btn danger wide" data-action="workout-del" data-id="${esc(w.id)}">Einheit löschen</button>`;
  }
  const vol = w.exercises.reduce((v, e) => v + working(e.sets).reduce((a, s) => a + s.w * s.r, 0), 0);
  return `
    <button class="back" data-action="back">‹ Verlauf</button>
    <h1>${esc(w.name)}</h1>
    <p class="sub">${fmtDate(w.start)}${w.durationMin ? ' · ' + w.durationMin + ' Min.' : ''} · ${kg(Math.round(vol))} kg bewegt</p>
    ${w.notes ? `<p class="note-text">${esc(w.notes)}</p>` : ''}
    ${w.exercises.map(e => `
      <section class="ex">
        <h2 class="ex-title">${picto(e.name, 'picto sm')}<button class="link" data-action="exercise" data-name="${esc(e.name)}">${esc(e.name)}</button></h2>
        ${e.replaces ? `<p class="swapped">statt ${esc(e.replaces)}</p>` : ''}
        <ol class="done-sets">${e.sets.map(s => `<li>${s.type ? `<em>${esc(s.type)}</em> ` : ''}${kg(s.w)} kg × ${kg(s.r)}${s.sec ? ` · ${s.sec}s` : ''}</li>`).join('')}</ol>
        ${e.notes ? `<p class="note-text">${esc(e.notes)}</p>` : ''}
      </section>`).join('')}
    <button class="btn danger wide" data-action="workout-del" data-id="${esc(w.id)}">Einheit löschen</button>`;
}

function viewExercise(name) {
  const points = [];
  for (const w of workoutList().slice().reverse()) {
    const ex = w.exercises.find(e => e.name === name);
    if (!ex) continue;
    const sets = working(ex.sets);
    if (!sets.length) continue;
    const top = Math.max(...sets.map(s => s.w));
    const best = Math.max(...sets.map(s => e1rm(s.w, s.r)));
    points.push({ date: w.start, top, best, sets });
  }
  const pr = points.reduce((m, p) => Math.max(m, p.top), 0);
  return `
    <button class="back" data-action="back">‹ Zurück</button>
    <div class="ex-title">${picto(name, 'picto lg')}<h1>${esc(name)}</h1></div>
    <p class="sub">${points.length} Einheiten · Bestes Gewicht ${kg(pr)} kg</p>
    ${chart(points)}
    <div class="list">
      ${points.slice().reverse().slice(0, 30).map(p => `
        <div class="list-item static"><strong>${fmtShort(p.date)}</strong><span>${p.sets.map(s => `${kg(s.w)}×${kg(s.r)}`).join(', ')}</span></div>`).join('')}
    </div>`;
}

function chart(points) {
  if (points.length < 2) return '';
  const W = 340, H = 160, P = 28;
  const vals = points.flatMap(p => [p.top, p.best]);
  const min = Math.min(...vals), max = Math.max(...vals);
  const t0 = new Date(points[0].date).getTime(), t1 = new Date(points.at(-1).date).getTime();
  const x = d => P + ((new Date(d).getTime() - t0) / Math.max(1, t1 - t0)) * (W - P - 8);
  const y = v => H - 18 - ((v - min) / Math.max(1, max - min)) * (H - 34);
  const line = k => points.map(p => `${x(p.date).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ');
  return `<figure class="chart">
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf Gewicht">
      <text x="2" y="${y(max) + 4}" class="axis">${kg(Math.round(max))}</text>
      <text x="2" y="${y(min) + 4}" class="axis">${kg(Math.round(min))}</text>
      <text x="${P}" y="${H - 2}" class="axis">${fmtShort(points[0].date)}</text>
      <text x="${W - 8}" y="${H - 2}" class="axis" text-anchor="end">${fmtShort(points.at(-1).date)}</text>
      <polyline points="${line('best')}" class="l2"/>
      <polyline points="${line('top')}" class="l1"/>
    </svg>
    <figcaption><span class="k1"></span> Höchstes Gewicht <span class="k2"></span> Geschätztes 1RM</figcaption>
  </figure>`;
}

function viewSettings() {
  const s = state.settings;
  const total = workoutList().length;
  return `
    <h1>Einstellungen</h1>
    <section class="ex">
      <h2>GitHub-Daten-Repo</h2>
      <p class="sub">Pläne und Trainings werden als JSON in diesem Repo gespeichert. Der Token bleibt nur auf diesem Gerät.</p>
      <label class="block">Besitzer<input id="s-owner" value="${esc(s.owner)}" autocapitalize="off" autocorrect="off" placeholder="Kimbaleo"></label>
      <label class="block">Repo<input id="s-repo" value="${esc(s.repo)}" autocapitalize="off" autocorrect="off" placeholder="Trainingsdaten"></label>
      <label class="block">Branch<input id="s-branch" value="${esc(s.branch)}" autocapitalize="off" autocorrect="off"></label>
      <label class="block">Token<input id="s-token" type="password" value="${esc(s.token)}" autocomplete="off" placeholder="github_pat_…"></label>
      <div class="row">
        <button class="btn primary" data-action="settings-save">Speichern und verbinden</button>
        <button class="btn ghost" data-action="sync">Jetzt abgleichen</button>
      </div>
      <p class="sub">${state.meta.lastSync ? 'Zuletzt abgeglichen: ' + new Date(state.meta.lastSync).toLocaleString('de-DE') : 'Noch nicht abgeglichen.'}
      ${state.meta.lastError ? `<br><span class="warn">Fehler: ${esc(state.meta.lastError)}</span>` : ''}</p>
    </section>
    <section class="ex">
      <h2>Strong-Import</h2>
      <p class="sub">In Strong: Einstellungen › Daten exportieren. Die CSV hier auswählen. Bereits importierte Einheiten werden übersprungen.</p>
      <input type="file" id="s-import" accept=".csv,text/csv,text/plain">
    </section>
    <section class="ex">
      <h2>Daten</h2>
      <p class="sub">${total} Einheiten gespeichert, ${(state.plans?.plans || []).length} Pläne.</p>
      <button class="btn ghost" data-action="export">Als JSON herunterladen</button>
    </section>
    <p class="sub diag">${esc(screenInfo())}</p>`;
}

// ---------- Ausdauer ----------
const fmtDay = k => parseDay(k).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
const FIELD = {
  speed: { label: 'Tempo km/h', mode: 'decimal' }, incline: { label: 'Steigung %', mode: 'decimal' },
  level: { label: 'Stufe', mode: 'decimal' }, hr: { label: 'Puls Ø', mode: 'numeric' },
  hm: { label: 'Höhenmeter', mode: 'numeric' }, km: { label: 'Strecke km', mode: 'decimal' },
};
const badge = d => d.intensity === 'intervall' ? '<span class="badge hard">Intervalle</span>' : '<span class="badge">locker</span>';

function dayLine(d) {
  const map = {
    kraft: () => `<strong>Kraft: ${esc(d.plan?.name || '')}</strong>${d.catchUp ? ' <span class="badge kraft">nachholen</span>' : ''}`,
    'kraft-done': () => `<strong>${esc(d.plan?.name || 'Krafttraining')}</strong> <span class="badge ok">erledigt</span>`,
    cardio: () => `<strong>${esc(d.session?.name || 'Ausdauer')}</strong> ${badge(d)}`,
    'cardio-done': () => `<strong>${esc(d.done?.name || 'Ausdauer')}</strong> <span class="badge ok">erledigt</span>`,
    'berg-done': () => `<strong>Bergtour</strong> <span class="badge ok">erledigt</span>`,
    frei: () => `<strong>${/Bergtour/.test(d.reason) ? 'Bergtour oder frei' : 'Ruhetag'}</strong>`,
  };
  return (map[d.type] || map.frei)();
}

function sessionCard(s, list, { primary = false, minutes = null } = {}) {
  const sug = minutes || suggestMinutes(s, list);
  return `<section class="ex cardio-card ${primary ? 'today' : ''}">
    <div class="ex-head"><h2>${esc(s.name)}</h2>${s.intensity === 'intervall' ? '<span class="badge hard">Intervalle</span>' : '<span class="badge">locker</span>'}</div>
    <p class="target">${s.phases ? `${s.phases.reduce((n, p) => n + p.min, 0)} Min.` : `${sug.min} Min.`}${s.intensity === 'locker' ? ` · Puls ${esc(cardioConfig(state.plans).hr)}` : ''}</p>
    ${s.phases ? '' : `<p class="hint ${/heute/.test(sug.text) ? 'up' : ''}">${esc(sug.text)}</p>`}
    <ul class="how">${(s.how || []).map(h => `<li>${esc(h)}</li>`).join('')}</ul>
    <div class="row">
      <button class="btn ${primary ? 'primary' : ''} small" data-action="cardio-start" data-id="${esc(s.id)}" data-min="${sug.min}">▶ Starten</button>
      <button class="btn ghost small" data-action="cardio-log" data-id="${esc(s.id)}" data-min="${sug.min}">Nur eintragen</button>
    </div>
  </section>`;
}

function viewCardio() {
  if (ui.cardioLog) return viewCardioLog();
  if (state.cardioRun) return viewCardioRun();
  const list = workoutList();
  const { days, cfg, weekTarget, weekDone, longTour } = planWeek(list, state.plans);
  const today = days[0];
  let todayHtml;
  if (today.type === 'cardio') {
    todayHtml = `<p class="reason">${esc(today.reason)}</p>${sessionCard(today.session, list, { primary: true })}`;
  } else if (today.type === 'kraft') {
    todayHtml = `<section class="ex today-box"><h2>Heute Krafttraining: ${esc(today.plan?.name || '')}</h2>
      <p class="sub">${esc(today.reason)}. Ausdauer heute weglassen oder höchstens 10 Min. locker zum Aufwärmen.</p>
      <button class="btn primary small" data-action="go-train">Zum Training</button></section>`;
  } else {
    todayHtml = `<section class="ex today-box"><h2>${dayLine(today)}</h2><p class="sub">${esc(today.reason)}</p>
      ${today.type === 'frei' ? '<p class="sub">Lust auf Bewegung? Dann eine lockere Einheit von unten, gern auch nur 20–30 Min.</p>' : ''}</section>`;
  }
  const days7 = days.slice(1);
  return `
    <h1>Ausdauer</h1>
    <p class="sub">Diese Woche: <strong>${weekDone} von ${weekTarget}</strong> Einheiten${longTour ? ' (nach langer Bergtour reicht eine)' : ''}</p>
    <h3 class="section">Heute, ${fmtDay(days[0].day)}</h3>
    ${todayHtml}
    <h3 class="section">Die nächsten Tage</h3>
    <div class="list">
      ${days7.map(d => `<div class="list-item static day ${d.type}">
        <span class="day-name">${fmtDay(d.day)}</span>
        <span class="day-what">${dayLine(d)}${d.type === 'cardio' ? `<br><span>${esc(d.reason)}</span>` : d.type === 'kraft' ? '' : ''}</span>
      </div>`).join('')}
    </div>
    <p class="sub">Der Vorschlag passt sich an, sobald du Kraft- oder Ausdauertraining einträgst.</p>
    <details class="tips" open><summary>💡 So geht's richtig</summary><ul>${cfg.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>
    <h3 class="section">Alle Einheiten</h3>
    ${cfg.sessions.map(s => sessionCard(s, list)).join('')}
    <section class="ex cardio-card">
      <div class="ex-head"><h2>Bergtour</h2><span class="badge">zählt als Ausdauer</span></div>
      <p class="sub">Trag deine Tour ein, damit der Wochenplan sie berücksichtigt. Ab 3 Std. reicht in der Woche danach eine Einheit.</p>
      <button class="btn ghost small" data-action="cardio-log" data-id="BERG" data-min="240">Bergtour eintragen</button>
    </section>
    <section class="ex">
      <h2>Einstellungen Ausdauer</h2>
      <p class="sub">An diesen Tagen planst du normalerweise Krafttraining:</p>
      <div class="chips wrap">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="${cfg.strengthDays.includes(d) ? 'on' : ''}" data-action="cardio-sday" data-d="${d}">${WEEKDAYS[d]}</button>`).join('')}</div>
      <p class="sub">Ausdauer-Einheiten pro Woche:</p>
      <div class="chips">${[1, 2, 3].map(n => `<button class="${cfg.perWeek === n ? 'on' : ''}" data-action="cardio-perweek" data-n="${n}">${n}</button>`).join('')}</div>
    </section>`;
}

// Laufende Einheit mit Uhr; bei Intervallen mit Phasen-Anzeige und Ton beim Wechsel.
function cardioPhase(s, sec) {
  if (!s?.phases) return null;
  let t = 0;
  for (let i = 0; i < s.phases.length; i++) {
    const p = s.phases[i], end = t + p.min * 60;
    if (sec < end) return { i, p, left: end - sec, next: s.phases[i + 1] };
    t = end;
  }
  return { i: s.phases.length, p: { label: 'Geschafft! Locker ausgehen', hard: false }, left: 0 };
}

function viewCardioRun() {
  const r = state.cardioRun, s = sessionById(cardioConfig(state.plans), r.session);
  return `
    <div class="active-head">
      <div><h1>${esc(s?.name || 'Ausdauer')}</h1><span class="sub">Ziel ${r.min} Min.${s?.intensity === 'locker' ? ` · Puls ${esc(cardioConfig(state.plans).hr)}` : ''}</span></div>
      <button class="btn primary" data-action="cardio-finish">Fertig</button>
    </div>
    <div class="run-clock" id="run-clock">0:00</div>
    <div class="run-bar"><div id="run-bar"></div></div>
    ${s?.phases ? `<div class="phase" id="run-phase"></div>` : ''}
    <ul class="how">${(s?.how || []).map(h => `<li>${esc(h)}</li>`).join('')}</ul>
    <p class="sub">Der Bildschirm bleibt an. Du kannst die App auch schließen, die Zeit läuft weiter.</p>
    <button class="btn danger wide" data-action="cardio-cancel">Abbrechen</button>`;
}

let runTimer = null;
function startRunClock() {
  clearInterval(runTimer);
  const s = sessionById(cardioConfig(state.plans), state.cardioRun?.session);
  let lastPhase = null;
  const tick = () => {
    const r = state.cardioRun, el = $('#run-clock');
    if (!r || !el) return clearInterval(runTimer);
    const sec = Math.floor((Date.now() - r.startedMs) / 1000);
    el.textContent = fmtRest(sec);
    $('#run-bar').style.width = `${Math.min(100, sec / (r.min * 60) * 100)}%`;
    if (sec >= r.min * 60 && !r.goalBeeped) { r.goalBeeped = true; persist('cardioRun'); beep(); toast('Zielzeit erreicht 👍'); }
    const ph = cardioPhase(s, sec), box = $('#run-phase');
    if (ph && box) {
      if (lastPhase !== null && ph.i !== lastPhase) { beep(); navigator.vibrate?.([300, 100, 300]); }
      lastPhase = ph.i;
      box.className = 'phase' + (ph.p.hard ? ' hard' : '');
      box.innerHTML = `<strong>${esc(ph.p.label)}</strong>${ph.left ? `<span>${fmtRest(ph.left)}</span>` : ''}${ph.next ? `<small>Danach: ${esc(ph.next.label)}</small>` : ''}`;
    }
  };
  tick(); runTimer = setInterval(tick, 500);
}

function viewCardioLog() {
  const f = ui.cardioLog, s = f.session === 'BERG' ? BERG : sessionById(cardioConfig(state.plans), f.session);
  const fields = s?.fields || ['level', 'hr'];
  const inp = k => `<label>${FIELD[k].label}<input inputmode="${FIELD[k].mode}" data-cl="${k}" value="${esc(f[k] ?? '')}"></label>`;
  return `
    <button class="back" data-action="cardio-log-cancel">‹ Ausdauer</button>
    <h1>${esc(s?.name || 'Ausdauer')} eintragen</h1>
    <label class="block">Datum<input type="date" data-cl="date" value="${esc(f.date)}"></label>
    ${f.session === 'BERG' ? '' : `<label class="block">Gerät<select data-cl="device">${DEVICES.filter(d => d !== 'Bergtour').map(d => `<option ${d === f.device ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label>`}
    <div class="grid">
      <label>Dauer Min.<input inputmode="numeric" data-cl="min" value="${esc(f.min ?? '')}"></label>
      ${fields.map(inp).join('')}
      ${fields.includes('hr') ? '' : inp('hr')}
    </div>
    <p class="sub">Wie war's?</p>
    <div class="seg three">${['leicht', 'passend', 'hart'].map(x => `<button class="${f.feel === x ? 'on' : ''}" data-action="cardio-feel" data-v="${x}">${x}</button>`).join('')}</div>
    <label class="block">Notiz<textarea data-cl="notes" rows="2">${esc(f.notes || '')}</textarea></label>
    <button class="btn primary wide" data-action="cardio-save">Speichern</button>`;
}

function saveCardio() {
  const f = ui.cardioLog, cfg = cardioConfig(state.plans);
  const s = sessionById(cfg, f.session);
  const min = Math.round(num(f.min) ?? 0);
  if (!min) { toast('Bitte die Dauer eintragen'); return; }
  const today = now().slice(0, 10);
  const start = f.startIso || (f.date === today ? now() : `${f.date}T${f.session === 'BERG' ? '09:00:00' : '18:00:00'}`);
  const c = { session: f.session, device: f.session === 'BERG' ? 'Bergtour' : f.device, intensity: s?.intensity || 'locker', min };
  for (const k of ['speed', 'incline', 'level', 'hr', 'hm', 'km']) { const v = num(f[k]); if (v != null) c[k] = v; }
  if (f.feel) c.feel = f.feel;
  const w = {
    id: f.id || 'cardio-' + Date.now(), start, name: s?.name || 'Ausdauer', plan: null, kind: 'cardio',
    durationMin: min, notes: f.notes || '', source: 'app', exercises: [], cardio: c,
  };
  upsertWorkout(w);
  ui.cardioLog = null; render(); toTop();
  toast(f.session === 'BERG' ? 'Bergtour gespeichert' : 'Ausdauer gespeichert');
  trySync();
}

function setCardioCfg(change) {
  const plans = clone(state.plans);
  const cur = cardioConfig(plans);
  plans.cardio = { ...(plans.cardio || {}), ...change(cur) };
  setPlans(plans); render(); trySync();
}

// ---------- Ereignisse ----------
const actions = {
  start: el => startWorkout(el.dataset.id),
  finish: finishWorkout,
  cancel: cancelWorkout,
  'set-done': el => {
    const e = state.active.exercises[+el.dataset.i], s = e.sets[+el.dataset.j];
    if (!s.done) {
      if (s.r === '' || s.r == null) s.r = e.lastReps[+el.dataset.j] ?? e.target?.repsMax ?? '';
      if (s.r === '') { toast('Erst Wiederholungen eintragen'); return; }
      s.done = true;
      // Gewicht in die folgenden, noch offenen Sätze übernehmen
      for (const n of e.sets.slice(+el.dataset.j + 1)) if (!n.done) n.w = s.w;
      const ss = supersets(state.active.exercises, x => x.target?.rest)[+el.dataset.i];
      if (ss?.pos === 1) {
        persist('active'); render();
        scrollToEl(document.querySelectorAll('main section.ex').item(+el.dataset.i + 1), 'center');
        return;
      }
      startRest(e.target?.rest ?? 90);
    } else s.done = false;
    persist('active'); render();
  },
  'set-add': el => {
    const e = state.active.exercises[+el.dataset.i];
    const prev = e.sets.at(-1);
    e.sets.push({ w: prev ? prev.w : '', r: '', done: false });
    persist('active'); render();
  },
  'set-del': el => { state.active.exercises[+el.dataset.i].sets.pop(); persist('active'); render(); },
  'ex-up': el => {
    const i = +el.dataset.i, xs = state.active.exercises;
    if (i > 0) { [xs[i - 1], xs[i]] = [xs[i], xs[i - 1]]; persist('active'); render(); }
  },
  'ex-del': el => {
    const e = state.active.exercises[+el.dataset.i];
    if (e.sets.some(s => s.done) && !confirm(`${e.name} mit abgehakten Sätzen entfernen?`)) return;
    state.active.exercises.splice(+el.dataset.i, 1); persist('active'); render();
  },
  'ex-add': () => openPicker('Übung hinzufügen', name => {
    state.active.exercises.push(makeActiveExercise(planExerciseFor(name)));
    persist('active'); render();
    setTimeout(() => scrollToEl(document.querySelectorAll('section.ex').item(state.active.exercises.length - 1), 'start'), 50);
  }),
  'ex-swap': el => {
    const i = +el.dataset.i, old = state.active.exercises[i];
    if (old.sets.some(s => s.done) && !confirm(`Bei ${old.name} sind schon Sätze abgehakt. Diese gehen beim Ersetzen verloren. Trotzdem ersetzen?`)) return;
    openPicker(`${old.name} ersetzen durch …`, name => {
      if (name === old.name) return;
      const plan = (state.plans?.plans || []).find(p => p.id === state.active.plan);
      const inPlan = plan && plan.exercises.some(x => x.name === (old.replaces || old.name));
      if (!inPlan) return swapExercise(i, name, false);
      openChoice(`${old.name} durch ${name} ersetzen`, `Soll ${name} ab jetzt fest in „${plan.name}“ stehen oder nur heute protokolliert werden?`, [
        { label: 'Nur für dieses Training', primary: true, run: () => swapExercise(i, name, false) },
        { label: `Dauerhaft in „${plan.name}“ übernehmen`, run: () => swapExercise(i, name, true) },
      ]);
    });
  },
  pick: el => { const f = ui.sheet?.onPick; closeSheet(); f?.(el.dataset.name); },
  'pick-custom': () => { const q = $('#pick-q').value.trim(); const f = ui.sheet?.onPick; if (!q) return; closeSheet(); f?.(q); },
  choice: el => { const opt = ui.sheet?.options?.[+el.dataset.k]; closeSheet(); opt?.run(); },
  'sheet-close': () => closeSheet(),
  'pick-jump': el => {
    if ($('#pick-q').value) { $('#pick-q').value = ''; renderPickList(); }
    const h = $('#pg-' + el.dataset.k), list = $('#pick-list');
    if (h) list.scrollTo({ top: h.offsetTop });
  },
  'rest-plus': () => { if (ui.rest) { ui.rest.endAt += 15000; ui.rest.total += 15; saveRest(); renderRest(); } },
  'rest-minus': () => { if (ui.rest) { ui.rest.endAt -= 15000; saveRest(); tickRest(); } },
  'rest-skip': stopRest,

  'go-cardio': () => { ui.tab = 'cardio'; render(); toTop(); },
  'go-train': () => { ui.tab = 'train'; render(); toTop(); },
  'cardio-start': el => {
    if (state.active) { toast('Erst das laufende Krafttraining beenden'); return; }
    initAudio();
    state.cardioRun = { session: el.dataset.id, min: +el.dataset.min || 30, startedMs: Date.now(), start: now() };
    persist('cardioRun'); wakeLock(true); render(); toTop();
  },
  'cardio-finish': () => {
    const r = state.cardioRun, s = sessionById(cardioConfig(state.plans), r.session);
    ui.cardioLog = { session: r.session, device: s?.device, min: Math.max(1, Math.round((Date.now() - r.startedMs) / 60000)), date: r.start.slice(0, 10), startIso: r.start };
    state.cardioRun = null; persist('cardioRun'); wakeLock(false); render(); toTop();
  },
  'cardio-cancel': () => {
    if (!confirm('Ausdauer-Einheit abbrechen, ohne zu speichern?')) return;
    state.cardioRun = null; persist('cardioRun'); wakeLock(false); render();
  },
  'cardio-log': el => {
    const s = sessionById(cardioConfig(state.plans), el.dataset.id);
    ui.cardioLog = { session: el.dataset.id, device: s?.device, min: +el.dataset.min || '', date: now().slice(0, 10) };
    render(); toTop();
  },
  'cardio-log-cancel': () => { ui.cardioLog = null; render(); },
  'cardio-feel': el => { ui.cardioLog.feel = ui.cardioLog.feel === el.dataset.v ? null : el.dataset.v; render(); },
  'cardio-save': saveCardio,
  'cardio-sday': el => setCardioCfg(c => {
    const d = +el.dataset.d, set = new Set(c.strengthDays);
    set.has(d) ? set.delete(d) : set.add(d);
    return { strengthDays: [...set].sort() };
  }),
  'cardio-perweek': el => setCardioCfg(() => ({ perWeek: +el.dataset.n })),

  'plan-edit': el => {
    const p = clone(state.plans.plans.find(p => p.id === el.dataset.id));
    p.tipsText = (p.tips || []).join('\n');
    ui.planEdit = p; render();
  },
  'plan-new': () => { ui.planEdit = { id: 'P' + Date.now().toString(36), name: 'Neuer Plan', note: '', exercises: [], isNew: true }; render(); },
  'plan-cancel': () => { ui.planEdit = null; render(); },
  'plan-save': () => {
    const p = ui.planEdit;
    p.exercises = p.exercises.filter(e => e.name.trim());
    for (const e of p.exercises) {
      e.name = e.name.trim();
      for (const f of ['sets', 'repsMin', 'repsMax', 'rest']) e[f] = Math.max(0, Math.round(num(e[f]) ?? 0));
      e.sets = Math.max(1, e.sets);
      e.repsMax = Math.max(e.repsMin, e.repsMax);
      e.inc = num(e.inc) ?? 0;
      e.start = num(e.start);
    }
    const isNew = p.isNew; delete p.isNew;
    if (p.tipsText != null) {
      const tips = p.tipsText.split('\n').map(t => t.replace(/^[-•*\s]+/, '').trim()).filter(Boolean);
      const before = (p.tips || []).join('\n');
      if (tips.length) p.tips = tips; else delete p.tips;
      if (!tips.length) delete p.tipsDate; else if (tips.join('\n') !== before) p.tipsDate = now();
      delete p.tipsText;
    }
    // Geändertes Startgewicht gilt ab jetzt, auch wenn es schon Einträge gibt.
    const old = isNew ? null : state.plans.plans.find(x => x.id === p.id);
    for (const e of p.exercises) {
      const o = old?.exercises.find(x => x.name === e.name);
      if (e.start != null && (!o || o.start !== e.start)) e.startFrom = now();
    }
    const plans = clone(state.plans);
    if (isNew) plans.plans.push(p); else plans.plans[plans.plans.findIndex(x => x.id === p.id)] = p;
    setPlans(plans);
    ui.planEdit = null; render(); toast('Plan gespeichert');
    trySync();
  },
  'plan-del': () => {
    if (!confirm(`Plan „${ui.planEdit.name}“ löschen?`)) return;
    const plans = clone(state.plans);
    plans.plans = plans.plans.filter(p => p.id !== ui.planEdit.id);
    setPlans(plans); ui.planEdit = null; render(); trySync();
  },
  'pe-add': () => openPicker('Übung zum Plan hinzufügen', name => {
    ui.planEdit.exercises.push(planExerciseFor(name)); render();
    setTimeout(() => scrollToEl(document.querySelectorAll('section.ex.edit').item(ui.planEdit.exercises.length - 1), 'start'), 50);
  }),
  'pe-pick': el => {
    const i = +el.dataset.i;
    openPicker('Übung wählen', name => {
      const e = ui.planEdit.exercises[i], c = catalogEntry(name);
      ui.planEdit.exercises[i] = { ...e, name, start: null, inc: c ? c.inc : e.inc };
      render();
    });
  },
  'pe-del': el => { ui.planEdit.exercises.splice(+el.dataset.i, 1); render(); },
  'pe-up': el => { const i = +el.dataset.i, x = ui.planEdit.exercises; if (i > 0) { [x[i - 1], x[i]] = [x[i], x[i - 1]]; render(); } },
  'pe-down': el => { const i = +el.dataset.i, x = ui.planEdit.exercises; if (i < x.length - 1) { [x[i + 1], x[i]] = [x[i], x[i + 1]]; render(); } },

  'hist-mode': el => { ui.histMode = el.dataset.m; render(); },
  workout: el => { ui.detail = el.dataset.id; render(); toTop(); },
  exercise: el => { ui.exercise = el.dataset.name; ui.detail = null; render(); toTop(); },
  back: () => { if (ui.exercise) ui.exercise = null; else ui.detail = null; render(); },
  'workout-del': el => {
    if (!confirm('Diese Einheit wirklich löschen?')) return;
    deleteWorkout(el.dataset.id); ui.detail = null; render(); trySync();
  },

  'settings-save': async () => {
    state.settings = {
      owner: $('#s-owner').value.trim(), repo: $('#s-repo').value.trim(),
      branch: $('#s-branch').value.trim() || 'main', token: $('#s-token').value.trim(),
    };
    persist('settings');
    try { await gh().testConnection(); toast('Verbunden'); await trySync(); }
    catch (e) { toast('Verbindung fehlgeschlagen: ' + e.message, 5000); }
  },
  sync: () => trySync(true),
  export: () => {
    const blob = new Blob([JSON.stringify({ plans: state.plans, workouts: workoutList() }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `training-export-${now().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};

document.addEventListener('click', e => {
  const nav = e.target.closest('nav button');
  if (nav) {
    ui.tab = nav.dataset.tab; ui.detail = null; ui.exercise = null; ui.cardioLog = null;
    if (ui.tab !== 'plans') ui.planEdit = null;
    render(); toTop(); return;
  }
  if (e.target.closest('#sync')) return trySync(true);
  const el = e.target.closest('[data-action]');
  if (el && actions[el.dataset.action]) actions[el.dataset.action](el);
});

document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'pick-q') return renderPickList();
  if (state.active && ui.tab === 'train') {
    if (d.f === 'wnotes') state.active.notes = t.value;
    else if (d.f === 'notes') state.active.exercises[+d.i].notes = t.value;
    else if (d.j != null) {
      const s = state.active.exercises[+d.i].sets[+d.j];
      s[d.f] = d.f === 'w' ? (t.value === '' ? '' : (num(t.value) ?? s.w)) : t.value.replace(/[^0-9]/g, '');
    }
    persist('active');
  }
  if (ui.cardioLog && d.cl) ui.cardioLog[d.cl] = t.value;
  if (ui.planEdit) {
    if (d.pp) ui.planEdit[d.pp] = t.value;
    if (d.pe != null) ui.planEdit.exercises[+d.pe][d.f] = t.value;
  }
});

document.addEventListener('change', async e => {
  if (e.target.id !== 's-import') return;
  const file = e.target.files[0];
  if (!file) return;
  try {
    const list = strongToWorkouts(await file.text());
    const added = importWorkouts(list);
    toast(`${added} von ${list.length} Einheiten importiert`, 4000);
    render(); trySync();
  } catch (err) { toast('Import fehlgeschlagen: ' + err.message, 5000); }
});

// Eingabefeld beim Antippen komplett markieren, das spart auf dem Handy das Löschen
document.addEventListener('focusin', e => { if (e.target.matches('.set-row input')) setTimeout(() => e.target.select(), 0); });

window.addEventListener('online', () => trySync());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (state.active) { wakeLock(true); resumeRest(); }
    if (state.cardioRun) wakeLock(true);
    if (pendingCount()) trySync();
  }
});

// ---------- Start ----------
(async () => {
  if (!state.settings.owner && !state.settings.repo) {
    state.settings = { owner: 'Kimbaleo', repo: 'Trainingsdaten', branch: 'main', token: '' };
  }
  await loadDefaultPlans();
  if (state.active || state.cardioRun) wakeLock(true);
  render();
  resumeRest();
  trySync();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
})();

// iOS schiebt die Seite beim Tippen in ein Feld nach oben und manchmal nicht zurück.
// Nach dem Schließen der Tastatur, beim Drehen und beim Zurückkehren die Seite wieder ausrichten.
const fixViewport = () => setTimeout(() => {
  // Ist die Seite gerade vergrößert (Zoom), nicht zurückspringen: das gibt sonst ein Flackern
  if ((window.visualViewport?.scale ?? 1) > 1.01) return;
  if (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop) {
    window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0;
  }
}, 120);
document.addEventListener('scroll', fixViewport, { passive: true });
// iOS-Fehler bei Home-Bildschirm-Apps: Nach Tastatur-Nutzung wird das App-Fenster manchmal kürzer als der
// Bildschirm und reicht nicht mehr bis zum Home-Balken. Dann den Abstand für den Home-Balken unter der Leiste
// weglassen, sonst bleibt zusätzlich zum grauen iOS-Streifen ein weißer Leerraum.
const standaloneApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const checkShrunk = () => {
  const portrait = matchMedia('(orientation: portrait)').matches;
  const full = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  document.documentElement.classList.toggle('shrunk', standaloneApp && full - window.innerHeight > 20);
};
checkShrunk();
window.addEventListener('resize', () => setTimeout(checkShrunk, 150));
window.visualViewport?.addEventListener('resize', () => setTimeout(checkShrunk, 150));
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(checkShrunk, 150); });
const screenInfo = () => {
  const sab = getComputedStyle(document.documentElement).getPropertyValue('--sab').trim();
  const nav = document.querySelector('nav')?.getBoundingClientRect();
  return `Bildschirm ${screen.width}×${screen.height} · Fenster ${window.innerWidth}×${window.innerHeight} · sichtbar ${Math.round(window.visualViewport?.height ?? 0)} · Home-Abstand ${sab || '?'} · Leiste unten ${Math.round(nav?.bottom ?? 0)} · ${standaloneApp ? 'App' : 'Browser'}${document.documentElement.classList.contains('shrunk') ? ' · verkürzt' : ''}`;
};
document.addEventListener('focusout', fixViewport);
window.visualViewport?.addEventListener('resize', fixViewport);
window.addEventListener('orientationchange', fixViewport);
document.addEventListener('visibilitychange', () => { if (!document.hidden) fixViewport(); });
