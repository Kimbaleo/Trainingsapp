// Ausdauertraining: Einheiten-Vorlagen und Wochenplanung.
// Die Planung schaut, wann Krafttraining war bzw. ansteht, und schlägt passende Ausdauertage vor.
// Konfiguration liegt in plans.json unter "cardio" (Fallback: DEFAULT_CARDIO).

export const DEFAULT_CARDIO = {
  perWeek: 2,              // Ausdauer-Einheiten pro Woche (Bergtour zählt mit)
  intervalsPerWeek: 1,     // höchstens so viele Intervall-Einheiten pro Woche
  strengthDays: [2, 4],    // geplante Krafttage, 0 = So, 1 = Mo, … 6 = Sa
  strengthPerWeek: 2,
  hr: '115–130',           // Pulsbereich locker (Zone 2)
  hrHard: '145–155',       // Pulsbereich in den harten Intervall-Minuten
  sessions: [
    {
      id: 'LB', name: 'Laufband bergauf', device: 'Laufband', intensity: 'locker',
      start: 35, max: 45, step: 5, fields: ['speed', 'incline', 'hr'],
      how: [
        '5 Min. einlaufen: 5 km/h, 2 % Steigung',
        'Dann 5–5,5 km/h bei 8–12 % Steigung',
        'Nicht an den Griffen festhalten, aufrecht gehen',
        'Zum Schluss 3 Min. flach auslaufen',
      ],
    },
    {
      id: 'CT', name: 'Crosstrainer locker', device: 'Crosstrainer', intensity: 'locker',
      start: 30, max: 45, step: 5, fields: ['level', 'km', 'hr'],
      how: [
        '5 Min. ruhig einrollen',
        'Widerstand so wählen, dass der Puls bei 115–130 liegt',
        'Arme aktiv mitziehen und drücken',
        'Gleichmäßiges Tempo, du kannst noch ganze Sätze sprechen',
      ],
    },
    {
      id: 'MIX', name: 'Laufband + AMT', device: 'Laufband + AMT', intensity: 'locker',
      start: 35, max: 45, step: 5, fields: ['incline', 'level', 'hr'],
      how: [
        'Ca. 20 Min. Laufband: 5–5,5 km/h bei 8–12 % Steigung',
        'Danach 15–20 Min. AMT, Widerstand für Puls 115–130',
        'Gut für Abwechslung, Arme arbeiten auf dem AMT mit',
      ],
    },
    {
      id: 'ST', name: 'Stepper (PowerMill)', device: 'Stepper', intensity: 'locker',
      start: 12, max: 20, step: 2, fields: ['level', 'hr'],
      how: [
        'Stufe 4–6, ganzer Fuß auf die Stufe',
        'Aufrecht stehen, Hände nur leicht auflegen',
        'Anstrengender als es aussieht: Puls im Blick behalten',
        'Danach 15–20 Min. Laufband oder Crosstrainer, damit du auf 30+ Min. kommst',
      ],
    },
    {
      id: 'INT', name: 'Intervalle (Crosstrainer oder AMT)', device: 'Crosstrainer', intensity: 'intervall',
      start: 30, max: 30, step: 0, fields: ['level', 'hr'],
      phases: [
        { label: 'Aufwärmen', min: 10, hard: false },
        ...Array.from({ length: 6 }, (_, i) => [
          { label: `Intervall ${i + 1} von 6: zügig und schwer`, min: 1, hard: true },
          { label: `Erholung ${i + 1} von 6: locker`, min: 2, hard: false },
        ]).flat(),
        { label: 'Auslaufen', min: 5, hard: false },
      ],
      how: [
        '10 Min. locker aufwärmen',
        '6 × (1 Min. zügig und schwer, 2 Min. locker)',
        'Hart heißt: Puls 145–155, nur noch einzelne Wörter möglich',
        '5 Min. locker auslaufen',
      ],
    },
  ],
  tips: [
    'Locker heißt: Puls ca. 115–130, du schwitzt, kannst aber noch ganze Sätze sprechen',
    'Erst die Dauer steigern (alle 1–2 Wochen +5 Min.), danach Steigung oder Stufe',
    'Keine harte Einheit am Tag vor Tag A oder B, damit die Beine frisch bleiben',
    'Nach einer langen Bergtour reicht in der Woche danach eine Einheit',
  ],
};

export const BERG = { id: 'BERG', name: 'Bergtour', device: 'Bergtour', intensity: 'berg', fields: ['hm', 'km'] };
export const DEVICES = ['Laufband', 'Crosstrainer', 'AMT', 'Stepper', 'Laufband + AMT', 'Rad', 'Rudergerät', 'Bergtour', 'Sonstiges'];
export const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const WEEKDAYS_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

export function cardioConfig(plans) {
  const c = plans?.cardio || {};
  return { ...DEFAULT_CARDIO, ...c, sessions: c.sessions?.length ? c.sessions : DEFAULT_CARDIO.sessions, tips: c.tips || DEFAULT_CARDIO.tips };
}

export const isCardio = w => w.kind === 'cardio';
export const sessionById = (cfg, id) => id === 'BERG' ? BERG : cfg.sessions.find(s => s.id === id);

