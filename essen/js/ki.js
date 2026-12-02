// KI-Schätzung über die Claude API (Foto, Text, Tagesauswertung).
// Die App hat keinen Build-Schritt und keine Abhängigkeiten, deshalb direkter HTTPS-Aufruf statt SDK.
// Der API-Schlüssel liegt nur im Speicher dieses Geräts und geht nur an api.anthropic.com.

const API = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-opus-5-5';

const ITEM_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items', 'hinweis'],
  properties: {
    hinweis: { type: 'string', description: 'Kurzer Hinweis zur Unsicherheit der Schätzung, auf Deutsch, höchstens ein Satz. Leer, wenn alles klar ist.' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'food_id', 'grams', 'kcal', 'protein', 'fat', 'carbs', 'fiber', 'salt', 'alcohol', 'category'],
        properties: {
          name: { type: 'string', description: 'Kurzer deutscher Name, z. B. "Vollkornbrot"' },
          food_id: { type: 'string', description: 'id aus der Lebensmittelliste, wenn es passt, sonst leerer String' },
          grams: { type: 'number', description: 'Menge in Gramm (Getränke in ml)' },
          kcal: { type: 'number' }, protein: { type: 'number' }, fat: { type: 'number' }, carbs: { type: 'number' },
          fiber: { type: 'number' }, salt: { type: 'number' }, alcohol: { type: 'number', description: 'Gramm Alkohol' },
          category: { type: 'string', enum: ['gemuese', 'obst', 'sonstiges'] },
        },
      },
    },
  },
};

function system(foods) {
  return `Du bist ein Ernährungsassistent in einer Mahlzeiten-Tracking-App. Du zerlegst eine Mahlzeit in einzelne Lebensmittel und schätzt Menge und Nährwerte.
Regeln:
- Alle Nährwerte gelten für die ganze genannte Menge des Lebensmittels (nicht je 100 g). Eiweiß, Fett, Kohlenhydrate (ohne Ballaststoffe), Ballaststoffe, Salz und Alkohol in Gramm.
- Wenn ein Lebensmittel zur Liste unten passt, setze food_id auf deren id und nutze die Portionsgrößen als Anhalt. Sonst food_id = "".
- Genannte Mengen genau übernehmen. Fehlt die Menge, nimm eine übliche Portion für einen 54-jährigen, sportlichen Mann.
- Gemischte Gerichte (z. B. Kantinenessen) in ihre Hauptbestandteile zerlegen (Fleisch, Beilage, Gemüse, Soße), damit Eiweiß und Gemüse sichtbar werden.
- Auf Fotos: Tellergröße und Besteck als Maßstab nehmen. Lieber realistisch als zu knapp schätzen, Öl und Soße nicht vergessen.
- Namen kurz und auf Deutsch.
Lebensmittelliste (id: Name; Portionen):
${foods.map(f => `${f.id}: ${f.name}; ${f.portions.map(([l, g]) => `${l} = ${g} g`).join(', ')}`).join('\n')}`;
}

async function call(key, body, withFallback = true) {
  const headers = {
    'content-type': 'application/json',
    'x-api-key': key,
    'anthropic-version': '2026-10-21',
    'anthropic-dangerous-direct-browser-access': 'true',
  };
  // Falls das Modell eine Anfrage ablehnt, springt serverseitig ein anderes Modell ein.
  if (withFallback) headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
  let res;
  try {
    res = await fetch(API, {
      method: 'POST', headers,
      body: JSON.stringify({ model: MODEL, max_tokens: 16000, ...(withFallback ? { fallbacks: 'default' } : {}), ...body }),
    });
  } catch {
    throw new Error('Keine Verbindung zur KI. Bist du online?');
  }
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json()).error?.message || ''; } catch {}
    if (withFallback && res.status === 400 && /fallback/i.test(msg)) return call(key, body, false);
    if (res.status === 401) throw new Error('API-Schlüssel ungültig. Bitte in den Einstellungen prüfen.');
    if (/credit|balance/i.test(msg)) throw new Error('Kein Guthaben mehr im Claude-Konto (console.anthropic.com › Billing).');
    if (res.status === 429 || res.status === 529) throw new Error('Die KI ist gerade überlastet. Bitte gleich nochmal versuchen.');
    throw new Error(`KI-Fehler ${res.status}${msg ? ': ' + msg : ''}`);
  }
  const j = await res.json();
  if (j.stop_reason === 'refusal') throw new Error('Die KI hat diese Anfrage abgelehnt.');
  const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  if (!text) throw new Error('Die KI hat keine Antwort geliefert.');
  return text;
}

async function estimate(key, foods, content, effort) {
  const text = await call(key, {
    system: system(foods),
    output_config: { effort, format: { type: 'json_schema', schema: ITEM_SCHEMA } },
    messages: [{ role: 'user', content }],
  });
  try { return JSON.parse(text); } catch { throw new Error('Antwort der KI war nicht lesbar.'); }
}

export function estimateText(key, foods, text) {
  return estimate(key, foods, [{ type: 'text', text: `Das habe ich gegessen (diktiert, kann Tippfehler enthalten):\n${text}` }], 'low');
}

export function estimatePhoto(key, foods, base64, note) {
  return estimate(key, foods, [
    { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
    { type: 'text', text: `Schätze, was auf dem Foto zu sehen ist und wie viel davon.${note ? '\nErgänzung von mir: ' + note : ''}` },
  ], 'medium');
}

export async function dayReview(key, summary) {
  return call(key, {
    system: `Du bist der persönliche Ernährungscoach von Jan (54 Jahre, 1,80 m, ca. 86 kg, Krafttraining 2–3× pro Woche, am Wochenende Bergwandern). Ziel: definierter und muskulöser werden, Bauchumfang reduzieren. Grundlage: gesunde, ausgewogene Ernährung ohne Eiweißpulver. Antworte auf Deutsch, freundlich und direkt, als 3 bis 5 kurze Stichpunkte (jeweils mit "- " beginnen), konkret mit Lebensmitteln und Mengen, die zu seinen Gewohnheiten passen. Erst kurz, was gut war, dann was er morgen besser machen kann. Keine Einleitung, kein Schlusssatz.`,
    output_config: { effort: 'medium' },
    messages: [{ role: 'user', content: summary }],
  });
}

// Foto verkleinern (spart Zeit und Kosten), Ergebnis: JPEG als Base64 ohne Präfix
export function shrinkImage(file, max = 1280) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Foto konnte nicht gelesen werden.')); };
    img.src = url;
  });
}
