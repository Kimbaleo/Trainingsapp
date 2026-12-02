// Reiter "Essen": Mahlzeiten erfassen (Liste, Vorlagen, Text/Diktat, Foto), Tagessummen und Auswertung.
import { CATS, MEALS, mealForNow, parseText, norm } from './foods.js';
import {
  nstate, npersist, allFoods, foodById, today, shiftDate, entriesOf, addEntry, updateEntry, deleteEntry,
  dayInfo, setDay, setConf, sum, valuesOf, evaluate, goalsFor, lastDays,
} from './nutrition.js';
import { estimateText, estimatePhoto, dayReview, shrinkImage } from './ki.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const r0 = n => Math.round(n || 0);
const de = n => r0(n).toLocaleString('de-DE');
const de1 = n => (Math.round((n || 0) * 10) / 10).toLocaleString('de-DE');
const mealName = id => MEALS.find(m => m.id === id)?.name || id;

let ctx = { render() {}, toast() {}, trySync() {} };
export function initEssen(c) { ctx = c; }

const eu = { date: today(), meal: null, sheet: null, stash: null, text: '', busy: false };
const curMeal = () => eu.meal || (eu.date === today() ? mealForNow() : 'mittag');

// ---------- Hauptansicht ----------
function bar(label, val, goal, unit, mode, dec = false) {
  // mode: 'min' = mindestens erreichen, 'max' = nicht überschreiten, 'range' = [min,max]
  const [lo, hi] = Array.isArray(goal) ? goal : [goal, goal];
  const ref = mode === 'max' ? hi : hi;
  const pct = Math.min(100, ref ? (val / ref) * 100 : 0);
  let cls = '';
  if (mode === 'min') cls = val >= lo ? 'ok' : '';
  else if (mode === 'max') cls = val > hi ? 'over' : '';
  else cls = val > hi * 1.1 ? 'over' : val >= lo ? 'ok' : '';
  const g = Array.isArray(goal) ? `${de(lo)}–${de(hi)}` : (mode === 'max' ? 'max. ' : '') + (dec ? de1(goal) : de(goal));
  return `<div class="nbar ${cls}">
    <div class="nbar-top"><span>${label}</span><span><strong>${dec ? de1(val) : de(val)}</strong> / ${g} ${unit}</span></div>
    <div class="nbar-track"><div style="width:${pct}%"></div></div>
  </div>`;
}

function fmtDay(d) {
  const t = today();
  const base = new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
  if (d === t) return 'Heute, ' + base;
  if (d === shiftDate(t, -1)) return 'Gestern, ' + base;
  return base;
}