// ---------- Datum ----------
const pad = n => String(n).padStart(2, '0');
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
const mondayOf = k => { const d = parseDay(k); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d); };
const dow = k => parseDay(k).getDay();
const diffDays = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);

// Welcher Kraft-Plan als Nächstes dran ist: A und B im Wechsel (Kurz 1 zählt als A, Kurz 2 als B).
const AB = { A: 'A', K1: 'A', B: 'B', K2: 'B' };
export function nextStrengthPlan(workouts, plans) {
  const last = workouts.find(w => !isCardio(w) && AB[w.plan]);
  const id = last ? (AB[last.plan] === 'A' ? 'B' : 'A') : 'A';
  const p = (plans?.plans || []).find(x => x.id === id);
  return { id, name: p ? p.name : `Tag ${id}` };
}

// Kurze Beschreibung einer Ausdauer-Einheit für Verlauf und Liste.
export function cardioSummary(c) {
  if (!c) return '';
  const parts = [];
  if (c.min) parts.push(`${c.min} Min.`);
  if (c.speed) parts.push(`${String(c.speed).replace('.', ',')} km/h`);
  if (c.incline) parts.push(`${String(c.incline).replace('.', ',')} %`);
  if (c.level) parts.push(`Stufe ${c.level}`);
  if (c.hm) parts.push(`${c.hm} Hm`);
  if (c.km) parts.push(`${String(c.km).replace('.', ',')} km`);
  if (c.hr) parts.push(`Puls ${c.hr}`);
  return parts.join(' · ');
}

// Vorschlag für die Dauer: letztes Mal + Schritt (bis zum Maximum), außer es war hart.
export function suggestMinutes(session, workouts) {
  const last = workouts.find(w => isCardio(w) && w.cardio?.session === session.id && w.cardio.min);
  if (!last) return { min: session.start, text: `Start mit ${session.start} Min.` };
  const lm = last.cardio.min;
  if (last.cardio.feel === 'hart' || !session.step) return { min: Math.min(lm, session.max ?? lm), text: `Letztes Mal ${lm} Min.${last.cardio.feel === 'hart' ? ' (hart): Dauer halten' : ''}` };
  const min = Math.min(session.max, Math.max(session.start, lm + session.step));
  return { min, text: min > lm ? `Letztes Mal ${lm} Min.: heute ${min} Min.` : `Letztes Mal ${lm} Min., Maximum erreicht: jetzt Steigung oder Stufe etwas erhöhen` };
}

