// Kleine Piktogramme (Strichmännchen) für Übungen. 64×64, Körper in Textfarbe, Geräte in Akzentfarbe.
// Zuordnung über den Übungsnamen (Strong-Bibliothek), unbekannte Übungen bekommen eine Hantel.

const L = (...p) => `<polyline points="${p.join(' ')}"/>`;             // Körperlinie
const E = (...p) => `<polyline class="e" points="${p.join(' ')}"/>`;    // Gerät
const H = (x, y) => `<circle class="h" cx="${x}" cy="${y}" r="4.5"/>`; // Kopf
const C = (x, y, r) => `<circle class="e" cx="${x}" cy="${y}" r="${r}"/>`;
const A = d => `<path class="a" d="${d}"/>`;                            // Bewegungspfeil
const ground = E('4,59', '60,59');
const standFront = `${H(32, 11)}${L('32,17', '32,38')}${L('26,58', '32,38', '38,58')}`;
const standSide = (x = 30) => `${H(x, 11)}${L(`${x},17`, `${x},38`)}${L(`${x - 3},58`, `${x},38`, `${x + 3},58`)}`;
const seat = (x1, x2, y, back = true) => E(`${x1},${y}`, `${x2},${y}`) + (back ? E(`${x1},${y}`, `${x1 - 2},${y - 26}`) : '') + E(`${(x1 + x2) / 2},${y}`, `${(x1 + x2) / 2},59`);

const P = {
  squat: `${C(27, 19, 5)}${H(34, 10)}${L('32,16', '25,35')}${L('25,35', '39,38', '35,55', '42,55')}${L('31,19', '37,24', '29,18')}${ground}`,
  deadlift: `${H(42, 16)}${L('38,21', '22,30')}${L('22,30', '29,43', '26,57')}${L('38,22', '33,42')}${C(33, 49, 8)}${ground}`,
  bench: `${E('8,40', '46,40')}${E('14,40', '14,58')}${E('40,40', '40,58')}${H(10, 33)}${L('15,35', '38,35')}${L('38,35', '49,31', '52,56')}${L('19,35', '20,19')}${C(20, 13, 6)}${A('M27 26 V14')}`,
  incline: `${E('30,47', '46,47')}${E('30,47', '15,22')}${E('38,47', '38,58')}${H(20, 14)}${L('22,20', '34,42')}${L('34,42', '47,41', '49,57')}${L('24,24', '26,7')}${E('21,6', '31,6')}${A('M33 22 V10')}`,
  chestPress: `${seat(14, 32, 44)}${H(20, 13)}${L('19,19', '20,40')}${L('20,40', '36,40', '38,57')}${L('20,24', '42,24')}${E('44,18', '44,30')}${A('M38 31 H50')}`,
  latPulldown: `${seat(16, 34, 46, false)}${E('8,7', '40,7')}${E('24,7', '24,1')}${H(24, 20)}${L('24,26', '24,42')}${L('24,42', '38,42', '38,58')}${E('30,37', '40,37')}${L('15,7', '17,18', '24,27', '31,18', '33,7')}${A('M46 10 V24')}`,
  row: `${seat(12, 30, 46, false)}${H(20, 15)}${L('20,21', '20,42')}${L('20,42', '36,38', '46,46')}${E('49,36', '49,52')}${L('20,24', '12,32', '26,33')}${E('27,33', '58,33')}${A('M44 26 H32')}`,
  dbRow: `${E('6,44', '34,44')}${E('10,44', '10,58')}${E('30,44', '30,58')}${H(9, 26)}${L('14,28', '36,28')}${L('15,29', '13,44')}${L('36,28', '30,44', '22,44')}${L('36,28', '45,58')}${L('20,29', '27,18', '28,31')}${E('24,34', '32,34')}${A('M40 20 V8')}`,
  legPress: `${E('4,56', '20,30')}${H(10, 24)}${L('13,30', '22,46')}${L('22,46', '30,26', '44,32')}${E('39,22', '51,42')}${E('51,42', '58,54')}${A('M50 24 L56 18')}`,
  seatedCurl: `${seat(12, 30, 44)}${H(16, 13)}${L('16,19', '19,40')}${L('19,40', '38,40', '32,55')}${E('24,35', '38,35')}${C(31, 56, 3)}${A('M44 46 Q44 56 36 58')}`,
  lyingCurl: `${E('4,42', '46,42')}${E('10,42', '10,58')}${E('40,42', '40,58')}${H(9, 33)}${L('14,37', '32,37')}${L('32,37', '46,37', '42,20')}${C(42, 17, 3)}${L('16,37', '6,44')}${A('M52 34 Q52 20 46 14')}`,
  legExt: `${seat(12, 30, 44)}${H(16, 13)}${L('16,19', '19,40')}${L('19,40', '36,40', '52,34')}${C(53, 39, 3)}${A('M40 56 Q52 54 56 44')}`,
  ohp: `${standFront}${L('20,6', '22,20', '32,20', '42,20', '44,6')}${E('16,5', '48,5')}${A('M52 22 V10')}`,
  shoulderPress: `${standFront}${L('22,6', '22,20', '42,20', '42,6')}${E('17,6', '27,6')}${E('37,6', '47,6')}${A('M53 22 V10')}`,
  lateral: `${standFront}${L('14,22', '32,20', '50,22')}${E('12,17', '12,27')}${E('52,17', '52,27')}${A('M8 40 Q6 32 9 26')}${A('M56 40 Q58 32 55 26')}`,
  curl: `${standSide(28)}${L('28,20', '29,32', '39,22')}${E('39,17', '39,27')}${A('M44 38 Q48 28 44 20')}`,
  pushdown: `${standSide(26)}${L('26,20', '29,32', '37,42')}${E('37,42', '42,4')}${C(42, 4, 2)}${A('M46 30 L46 44')}`,
  facePull: `${standSide(26)}${L('26,20', '18,15', '30,11')}${E('31,11', '58,14')}${C(58, 14, 2)}${A('M50 22 H38')}`,
  reverseFly: `${seat(12, 30, 46, false)}${E('36,16', '36,40')}${H(30, 13)}${L('29,19', '26,42')}${L('26,42', '40,44', '40,58')}${L('29,22', '8,24')}${E('8,18', '8,30')}${A('M18 32 H6')}`,
  fly: `${standFront}${L('12,20', '20,22', '32,20', '44,22', '52,20')}${E('10,15', '10,25')}${E('54,15', '54,25')}${A('M12 32 Q20 38 27 34')}${A('M52 32 Q44 38 37 34')}`,
  backExt: `${E('29,48', '47,60')}${E('34,46', '42,38')}${E('49,49', '57,57')}${L('53,54', '38,39')}${L('38,39', '20,24')}${H(15, 19)}${L('24,27', '29,31')}${A('M10 32 Q8 24 11 17')}`,
  legRaise: `${E('8,5', '56,5')}${L('30,5', '32,20', '34,5')}${H(38, 15)}${L('32,20', '32,38')}${L('32,38', '54,38')}${A('M46 52 Q56 50 58 42')}`,
  crunch: `${ground}${L('54,58', '40,58', '42,40')}${L('42,40', '28,46')}${H(24, 50)}${L('30,45', '26,40')}${E('26,40', '24,4')}${C(24, 4, 2)}${A('M14 34 Q12 44 18 50')}`,
  calf: `${seat(10, 30, 40, false)}${H(20, 9)}${L('20,15', '20,36')}${L('20,36', '38,36', '40,54')}${E('30,32', '46,32')}${E('36,56', '48,56')}${A('M52 54 V42')}`,
  abductor: `${seat(18, 46, 44, false)}${H(32, 13)}${L('32,19', '32,40')}${L('32,40', '18,52')}${L('32,40', '46,52')}${E('14,46', '14,56')}${E('50,46', '50,56')}${A('M10 40 L4 46')}${A('M54 40 L60 46')}`,
  adductor: `${seat(18, 46, 44, false)}${H(32, 13)}${L('32,19', '32,40')}${L('32,40', '16,52')}${L('32,40', '48,52')}${E('20,46', '20,56')}${E('44,46', '44,56')}${A('M8 50 L14 52')}${A('M56 50 L50 52')}`,
  generic: `${E('14,32', '50,32')}${E('12,22', '12,42')}${E('18,24', '18,40')}${E('52,22', '52,42')}${E('46,24', '46,40')}`,
};