export function viewEssen() {
  const d = eu.date;
  const list = entriesOf(d);
  const ev = evaluate(d, d < today() || new Date().getHours() >= 19);
  const { t, g } = ev;
  const info = dayInfo(d);
  const kPct = Math.min(100, (t.kcal / g.kcal) * 100);
  const kOver = t.kcal > g.kcal + g.kcalTol;
  return `
    <div class="day-nav">
      <button class="icon big" data-action="e-day" data-n="-1" aria-label="Tag zurück">‹</button>
      <button class="day-title" data-action="e-day" data-n="0">${esc(fmtDay(d))}</button>
      <button class="icon big" data-action="e-day" data-n="1" aria-label="Tag vor" ${d >= today() ? 'disabled' : ''}>›</button>
    </div>
    <div class="seg seg3">
      ${[['normal', 'Bürotag'], ['training', 'Trainingstag'], ['wander', 'Wandertag']].map(([k, l]) =>
        `<button class="${(info.type || 'normal') === k ? 'on' : ''}" data-action="e-type" data-t="${k}">${l}</button>`).join('')}
    </div>
    <section class="ex nsum">
      <div class="kcal-row">
        <div><span class="kcal-big ${kOver ? 'warn' : ''}">${de(t.kcal)}</span> <span class="sub">von ${de(g.kcal)} kcal</span></div>
        <div class="sub">${t.kcal <= g.kcal ? `noch ${de(g.kcal - t.kcal)}` : `${de(t.kcal - g.kcal)} drüber`}</div>
      </div>
      <div class="nbar-track kcal ${kOver ? 'over' : t.kcal >= g.kcal - g.kcalTol ? 'ok' : ''}"><div style="width:${kPct}%"></div></div>
      ${bar('Eiweiß', t.p, [g.pMin, g.pMax], 'g', 'min')}
      ${bar('Fett', t.f, [g.fMin, g.fMax], 'g', 'range')}
      ${bar('Kohlenhydrate', t.c, [g.cMin, g.cMax], 'g', 'range')}
      ${bar('Ballaststoffe', t.fib, g.fib, 'g', 'min')}
      ${bar('Salz', t.salt, g.salt, 'g', 'max', true)}
      ${bar('Gemüse & Obst', t.vegFruit, g.vegFruit, 'g', 'min')}
    </section>

    <div class="add-grid">
      <label class="add-btn"><input type="file" id="e-photo" accept="image/*" hidden><span aria-hidden="true">📷</span>Foto</label>
      <button class="add-btn" data-action="e-open" data-m="text"><span aria-hidden="true">🎤</span>Sprechen</button>
      <button class="add-btn" data-action="e-open" data-m="search"><span aria-hidden="true">🔍</span>Suchen</button>
      <button class="add-btn" data-action="e-open" data-m="templates"><span aria-hidden="true">★</span>Vorlagen</button>
    </div>

    ${MEALS.map(m => {
      const ml = list.filter(e => e.meal === m.id);
      const s = sum(ml);
      return `<section class="ex meal">
        <div class="meal-head">
          <h2>${m.name}</h2>
          <span class="sub">${ml.length ? `${de(s.kcal)} kcal · ${de(s.p)} g Eiweiß` : ''}</span>
        </div>
        ${ml.map(e => {
          const v = valuesOf(e);
          return `<button class="food-row" data-action="e-edit" data-id="${esc(e.id)}">
            <span class="fr-name">${esc(e.name)}<span>${de(e.grams)} g${e.src === 'foto' ? ' · 📷' : e.src === 'text' ? ' · 🎤' : ''}</span></span>
            <span class="fr-val">${de(v.kcal)} kcal<span>${de1(v.p)} g E</span></span>
          </button>`;
        }).join('')}
        <div class="meal-tools">
          <button class="btn small ghost" data-action="e-open" data-m="search" data-meal="${m.id}">+ ${m.name}</button>
          ${ml.length > 1 ? `<button class="btn small ghost" data-action="e-tpl-save" data-meal="${m.id}">☆ Als Vorlage</button>` : ''}
          ${m.main && ml.length && s.p < g.pMeal - 5 ? `<span class="meal-warn">wenig Eiweiß</span>` : ''}
        </div>
      </section>`;
    }).join('')}

    <section class="ex review-box">
      <h2>${d < today() || new Date().getHours() >= 19 ? 'Tagesauswertung' : 'Zwischenstand'}</h2>
      ${ev.good.length ? `<ul class="good">${ev.good.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${ev.tips.length ? `<ul class="tipps">${ev.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${info.ai ? `<div class="ai-box"><strong>Coach</strong><span class="tips-date">${new Date(info.aiAt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
        <ul>${info.ai.split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>` : ''}
      ${list.length ? `<button class="btn wide ${info.ai ? 'ghost' : ''}" data-action="e-ai-review" ${eu.busy ? 'disabled' : ''}>${eu.busy ? 'Coach denkt nach …' : info.ai ? 'Coach-Auswertung erneuern' : '💬 Ausführliche Auswertung vom Coach (KI)'}</button>` : ''}
    </section>

    ${weekStrip(d)}`;
}

function weekStrip(d) {
  const days = lastDays(d, 7);
  if (!days.some(x => x.n)) return '';
  const max = Math.max(...days.map(x => Math.max(x.kcal, x.goal))) * 1.05;
  return `<section class="ex">
    <h2>Letzte 7 Tage</h2>
    <div class="weeks kweek">
      ${days.map(x => `<button class="wk" data-action="e-goto" data-d="${x.date}">
        <span>${x.n ? de(x.p) + ' g' : ''}</span>
        <div class="wk-bar ${x.kcal > x.goal + 100 ? 'over' : ''}" style="height:${x.n ? Math.max(4, (x.kcal / max) * 70) : 2}px"></div>
        <span class="${x.date === d ? 'on' : ''}">${new Date(x.date + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2)}</span>
      </button>`).join('')}
    </div>
    <p class="sub">Balken = kcal (rot über dem Ziel), oben Eiweiß in g. Antippen öffnet den Tag.</p>
  </section>`;
}

// ---------- Einstellungen ----------
export function viewNutritionSettings() {
  const g = nstate.conf.goals;
  const f = (k, l) => `<label>${l}<input inputmode="decimal" data-goal="${k}" value="${esc(String(g[k]).replace('.', ','))}"></label>`;
  return `
    <section class="ex">
      <h2>Ernährung: Tagesziele</h2>
      <p class="sub">Aus deinem Ernährungsplan. Werden mit dem Daten-Repo abgeglichen.</p>
      <div class="grid">
        ${f('kcal', 'kcal Bürotag')}${f('kcalTraining', 'kcal Training')}${f('kcalWander', 'kcal Wandertag')}
        ${f('pMin', 'Eiweiß min. g')}${f('pMax', 'Eiweiß max. g')}${f('pMeal', 'E. je Mahlzeit')}
        ${f('fMin', 'Fett min. g')}${f('fMax', 'Fett max. g')}${f('fib', 'Ballastst. g')}
        ${f('cMin', 'KH min. g')}${f('cMax', 'KH max. g')}${f('salt', 'Salz max. g')}
        ${f('vegFruit', 'Gemüse+Obst g')}
      </div>
      <button class="btn primary" data-action="e-goals-save">Ziele speichern</button>
    </section>
    <section class="ex">
      <h2>KI für Foto und Sprache</h2>
      <p class="sub">Für die Foto-Erkennung, genauere Sprach-Erkennung und die Coach-Auswertung braucht die App einen Claude-API-Schlüssel. Er bleibt nur auf diesem Gerät. Kosten ca. 2–4 Cent pro Foto, ca. 1 Cent pro Text.</p>
      <label class="block">Claude-API-Schlüssel<input id="e-key" type="password" value="${esc(nstate.apiKey)}" autocomplete="off" autocapitalize="off" autocorrect="off" placeholder="sk-ant-…"></label>
      <div class="row">
        <button class="btn primary" data-action="e-key-save">Speichern und testen</button>
        ${nstate.apiKey ? '<button class="btn ghost" data-action="e-key-del">Entfernen</button>' : ''}
      </div>
    </section>`;
}

// ---------- Untere Blätter (Sheets) ----------
function openSheet(s) { eu.sheet = s; renderSheet(); }
function closeSheet() { eu.sheet = null; eu.stash = null; renderSheet(); }

function mealChips() {
  return `<div class="chips meal-chips">${MEALS.map(m => `<button class="${curMeal() === m.id ? 'on' : ''}" data-action="e-meal" data-meal="${m.id}">${m.short}</button>`).join('')}</div>`;
}

function recentFoods() {
  const seen = new Set(), out = [];
  const list = Object.values(nstate.entries).filter(e => !e.deleted && e.food).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  for (const e of list) {
    if (seen.has(e.food)) continue;
    const f = foodById(e.food);
    if (f) { seen.add(e.food); out.push(f); }
    if (out.length >= 12) break;
  }
  return out;
}

function foodItem(f) {
  const p = f.per100;
  return `<button class="pick-item" data-action="e-food" data-id="${esc(f.id)}">
    <span class="cat-dot c-${esc(f.cat)}"></span>
    <span><strong>${esc(f.name)}</strong><br><span>${de(p.kcal)} kcal · ${de1(p.p)} g Eiweiß je 100 g · ${esc(f.portions[0]?.[0] || '')}</span></span>
  </button>`;
}

function renderFoodList() {
  const el = $('#e-list');
  if (!el) return;
  const q = norm($('#e-q')?.value || '');
  const foods = allFoods();
  let html = '';
  if (!q) {
    const rec = recentFoods();
    if (rec.length) html += `<h3 class="pick-group">Zuletzt gegessen</h3>` + rec.map(foodItem).join('');
    const groups = {};
    for (const f of foods) (groups[f.cat] ||= []).push(f);
    for (const [c, l] of Object.entries(CATS)) if (groups[c]) html += `<h3 class="pick-group">${esc(l)}</h3>` + groups[c].map(foodItem).join('');
  } else {
    const words = q.split(' ');
    const hits = foods.filter(f => { const h = norm(f.name + ' ' + (f.words || []).join(' ')); return words.every(w => h.includes(w)); });
    html += hits.map(foodItem).join('') || '<p class="empty">Nichts gefunden.</p>';
    html += `<button class="pick-item custom" data-action="e-custom"><span class="plus">+</span><span><strong>„${esc($('#e-q').value.trim())}“ als eigenes Lebensmittel anlegen</strong><br><span>Nährwerte von der Packung abtippen</span></span></button>`;
  }
  el.innerHTML = html;
}

function amountPreview() {
  const s = eu.sheet;
  if (!s || s.mode !== 'amount') return;
  const v = valuesOf({ per100: s.per100, grams: s.grams });
  const el = $('#e-prev');
  if (el) el.innerHTML = `<strong>${de(v.kcal)} kcal</strong> · ${de1(v.p)} g Eiweiß · ${de1(v.f)} g Fett · ${de1(v.c)} g KH · ${de1(v.fib)} g Ballastst. · ${de1(v.salt)} g Salz`;
  document.querySelectorAll('[data-action="e-portion"]').forEach(b => b.classList.toggle('on', +b.dataset.g === s.grams));
}

function reviewRows() {
  return eu.sheet.items.map((it, i) => {
    if (!it.per100) return `<div class="rv-row bad">
      <button class="rv-name link" data-action="e-rv-find" data-i="${i}">„${esc(it.text)}“<span>nicht erkannt, antippen zum Auswählen</span></button>
      <button class="icon" data-action="e-rv-del" data-i="${i}" aria-label="Entfernen">✕</button></div>`;
    const v = valuesOf(it);
    return `<div class="rv-row">
      <button class="rv-name" data-action="e-rv-find" data-i="${i}">${esc(it.name)}<span>${de(v.kcal)} kcal · ${de1(v.p)} g E</span></button>
      <label class="rv-g"><input inputmode="decimal" data-rv="${i}" value="${it.grams}"><span>g</span></label>
      <button class="icon" data-action="e-rv-del" data-i="${i}" aria-label="Entfernen">✕</button>
    </div>`;
  }).join('');
}

function renderSheet() {
  const el = $('#esheet');
  document.body.classList.toggle('sheet-open', !!eu.sheet);
  if (!eu.sheet) { el.innerHTML = ''; return; }
  const s = eu.sheet;
  const head = (title) => `<div class="backdrop" data-action="e-close"></div>
    <div class="sheet" role="dialog" aria-label="${esc(title)}">
      <div class="sheet-head"><strong>${esc(title)}</strong><button class="back" data-action="e-close">Schließen</button></div>`;
  let body = '';
  if (s.mode === 'search') {
    body = head(s.reviewIdx != null ? 'Lebensmittel auswählen' : 'Lebensmittel suchen') +
      (s.reviewIdx != null ? '' : mealChips()) +
      `<input id="e-q" type="search" placeholder="z. B. Hüttenkäse, Brot, Kantine" autocomplete="off" autocorrect="off" value="${esc(s.q || '')}">
      <div class="pick-list" id="e-list"></div></div>`;
  } else if (s.mode === 'amount') {
    const f = s.food;
    body = head(s.editId ? 'Eintrag ändern' : f?.name || s.name) +
      `<div class="sheet-body">
        ${s.editId || s.reviewIdx != null ? '' : mealChips()}
        ${s.editId ? `<p class="sub">${esc(s.name)} · ${esc(mealName(nstate.entries[s.editId]?.meal))}</p>` : ''}
        ${f ? `<div class="portions">${f.portions.map(([l, gr]) => `<button class="chip" data-action="e-portion" data-g="${gr}">${esc(l)} <span>${gr} g</span></button>`).join('')}</div>` : ''}
        <div class="amount-row">
          ${[0.5, 1, 1.5, 2, 3].map(m => `<button class="chip" data-action="e-mult" data-m="${m}">${m === 0.5 ? '½' : m === 1.5 ? '1½' : m}×</button>`).join('')}
        </div>
        <label class="block">Menge in Gramm (Getränke in ml)<input id="e-grams" inputmode="decimal" value="${s.grams}"></label>
        <p class="sub" id="e-prev"></p>
        ${s.editId ? `<label class="block">Mahlzeit</label>${MEALS.map(m => `<button class="chip ${s.meal === m.id ? 'on' : ''}" data-action="e-edit-meal" data-meal="${m.id}">${m.name}</button>`).join(' ')}` : ''}
        <button class="btn wide primary" data-action="e-amount-ok">${s.editId ? 'Speichern' : s.reviewIdx != null ? 'Übernehmen' : `Zu ${esc(mealName(curMeal()))} hinzufügen`}</button>
        ${s.editId ? '<button class="btn wide danger" data-action="e-entry-del">Eintrag löschen</button>' : ''}
      </div></div>`;
  } else if (s.mode === 'text') {
    const sr = window.SpeechRecognition || window.webkitSpeechRecognition;
    body = head('Sprechen oder tippen') + mealChips() +
      `<div class="sheet-body">
        <p class="sub">Sag einfach, was du gegessen hast, mit Mengen, z. B. „2 Scheiben Vollkornbrot mit Aufstrich, 125 g Hüttenkäse und eine Halbe Bier“.
        ${sr ? 'Tippe auf 🎙️ und sprich.' : ''} Oder tippe ins Feld und dann unten links auf der Tastatur auf das Mikrofon 🎙️ (iPhone-Diktierfunktion).</p>
        <textarea id="e-text" rows="4" placeholder="Was hast du gegessen?">${esc(eu.text)}</textarea>
        <div class="row">
          ${sr ? `<button class="btn ${s.listening ? 'primary' : ''}" data-action="e-listen">${s.listening ? '⏹ Stopp' : '🎙️ Sprechen'}</button>` : ''}
          <button class="btn primary" data-action="e-parse">${nstate.apiKey ? 'Erkennen (KI)' : 'Erkennen'}</button>
          ${nstate.apiKey ? '<button class="btn ghost" data-action="e-parse" data-local="1">ohne KI</button>' : ''}
        </div>
      </div></div>`;
  } else if (s.mode === 'review') {
    const total = sum(s.items.filter(i => i.per100));
    body = head(s.src === 'foto' ? 'Foto erkannt' : 'Erkannt') + mealChips() +
      `<div class="sheet-body">
        ${s.img ? `<img class="rv-img" src="data:image/jpeg;base64,${s.img}" alt="">` : ''}
        ${s.hint ? `<p class="sub">${esc(s.hint)}</p>` : ''}
        <p class="sub">Mengen prüfen und anpassen, falsche Einträge antippen zum Ersetzen.</p>
        <div id="e-rv">${reviewRows()}</div>
        <p class="sub" id="e-rv-sum"><strong>${de(total.kcal)} kcal</strong> · ${de1(total.p)} g Eiweiß</p>
        <button class="btn wide" data-action="e-rv-add">+ Weiteres Lebensmittel</button>
        <button class="btn wide primary" data-action="e-rv-ok">Alles zu ${esc(mealName(curMeal()))} eintragen</button>
      </div></div>`;
  } else if (s.mode === 'templates') {
    const foods = allFoods();
    body = head('Vorlagen') + mealChips() +
      `<div class="pick-list">${nstate.conf.templates.map(t => {
        const items = t.items.map(([id, gr]) => ({ per100: foods.find(f => f.id === id)?.per100, grams: gr }));
        const s2 = sum(items);
        const names = t.items.map(([id]) => foods.find(f => f.id === id)?.name.split(/[ ,(/]/)[0]).filter(Boolean).join(', ');
        return `<div class="tpl-row">
          <button class="pick-item" data-action="e-tpl" data-id="${esc(t.id)}"><span><strong>${esc(t.name)}</strong><br><span>${de(s2.kcal)} kcal · ${de(s2.p)} g Eiweiß · ${esc(names)}</span></span></button>
          <button class="icon" data-action="e-tpl-del" data-id="${esc(t.id)}" aria-label="Vorlage löschen">✕</button>
        </div>`;
      }).join('') || '<p class="empty">Noch keine Vorlagen.</p>'}
      <p class="sub">Eigene Vorlage: Mahlzeit eintragen, dann in der Tagesansicht auf „☆ Als Vorlage“ tippen.</p></div></div>`;
  } else if (s.mode === 'custom') {
    const f = (k, l, v = '') => `<label>${l}<input inputmode="decimal" id="cf-${k}" value="${v}"></label>`;
    body = head('Eigenes Lebensmittel') +
      `<div class="sheet-body">
        <label class="block">Name<input id="cf-name" value="${esc(s.name || '')}"></label>
        <p class="sub">Nährwerte je 100 g von der Packung:</p>
        <div class="grid">${f('kcal', 'kcal')}${f('p', 'Eiweiß g')}${f('f', 'Fett g')}${f('c', 'Kohlenh. g')}${f('fib', 'Ballastst. g')}${f('salt', 'Salz g')}</div>
        <div class="grid two"><label>Portion<input id="cf-pl" value="1 Portion"></label>${f('pg', 'Gramm', '100')}</div>
        <button class="btn wide primary" data-action="e-custom-save">Speichern</button>
      </div></div>`;
  } else if (s.mode === 'busy') {
    body = `<div class="backdrop"></div><div class="sheet choice"><div class="busy"><div class="spinner"></div><p>${esc(s.text)}</p></div></div>`;
  } else if (s.mode === 'nokey') {
    body = head('Foto-Erkennung einrichten') +
      `<div class="sheet-body"><p>Für Fotos braucht die App einen Claude-API-Schlüssel (KI). Ohne Schlüssel funktionieren Suchen, Vorlagen und Sprechen trotzdem.</p>
      <p class="sub">Einrichtung: Einstellungen › „KI für Foto und Sprache“. Die genaue Anleitung steht im Chat mit deinem Coach.</p>
      <button class="btn wide primary" data-action="e-to-settings">Zu den Einstellungen</button></div></div>`;
  }
  el.innerHTML = body;
  if (s.mode === 'search') { renderFoodList(); }
  if (s.mode === 'amount') amountPreview();
}

// Liste von erkannten Positionen in Review-Einträge umwandeln
function fromKi(res) {
  const foods = allFoods();
  return (res.items || []).filter(i => i.grams > 0).map(i => {
    const f = i.food_id && foods.find(x => x.id === i.food_id);
    if (f) return { name: f.name, food: f.id, grams: Math.round(i.grams), per100: f.per100, cat: f.cat };
    const k = 100 / i.grams;
    return {
      name: i.name, food: null, grams: Math.round(i.grams), cat: i.category,
      per100: { kcal: i.kcal * k, p: i.protein * k, f: i.fat * k, c: i.carbs * k, fib: i.fiber * k, salt: i.salt * k, alc: i.alcohol * k },
    };
  });
}
function fromLocal(list) {
  return list.map(x => x.food
    ? { name: x.food.name, food: x.food.id, grams: x.grams, per100: x.food.per100, cat: x.food.cat }
    : { text: x.text, name: x.text, food: null, grams: 0, per100: null });
}

async function runKi(promise, src, img) {
  openSheet({ mode: 'busy', text: src === 'foto' ? 'Die KI schaut sich dein Foto an … (ca. 10–30 Sekunden)' : 'Die KI erkennt deine Angaben …' });
  try {
    const res = await promise;
    const items = fromKi(res);
    if (!items.length) { closeSheet(); ctx.toast('Nichts erkannt. Bitte nochmal versuchen.', 4000); return; }
    openSheet({ mode: 'review', items, src, hint: res.hinweis, img });
  } catch (e) {
    closeSheet();
    ctx.toast(e.message, 6000);
  }
}

function commitItems(items, src) {
  const meal = curMeal();
  let n = 0;
  for (const it of items) {
    if (!it.per100 || !(it.grams > 0)) continue;
    addEntry({ date: eu.date, meal, name: it.name, food: it.food, grams: it.grams, per100: it.per100, cat: it.cat, src });
    n++;
  }
  return n;
}

function after(msg) {
  closeSheet();
  ctx.render();
  if (msg) ctx.toast(msg);
  ctx.trySync();
}

// ---------- Aktionen ----------
let recog = null;
export const essenActions = {
  'e-day': el => { const n = +el.dataset.n; eu.date = n === 0 ? today() : shiftDate(eu.date, n); if (eu.date > today()) eu.date = today(); eu.meal = null; ctx.render(); },
  'e-goto': el => { eu.date = el.dataset.d; eu.meal = null; ctx.render(); },
  'e-type': el => { setDay(eu.date, { type: el.dataset.t }); ctx.render(); ctx.trySync(); },
  'e-open': el => {
    if (el.dataset.meal) eu.meal = el.dataset.meal;
    openSheet({ mode: el.dataset.m });
    if (el.dataset.m === 'text') setTimeout(() => $('#e-text')?.focus(), 50);
  },
  'e-close': () => {
    if (recog) { try { recog.stop(); } catch {} }
    // Aus der Auswahl für einen Review-Eintrag zurück zur Liste
    if (eu.stash && eu.sheet?.reviewIdx != null) {
      const st = eu.stash; eu.stash = null;
      st.items = st.items.filter(i => i.per100 || i.text);
      openSheet(st); return;
    }
    closeSheet();
  },
  'e-meal': el => { eu.meal = el.dataset.meal; renderSheet(); },
  'e-food': el => {
    const f = foodById(el.dataset.id);
    const prev = eu.sheet;
    openSheet({ mode: 'amount', food: f, name: f.name, per100: f.per100, grams: f.portions[0]?.[1] || 100, base: f.portions[0]?.[1] || 100, reviewIdx: prev?.reviewIdx });
  },
  'e-portion': el => { eu.sheet.grams = eu.sheet.base = +el.dataset.g; $('#e-grams').value = eu.sheet.grams; amountPreview(); },
  'e-mult': el => { eu.sheet.grams = Math.round(eu.sheet.base * +el.dataset.m); $('#e-grams').value = eu.sheet.grams; amountPreview(); },
  'e-edit-meal': el => { eu.sheet.meal = el.dataset.meal; document.querySelectorAll('[data-action="e-edit-meal"]').forEach(b => b.classList.toggle('on', b === el)); },
  'e-amount-ok': () => {
    const s = eu.sheet;
    if (!(s.grams > 0)) { ctx.toast('Bitte eine Menge eingeben'); return; }
    if (s.editId) { updateEntry(s.editId, { grams: Math.round(s.grams), meal: s.meal }); after('Gespeichert'); return; }
    if (s.reviewIdx != null && eu.stash) {
      const f = s.food;
      eu.stash.items[s.reviewIdx] = { name: f.name, food: f.id, grams: Math.round(s.grams), per100: f.per100, cat: f.cat };
      const st = eu.stash; eu.stash = null; openSheet(st); return;
    }
    const f = s.food;
    addEntry({ date: eu.date, meal: curMeal(), name: f.name, food: f.id, grams: s.grams, per100: f.per100, cat: f.cat, src: 'liste' });
    after(`${f.name} eingetragen`);
  },
  'e-edit': el => {
    const e = nstate.entries[el.dataset.id];
    const f = e.food ? foodById(e.food) : null;
    openSheet({ mode: 'amount', editId: e.id, food: f, name: e.name, per100: e.per100, grams: e.grams, base: e.grams, meal: e.meal });
  },
  'e-entry-del': () => { deleteEntry(eu.sheet.editId); after('Eintrag gelöscht'); },
  'e-listen': () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (eu.sheet.listening && recog) { recog.stop(); return; }
    try {
      recog = new SR();
      recog.lang = 'de-DE'; recog.interimResults = true; recog.continuous = true;
      const start = eu.text ? eu.text.trim() + ', ' : '';
      recog.onresult = ev => {
        let txt = '';
        for (const r of ev.results) txt += r[0].transcript;
        eu.text = start + txt;
        const ta = $('#e-text'); if (ta) ta.value = eu.text;
      };
      recog.onend = () => { if (eu.sheet?.mode === 'text') { eu.sheet.listening = false; renderSheet(); } recog = null; };
      recog.onerror = ev => { ctx.toast(ev.error === 'not-allowed' ? 'Mikrofon nicht erlaubt. Nutze das Mikrofon der Tastatur.' : 'Spracherkennung nicht verfügbar, nutze das Mikrofon der Tastatur.', 5000); };
      recog.start();
      eu.sheet.listening = true; renderSheet();
    } catch { ctx.toast('Spracherkennung nicht verfügbar, nutze das Mikrofon der Tastatur.', 5000); }
  },
  'e-parse': el => {
    if (recog) { try { recog.stop(); } catch {} }
    const text = ($('#e-text')?.value || eu.text).trim();
    if (!text) { ctx.toast('Erst etwas sprechen oder eintippen'); return; }
    eu.text = text;
    if (nstate.apiKey && !el.dataset.local && navigator.onLine) {
      runKi(estimateText(nstate.apiKey, allFoods(), text), 'text').then(() => { if (eu.sheet?.mode === 'review') eu.text = ''; });
      return;
    }
    const items = fromLocal(parseText(text, allFoods()));
    if (!items.length) { ctx.toast('Nichts erkannt'); return; }
    eu.text = '';
    openSheet({ mode: 'review', items, src: 'text', hint: nstate.apiKey ? '' : 'Ohne KI erkannt: bitte Mengen kurz prüfen.' });
  },
  'e-rv-del': el => { eu.sheet.items.splice(+el.dataset.i, 1); renderSheet(); },
  'e-rv-find': el => {
    const it = eu.sheet.items[+el.dataset.i];
    eu.stash = eu.sheet;
    eu.sheet = { mode: 'search', q: it.text || it.name.split(/[ ,(]/)[0], reviewIdx: +el.dataset.i };
    renderSheet();
  },
  'e-rv-add': () => {
    eu.sheet.items.push({ text: '', name: '', per100: null, grams: 0 });
    eu.stash = eu.sheet;
    eu.sheet = { mode: 'search', q: '', reviewIdx: eu.stash.items.length - 1 };
    renderSheet();
  },
  'e-rv-ok': () => {
    const s = eu.sheet;
    const open = s.items.filter(i => !i.per100 && i.text).length;
    const n = commitItems(s.items, s.src);
    if (!n) { ctx.toast('Nichts zum Eintragen'); return; }
    after(`${n} Einträge gespeichert${open ? `, ${open} nicht erkannt` : ''}`);
  },
  'e-tpl': el => {
    const t = nstate.conf.templates.find(x => x.id === el.dataset.id);
    const foods = allFoods();
    const items = t.items.map(([id, gr]) => { const f = foods.find(x => x.id === id); return f && { name: f.name, food: f.id, grams: gr, per100: f.per100, cat: f.cat }; }).filter(Boolean);
    // Vorlage erst anzeigen, damit Mengen angepasst werden können
    openSheet({ mode: 'review', items, src: 'vorlage', hint: t.name });
  },
  'e-tpl-del': el => {
    const t = nstate.conf.templates.find(x => x.id === el.dataset.id);
    if (!confirm(`Vorlage „${t.name}“ löschen?`)) return;
    setConf({ templates: nstate.conf.templates.filter(x => x.id !== t.id) });
    renderSheet(); ctx.trySync();
  },
  'e-tpl-save': el => {
    const meal = el.dataset.meal;
    const ml = entriesOf(eu.date).filter(e => e.meal === meal);
    const name = prompt('Name der Vorlage:', `${mealName(meal)} ${new Date(eu.date + 'T12:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}`);
    if (!name) return;
    // Einträge ohne Datenbank-Bezug (z. B. von der KI) als eigene Lebensmittel sichern
    const foods = [...nstate.conf.foods];
    const items = ml.map(e => {
      if (e.food && foodById(e.food)) return [e.food, e.grams];
      const id = 'eigen-' + norm(e.name).replace(/ /g, '-').slice(0, 30);
      if (!foods.some(f => f.id === id)) foods.push({ id, name: e.name, cat: e.cat === 'sonstiges' ? 'eigen' : e.cat, per100: e.per100, portions: [['Portion', e.grams]], words: [] });
      return [id, e.grams];
    });
    setConf({ foods, templates: [...nstate.conf.templates, { id: 't-' + Date.now().toString(36), name, meal, items }] });
    ctx.toast('Vorlage gespeichert'); ctx.trySync();
  },
  'e-custom': () => { const q = $('#e-q')?.value.trim() || ''; const ri = eu.sheet?.reviewIdx; openSheet({ mode: 'custom', name: q, reviewIdx: ri }); },
  'e-custom-save': () => {
    const v = k => num($('#cf-' + k)?.value) ?? 0;
    const name = $('#cf-name').value.trim();
    if (!name) { ctx.toast('Bitte einen Namen eingeben'); return; }
    if (!v('kcal')) { ctx.toast('Bitte mindestens die kcal eintragen'); return; }
    const f = {
      id: 'eigen-' + Date.now().toString(36), name, cat: 'eigen',
      per100: { kcal: v('kcal'), p: v('p'), f: v('f'), c: v('c'), fib: v('fib'), salt: v('salt'), alc: 0 },
      portions: [[$('#cf-pl').value.trim() || 'Portion', v('pg') || 100]], words: [],
    };
    setConf({ foods: [...nstate.conf.foods, f] });
    ctx.trySync();
    openSheet({ mode: 'amount', food: f, name: f.name, per100: f.per100, grams: f.portions[0][1], base: f.portions[0][1], reviewIdx: eu.sheet.reviewIdx });
  },
  'e-ai-review': async () => {
    if (!nstate.apiKey) { openSheet({ mode: 'nokey' }); return; }
    const d = eu.date;
    const ev = evaluate(d, true);
    const g = goalsFor(d);
    const list = entriesOf(d);
    const lines = MEALS.map(m => {
      const ml = list.filter(e => e.meal === m.id);
      if (!ml.length) return `${m.name}: nichts eingetragen`;
      return `${m.name}: ` + ml.map(e => { const v = valuesOf(e); return `${e.name} ${e.grams} g (${r0(v.kcal)} kcal, ${de1(v.p)} g E)`; }).join('; ');
    }).join('\n');
    const t = ev.t;
    const summary = `Tag: ${fmtDay(d)} (${{ normal: 'Bürotag', training: 'Trainingstag', wander: 'Wandertag' }[g.type]})
Ziele: ${g.kcal} kcal, Eiweiß ${g.pMin}–${g.pMax} g (je Hauptmahlzeit ${g.pMeal}–40 g), Fett ${g.fMin}–${g.fMax} g, KH ${g.cMin}–${g.cMax} g, Ballaststoffe ≥ ${g.fib} g, Salz ≤ ${g.salt} g, Gemüse+Obst ≥ ${g.vegFruit} g.
Ist: ${r0(t.kcal)} kcal, Eiweiß ${r0(t.p)} g, Fett ${r0(t.f)} g, KH ${r0(t.c)} g, Ballaststoffe ${r0(t.fib)} g, Salz ${de1(t.salt)} g, Gemüse+Obst ${r0(t.vegFruit)} g, Alkohol ${r0(t.alc)} g.
Mahlzeiten:
${lines}
Gewohnheiten: morgens Haferflocken mit Miso und Eiweiß-Topping, mittags Kantine, abends Brot mit selbstgemachtem Bohnen-Tofu-Aufstrich und Hüttenkäse. Mittwochs 1–2 Bier. Training Di und Do nach der Arbeit.
Gib mir deine Auswertung und Tipps für morgen.`;
    eu.busy = true; ctx.render();
    try {
      const text = await dayReview(nstate.apiKey, summary);
      setDay(d, { ai: text.trim(), aiAt: Date.now() });
      ctx.trySync();
    } catch (e) { ctx.toast(e.message, 6000); }
    eu.busy = false; ctx.render();
  },
  'e-to-settings': () => { closeSheet(); ctx.goSettings(); },
  'e-goals-save': () => {
    const goals = { ...nstate.conf.goals };
    document.querySelectorAll('[data-goal]').forEach(i => { const v = num(i.value); if (v != null) goals[i.dataset.goal] = v; });
    setConf({ goals });
    ctx.toast('Ziele gespeichert'); ctx.trySync();
  },
  'e-key-save': async () => {
    const key = $('#e-key').value.trim();
    nstate.apiKey = key; npersist('apiKey');
    if (!key) { ctx.toast('Schlüssel entfernt'); ctx.render(); return; }
    ctx.toast('Teste die Verbindung …', 8000);
    try {
      const r = await estimateText(key, allFoods().slice(0, 5), '1 Apfel');
      ctx.toast(r.items?.length ? 'KI verbunden ✓' : 'Verbunden, aber leere Antwort', 4000);
    } catch (e) { ctx.toast(e.message, 7000); }
    ctx.render();
  },
  'e-key-del': () => { nstate.apiKey = ''; npersist('apiKey'); ctx.toast('Schlüssel entfernt'); ctx.render(); },
};

// ---------- Eingaben ----------
export function essenInput(e) {
  const t = e.target;
  if (t.id === 'e-q') { if (eu.sheet) eu.sheet.q = t.value; renderFoodList(); return true; }
  if (t.id === 'e-grams') { eu.sheet.grams = num(t.value) ?? 0; amountPreview(); return true; }
  if (t.id === 'e-text') { eu.text = t.value; return true; }
  if (t.dataset.rv != null) {
    const it = eu.sheet.items[+t.dataset.rv];
    it.grams = num(t.value) ?? 0;
    const row = t.closest('.rv-row'), v = valuesOf(it);
    row.querySelector('.rv-name span').textContent = `${de(v.kcal)} kcal · ${de1(v.p)} g E`;
    const total = sum(eu.sheet.items.filter(i => i.per100));
    $('#e-rv-sum').innerHTML = `<strong>${de(total.kcal)} kcal</strong> · ${de1(total.p)} g Eiweiß`;
    return true;
  }
  return false;
}

export async function essenChange(e) {
  if (e.target.id !== 'e-photo') return false;
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return true;
  if (!nstate.apiKey) { openSheet({ mode: 'nokey' }); return true; }
  if (!navigator.onLine) { ctx.toast('Für Fotos braucht es Internet'); return true; }
  try {
    const img = await shrinkImage(file);
    const note = '';
    await runKi(estimatePhoto(nstate.apiKey, allFoods(), img, note), 'foto', img);
  } catch (err) { ctx.toast(err.message, 5000); }
  return true;
}

export const essenSheetOpen = () => !!eu.sheet;

// ---------- Verlauf: letzte 30 Tage ----------
export function viewVerlauf() {
  const days = lastDays(today(), 30).reverse().filter(x => x.n);
  if (!days.length) return '<h1>Verlauf</h1><p class="empty">Noch keine Mahlzeiten eingetragen.</p>';
  const g = nstate.conf.goals;
  const avg = k => days.reduce((s, x) => s + x[k], 0) / days.length;
  return `
    <h1>Verlauf</h1>
    <p class="sub">${days.length} ${days.length === 1 ? "Tag" : "Tage"} mit Einträgen in den letzten 30 Tagen</p>
    <section class="ex">
      <h2>Durchschnitt</h2>
      <div class="avg-grid">
        <div><strong>${de(avg('kcal'))}</strong><span>kcal</span></div>
        <div><strong>${de(avg('p'))} g</strong><span>Eiweiß</span></div>
        <div><strong>${de1(avg('salt'))} g</strong><span>Salz</span></div>
        <div><strong>${de(avg('fib'))} g</strong><span>Ballastst.</span></div>
      </div>
    </section>
    ${weekStrip(today())}
    <div class="list">
      ${days.map(x => {
        const pOk = x.p >= g.pMin, kOk = Math.abs(x.kcal - x.goal) <= g.kcalTol + 150;
        return `<button class="list-item" data-action="e-goto" data-d="${x.date}">
          <strong>${esc(fmtDay(x.date))}</strong>
          <span><span class="${kOk ? 'okc' : 'warn'}">${de(x.kcal)} kcal</span> · <span class="${pOk ? 'okc' : 'warn'}">${de(x.p)} g Eiweiß</span> · ${de1(x.salt)} g Salz</span>
        </button>`;
      }).join('')}
    </div>`;
}
