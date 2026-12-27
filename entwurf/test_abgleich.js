// Test der Rechnung des Kapazitätsabgleichs (src/skript/06_kapazitaetsabgleich.js) ohne Browser:  node entwurf/test_abgleich.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const { ecAbgleich } = new Function(fs.readFileSync(path.join(__dirname, 'src/skript/06_kapazitaetsabgleich.js'), 'utf8') + '\nreturn { ecAbgleich };')();
const A = (id, due, h, wer, x) => Object.assign({ id, titel: id, due, h, wer, prio: 'Mittel', grenze: null, sperre: '' }, x || {});
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };

t('keine Überlast, kein Vorschlag', () => {
  const r = ecAbgleich({ heute: '2026-12-28', kap: { A: 14 }, aufgaben: [A('a', '2026-12-30', 10, ['A'])] });
  assert.deepStrictEqual([r.moves.length, r.konflikte.length, r.ueberVorher], [0, 0, 0]);
});
t('niedrige Priorität wandert in die nächste freie Woche, Wochentag bleibt', () => {
  const r = ecAbgleich({ heute: '2026-12-28', kap: { A: 14 }, aufgaben: [A('hoch', '2026-12-30', 10, ['A'], { prio: 'Hoch' }), A('nied', '2026-12-31', 8, ['A'], { prio: 'Niedrig' }), A('voll', '2027-01-07', 10, ['A'])] });
  assert.strictEqual(r.moves.length, 1); assert.strictEqual(r.moves[0].id, 'nied');
  assert.strictEqual(r.moves[0].neu, '2027-01-14');   // KW 1 ist mit 10 h + 8 h voll, KW 2 frei; Donnerstag bleibt Donnerstag
  assert.deepStrictEqual([r.ueberVorher, r.ueberNachher, r.konflikte.length], [1, 0, 0]);
});
t('nie über das Ende des Meilensteins: dann Konflikt', () => {
  const r = ecAbgleich({ heute: '2026-12-28', kap: { A: 14 }, aufgaben: [A('a', '2026-12-29', 10, ['A'], { grenze: '2027-01-02' }), A('b', '2026-12-30', 10, ['A'], { grenze: '2027-01-02' })] });
  assert.strictEqual(r.moves.length, 0); assert.strictEqual(r.konflikte.length, 1); assert.strictEqual(r.konflikte[0].wer, 'A');
});
t('gesperrte und überfällige bleiben, Grund steht im Konflikt', () => {
  const r = ecAbgleich({ heute: '2026-12-28', kap: { A: 10 }, aufgaben: [A('alt', '2026-12-20', 8, ['A']), A('fest', '2026-12-29', 8, ['A'], { sperre: 'Termin fest' })] });
  assert.strictEqual(r.moves.length, 0); assert.ok(/überfällig/.test(r.konflikte[0].text) && /Termin fest/.test(r.konflikte[0].text));
});
t('Aufgabe mehrerer Personen zieht nur, wenn alle in der Zielwoche Platz haben', () => {
  const r = ecAbgleich({ heute: '2026-12-28', kap: { A: 10, B: 10 }, aufgaben: [A('a1', '2026-12-29', 8, ['A'], { prio: 'Hoch' }), A('ab', '2026-12-30', 8, ['A', 'B']), A('b2', '2027-01-05', 8, ['B'])] });
  assert.strictEqual(r.moves.length, 1); assert.strictEqual(r.moves[0].id, 'ab'); assert.strictEqual(r.moves[0].neu, '2027-01-13');   // KW 1: B hätte 8 + 4 > 10
  assert.strictEqual(r.ueberNachher, 0);
});
t('ohne Kapazität (Person ohne Anteil) wird nichts verschoben', () => {
  const r = ecAbgleich({ heute: '2026-12-28', kap: {}, aufgaben: [A('a', '2026-12-29', 80, ['X'])] });
  assert.deepStrictEqual([r.moves.length, r.konflikte.length], [0, 0]);
});
console.log(n + ' Tests bestanden');