const RULES = [
  [/hanging leg raise|leg raise|knee raise/i, 'legRaise'],
  [/back extension|hyperextension/i, 'backExt'],
  [/lying leg curl/i, 'lyingCurl'],
  [/leg curl/i, 'seatedCurl'],
  [/leg extension/i, 'legExt'],
  [/leg press/i, 'legPress'],
  [/calf/i, 'calf'],
  [/abductor/i, 'abductor'],
  [/adductor/i, 'adductor'],
  [/squat|lunge|step-up/i, 'squat'],
  [/deadlift|rdl|good morning/i, 'deadlift'],
  [/incline/i, 'incline'],
  [/chest press/i, 'chestPress'],
  [/bench press/i, 'bench'],
  [/reverse fly|rear delt/i, 'reverseFly'],
  [/fly|pec deck|crossover/i, 'fly'],
  [/pulldown|pull ?up|chin ?up/i, 'latPulldown'],
  [/one arm row|bent over.*row|dumbbell row/i, 'dbRow'],
  [/row/i, 'row'],
  [/face pull/i, 'facePull'],
  [/overhead press|military/i, 'ohp'],
  [/shoulder press|arnold/i, 'shoulderPress'],
  [/lateral raise|front raise/i, 'lateral'],
  [/triceps|tricep|pushdown|skull/i, 'pushdown'],
  [/bicep|curl/i, 'curl'],
  [/crunch|sit ?up|plank|twist|ab wheel/i, 'crunch'],
  [/dip|push ?up/i, 'chestPress'],
];

export function pictoKey(name) {
  for (const [re, key] of RULES) if (re.test(name)) return key;
  return 'generic';
}

export function picto(name, cls = 'picto') {
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">${P[pictoKey(name)]}</svg>`;
}

export const PICTO_KEYS = Object.keys(P);
export const pictoByKey = (key, cls = 'picto') => `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">${P[key]}</svg>`;
