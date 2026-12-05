// Brücke zum Apple Kalender auf dem Mac (JavaScript for Automation über osascript, nur lesen).
// Abwesenheiten (Urlaub, krank, Dienstreise …) stehen bei Apple im Kalender, nicht in Apple Mail.
// Der Zeitraum geht als geprüfte Argumente an das Skript – nie als Teil des Skripttexts.
'use strict';
const { execFile } = require('child_process');

const SKRIPT = `
function run(argv) {
  const Cal = Application('Calendar');
  const von = new Date(argv[0] + 'T00:00:00'), bis = new Date(argv[1] + 'T23:59:59');
  const re = /urlaub|abwesen|vacation|holiday|ooo|out of office|krank|sick|schulung|seminar|training|dienstreise|geschäftsreise|business trip|gleit|zeitausgleich|elternzeit/i;
  const tag = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const out = [];
  Cal.calendars().forEach(c => {
    const ev = c.events.whose({ _and: [{ startDate: { _greaterThan: von } }, { startDate: { _lessThan: bis } }] });
    let t, a, s, e;
    try { t = ev.summary(); a = ev.alldayEvent(); s = ev.startDate(); e = ev.endDate(); } catch (x) { return; }
    for (let i = 0; i < t.length; i++) {
      if (!re.test(t[i] || '')) continue;
      const ende = new Date(e[i]); if (a[i]) ende.setDate(ende.getDate() - 1);
      const v = tag(new Date(s[i])), b = tag(ende);
      out.push({ von: v, bis: b < v ? v : b, titel: String(t[i]).slice(0, 120) });
    }
  });
  return JSON.stringify({ ok: true, abwesenheiten: out });
}`;

const iso = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function abwesenheiten(a) {
  if (process.platform !== 'darwin') return Promise.resolve({ fehler: 'Apple Kalender gibt es nur auf dem Mac.' });
  if (!(a && iso(a.von) && iso(a.bis))) return Promise.resolve({ fehler: 'Zeitraum ungültig.' });
  return new Promise(res => {
    execFile('osascript', ['-l', 'JavaScript', '-e', SKRIPT, a.von, a.bis], { timeout: 90000, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const t = String(stderr || err.message || '');
        return res({ fehler: /-1743|not allowed|nicht erlaubt/i.test(t) ? 'Kein Zugriff auf den Kalender. Bitte unter Systemeinstellungen › Datenschutz & Sicherheit › Automation „Engineering Cockpit“ für Kalender erlauben.' : 'Apple Kalender antwortet nicht: ' + t.slice(0, 160) });
      }
      try { res(JSON.parse(String(stdout).trim())); } catch (e) { res({ fehler: 'Unerwartete Antwort vom Apple Kalender.' }); }
    });
  });
}

module.exports = { abwesenheiten, verfuegbar: process.platform === 'darwin' };
