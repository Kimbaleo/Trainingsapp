// Ernährungs-App: Rahmen (Reiter, Abgleich mit GitHub, Einstellungen).
import { GitHubStore } from './github.js';
import { syncNutrition, nPendingCount, exportNutrition } from './nutrition.js';
import { initEssen, viewEssen, viewVerlauf, viewNutritionSettings, essenActions, essenInput, essenChange } from './essen.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'ernaehrung.v1.';
const load = (k, f) => { try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : f; } catch { return f; } };
const save = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} };

// GitHub-Verbindung: eigene Einstellungen, sonst die der Trainings-App übernehmen (gleiche Adresse in Safari)
let settings = load('settings', null);
if (!settings) {
  try { settings = JSON.parse(localStorage.getItem('trainingsapp.v1.settings')); } catch {}
  settings = settings?.token ? settings : { owner: 'Kimbaleo', repo: 'Trainingsdaten', branch: 'main', token: '' };
}
let meta = load('meta', { lastSync: null, lastError: null });
const store = () => new GitHubStore(settings);

const ui = { tab: load('tab', 'heute'), toast: null };

function toast(msg, ms = 2500) {
  ui.toast = msg;
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), ms);
}

// ---------- Abgleich ----------
let syncing = null;
async function trySync(manual = false) {
  if (!store().configured) { if (manual) toast('Erst GitHub in den Einstellungen verbinden'); renderHeader(); return; }
  if (!navigator.onLine) { if (manual) toast('Offline, wird später übertragen'); renderHeader(); return; }
  if (syncing) return syncing;
  renderHeader(true);
  syncing = (async () => {
    try {
      await syncNutrition(store());
      meta = { lastSync: Date.now(), lastError: null };
      if (manual) toast('Mit GitHub abgeglichen');
    } catch (e) {
      meta.lastError = e.message;
      toast('Sync fehlgeschlagen: ' + e.message, 5000);
    } finally {
      save('meta', meta); syncing = null;
    }
    render();
  })();
  return syncing;
}

function renderHeader(busy = false) {
  const n = nPendingCount();
  let label, cls;
  if (!store().configured) { label = 'lokal'; cls = 'muted'; }
  else if (busy) { label = 'synchronisiere …'; cls = 'muted'; }
  else if (meta.lastError) { label = 'Sync-Fehler'; cls = 'warn'; }
  else if (n) { label = `${n} ausstehend`; cls = 'warn'; }
  else { label = 'synchronisiert'; cls = 'ok'; }
  $('#sync').className = 'sync ' + cls;
  $('#sync').textContent = label;
}

// ---------- Ansichten ----------
function viewSettings() {
  const s = settings;
  return `
    <h1>Einstellungen</h1>
    <section class="ex">
      <h2>GitHub-Daten-Repo</h2>
      <p class="sub">Deine Mahlzeiten werden im privaten Repo gespeichert, wie die Trainings. Es ist derselbe Token wie in der Trainings-App.</p>
      <label class="block">Besitzer<input id="s-owner" value="${esc(s.owner)}" autocapitalize="off" autocorrect="off"></label>
      <label class="block">Repo<input id="s-repo" value="${esc(s.repo)}" autocapitalize="off" autocorrect="off"></label>
      <label class="block">Branch<input id="s-branch" value="${esc(s.branch)}" autocapitalize="off" autocorrect="off"></label>
      <label class="block">Token<input id="s-token" type="password" value="${esc(s.token)}" autocomplete="off" placeholder="github_pat_…"></label>
      <div class="row">
        <button class="btn primary" data-action="settings-save">Speichern und verbinden</button>
        <button class="btn ghost" data-action="sync">Jetzt abgleichen</button>
      </div>
      <p class="sub">${meta.lastSync ? 'Zuletzt abgeglichen: ' + new Date(meta.lastSync).toLocaleString('de-DE') : 'Noch nicht abgeglichen.'}
      ${meta.lastError ? `<br><span class="warn">Fehler: ${esc(meta.lastError)}</span>` : ''}</p>
    </section>
    ${viewNutritionSettings()}
    <section class="ex">
      <h2>Daten</h2>
      <button class="btn ghost" data-action="export">Als JSON herunterladen</button>
    </section>`;
}

function render() {
  renderHeader();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  const views = { heute: viewEssen, verlauf: viewVerlauf, settings: viewSettings };
  $('#main').innerHTML = (views[ui.tab] || viewEssen)();
  save('tab', ui.tab);
}
const toTop = () => $('#main')?.scrollTo(0, 0);

// ---------- Aktionen ----------
const actions = {
  ...essenActions,
  'e-goto': el => { ui.tab = 'heute'; essenActions['e-goto'](el); toTop(); },
  'settings-save': async () => {
    settings = {
      owner: $('#s-owner').value.trim(), repo: $('#s-repo').value.trim(),
      branch: $('#s-branch').value.trim() || 'main', token: $('#s-token').value.trim(),
    };
    save('settings', settings);
    try { await store().testConnection(); toast('Verbunden'); await trySync(); }
    catch (e) { toast('Verbindung fehlgeschlagen: ' + e.message, 5000); }
  },
  sync: () => trySync(true),
  export: () => {
    const blob = new Blob([JSON.stringify(exportNutrition(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `ernaehrung-export-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};

document.addEventListener('click', e => {
  const nav = e.target.closest('nav button');
  if (nav) { ui.tab = nav.dataset.tab; render(); toTop(); return; }
  if (e.target.closest('#sync')) return trySync(true);
  const el = e.target.closest('[data-action]');
  if (el && actions[el.dataset.action]) actions[el.dataset.action](el);
});
document.addEventListener('input', e => { essenInput(e); });
document.addEventListener('change', e => { essenChange(e); });
window.addEventListener('online', () => trySync());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { render(); if (nPendingCount()) trySync(); }
});

// ---------- Start ----------
initEssen({ render, toast, trySync, goSettings: () => { ui.tab = 'settings'; render(); toTop(); } });
render();
trySync();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