// ---------- Wochenplanung ----------
// Liefert für heute und die nächsten 6 Tage einen Vorschlag:
// { day, type: 'kraft'|'kraft-done'|'cardio'|'cardio-done'|'berg-done'|'frei', intensity, session, plan, reason }
export function planWeek(workouts, plans, todayKey = dayKey(new Date())) {
  const cfg = cardioConfig(plans);
  const byDay = new Map();
  for (const w of workouts) {
    const k = w.start.slice(0, 10);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(w);
  }
  const strengthOn = k => (byDay.get(k) || []).find(w => !isCardio(w));
  const cardioOn = k => (byDay.get(k) || []).find(w => isCardio(w));

  const days = Array.from({ length: 7 }, (_, i) => ({ day: addDays(todayKey, i), type: null }));
  const at = k => days.find(d => d.day === k);
  const today = days[0];

  // Heute schon etwas gemacht?
  const sToday = strengthOn(todayKey), cToday = cardioOn(todayKey);
  if (sToday) Object.assign(today, { type: 'kraft-done', plan: { id: sToday.plan, name: sToday.name } });
  else if (cToday) Object.assign(today, { type: cToday.cardio?.session === 'BERG' ? 'berg-done' : 'cardio-done', done: cToday });

  // Kraft: geplante Tage plus Nachholen, falls in einer Woche zu wenig.
  const isStrength = k => !!strengthOn(k) || ['kraft', 'kraft-done'].includes(at(k)?.type);
  let next = nextStrengthPlan(workouts, plans);
  const alternate = p => { const id = p.id === 'A' ? 'B' : 'A'; const q = (plans?.plans || []).find(x => x.id === id); return { id, name: q ? q.name : `Tag ${id}` }; };
  const weeks = [...new Set(days.map(d => mondayOf(d.day)))];
  for (const wk of weeks) {
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
    const doneCount = weekDays.filter(k => k < todayKey && strengthOn(k)).length + (sToday && mondayOf(todayKey) === wk ? 1 : 0);
    let need = cfg.strengthPerWeek - doneCount;
    // Reguläre Krafttage
    for (const k of weekDays) {
      const d = at(k);
      if (need <= 0 || !d || d.type || !cfg.strengthDays.includes(dow(k))) continue;
      if (isStrength(addDays(k, -1))) continue; // nie zwei Krafttage hintereinander
      Object.assign(d, { type: 'kraft', plan: next, reason: 'Geplanter Krafttag' });
      next = alternate(next); need--;
    }
    // Nachholen auf einem freien Tag ohne Kraft davor/danach
    for (const k of weekDays) {
      const d = at(k);
      if (need <= 0 || !d || d.type) continue;
      if (k === todayKey && cToday) continue;
      if (isStrength(addDays(k, -1)) || isStrength(addDays(k, 1))) continue;
      // Ein regulärer Krafttag später in dieser Woche kommt sowieso
      Object.assign(d, { type: 'kraft', plan: next, catchUp: true, reason: 'Diese Woche fehlt noch ein Krafttraining' });
      next = alternate(next); need--;
    }
  }

  // Ausdauer: Ziel pro Woche, gleichmäßig verteilt
  const cardioDays = new Set([...byDay.keys()].filter(k => k < todayKey && cardioOn(k)));
  if (cToday) cardioDays.add(todayKey);
  const longTour = wk => [...byDay.entries()].some(([k, ws]) => {
    const from = addDays(wk, -2); // Sa/So vor dieser Woche zählen mit
    return k >= from && k < addDays(wk, 7) && ws.some(w => w.cardio?.session === 'BERG' && (w.cardio.min || w.durationMin || 0) >= 180);
  });
  for (const wk of weeks) {
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(wk, i));
    const target = Math.max(1, cfg.perWeek - (longTour(wk) ? 1 : 0));
    let need = target - weekDays.filter(k => cardioDays.has(k)).length;
    const cand = weekDays.filter(k => { const d = at(k); return d && !d.type; });
    while (need > 0 && cand.length) {
      const score = k => {
        const dists = [...cardioDays].map(c => Math.abs(diffDays(c, k)));
        const spread = dists.length ? Math.min(3, ...dists) : 3;
        const weekday = [0, 6].includes(dow(k)) ? 0 : 0.6; // am Wochenende oft Bergtour
        const soon = -diffDays(todayKey, k) * 0.05;
        return spread * 2 + weekday + soon;
      };
      cand.sort((a, b) => score(b) - score(a));
      const k = cand.shift();
      cardioDays.add(k);
      Object.assign(at(k), { type: 'cardio', intensity: 'locker' });
      need--;
    }
    // Intervalle: höchstens 1 pro Woche, nur ohne Kraft am Tag davor und danach
    const intDone = weekDays.some(k => k < todayKey && cardioOn(k)?.cardio?.intensity === 'intervall');
    if (!intDone && cfg.intervalsPerWeek > 0) {
      const ok = weekDays.filter(k => at(k)?.type === 'cardio' && !isStrength(addDays(k, -1)) && !isStrength(addDays(k, 1))
        && cardioOn(addDays(k, -1))?.cardio?.session !== 'BERG');
      if (ok.length) at(ok.at(-1)).intensity = 'intervall';
    }
  }

  // Einheit und Begründung je Ausdauertag
  const used = new Map();
  for (const w of workouts) if (isCardio(w) && !used.has(w.cardio?.session)) used.set(w.cardio?.session, w.start);
  const locker = cfg.sessions.filter(s => s.intensity === 'locker');
  let rot = 0;
  for (const d of days) {
    const before = isStrength(addDays(d.day, 1)), after = isStrength(addDays(d.day, -1));
    const nextPlan = before ? (at(addDays(d.day, 1))?.plan || null) : null;
    if (d.type === 'cardio') {
      if (d.intensity === 'intervall') {
        d.session = cfg.sessions.find(s => s.intensity === 'intervall');
        d.reason = 'Kein Krafttraining am Tag davor und danach: guter Tag für Intervalle';
      } else {
        // Vor einem Krafttag keinen Stepper, damit die Beine frisch bleiben. Sonst das am längsten nicht genutzte Gerät.
        const pool = locker.filter(s => !(before && s.id === 'ST'));
        const sorted = [...pool].sort((a, b) => (used.get(a.id) || '').localeCompare(used.get(b.id) || ''));
        d.session = sorted[rot++ % sorted.length] || locker[0];
        d.reason = before ? `Morgen ${nextPlan?.name || 'Krafttraining'}: nur locker, damit die Beine frisch bleiben`
          : after ? 'Gestern Krafttraining: lockere Einheit hilft bei der Erholung'
          : 'Lockere Einheit im Pulsbereich ' + cfg.hr;
      }
    } else if (!d.type) {
      d.type = 'frei';
      d.reason = [0, 6].includes(dow(d.day)) ? 'Bergtour oder Ruhetag. Eine Bergtour zählt als Ausdauer.' : 'Ruhetag';
    } else if (d.type === 'kraft-done') d.reason = 'Krafttraining heute erledigt. Ausdauer heute nicht nötig.';
    else if (d.type === 'cardio-done' || d.type === 'berg-done') d.reason = 'Ausdauer heute erledigt';
  }
  const wk = mondayOf(todayKey);
  const weekTarget = Math.max(1, cfg.perWeek - (longTour(wk) ? 1 : 0));
  const weekDone = Array.from({ length: 7 }, (_, i) => addDays(wk, i)).filter(k => k <= todayKey && cardioOn(k)).length;
  return { days, cfg, weekTarget, weekDone, longTour: longTour(wk) };
}
