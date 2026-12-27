// ───────── Kapazitätsabgleich (REQ-RES-009 bis -011): Vorschlag, der Überlastung je Person und Woche durch spätere Fälligkeiten auflöst ─────────
// Reine Rechnung ohne Oberfläche (testbar mit node, entwurf/test_abgleich.js). Eingabe:
//   { heute: 'JJJJ-MM-TT', wochen: Anzahl Wochen, die betrachtet werden,
//     kap: { Person: Stunden je Woche },
//     aufgaben: [{ id, titel, due, h (Aufwand gesamt), wer: [Personen], prio: 'Hoch'|'Mittel'|'Niedrig', grenze: 'JJJJ-MM-TT' (Meilenstein-Ende) oder null, sperre: Grund oder '' }] }
// Ergebnis: { moves: [{ id, titel, alt, neu, wer, kw, grund }], konflikte: [{ wer, kw, h, kap, text }], ueberVorher, ueberNachher }
// Regeln: Verschoben wird nur nach hinten, in ganzen Wochen (der Wochentag bleibt), nie über das Ende des Meilensteins hinaus, nie überfällige,
// gesperrte (fest, kritischer Pfad) oder erledigte Aufgaben. Niedrige Priorität zuerst, bei gleicher die mit dem meisten Spielraum.
// Eine Aufgabe mit mehreren Personen zieht nur, wenn in der Zielwoche alle Platz haben. Was sich nicht auflösen lässt, wird Konflikt.
const EC_ABGL_PRIO = { Niedrig: 0, Mittel: 1, Hoch: 2, Kritisch: 3 };

function ecIsoTag(iso) { const p = String(iso || '').slice(0, 10).split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }
function ecIsoPlus(iso, tage) { return new Date(ecIsoTag(iso) + tage * 86400000).toISOString().slice(0, 10); }
function ecMontag(iso) { const t = ecIsoTag(iso), wt = (new Date(t).getUTCDay() + 6) % 7; return t - wt * 86400000; }
function ecKwVon(iso) { const d = new Date(ecIsoTag(iso)), wt = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - wt + 3); const j = new Date(Date.UTC(d.getUTCFullYear(), 0, 4)); return 1 + Math.round(((d - j) / 86400000 - 3 + ((j.getUTCDay() + 6) % 7)) / 7); }

function ecAbgleich(e) {
  const W = Math.max(1, e.wochen || 12), m0 = ecMontag(e.heute), EPS = 0.05;
  const woche = iso => Math.floor((ecMontag(iso) - m0) / (7 * 86400000));
  const kap = e.kap || {}, last = {}, r1 = v => Math.round(v * 10) / 10;
  const L = p => (last[p] = last[p] || new Array(W + 60).fill(0));
  const offen = (e.aufgaben || []).filter(a => a && a.due && (a.wer || []).length && a.h > 0).map(a => Object.assign({}, a, {
    w: a.due < e.heute ? 0 : woche(a.due), teil: a.h / a.wer.length, ueberf: a.due < e.heute }));
  offen.forEach(a => a.wer.forEach(p => { if (a.w >= 0 && a.w < W + 60) L(p)[a.w] += a.teil; }));
  const ueber = () => Object.keys(last).reduce((n, p) => n + (kap[p] > 0 ? last[p].slice(0, W).filter(h => h > kap[p] + EPS).length : 0), 0);
  const ueberVorher = ueber(), moves = [], konflikte = [];
  const personen = Object.keys(last).filter(p => kap[p] > 0).sort();
  for (let w = 0; w < W; w++) {
    personen.forEach(p => {
      if (L(p)[w] <= kap[p] + EPS) return;
      const kand = offen.filter(a => a.w === w && a.wer.includes(p) && !a.ueberf && !a.sperre)
        .sort((a, b) => ((EC_ABGL_PRIO[a.prio] ?? 1) - (EC_ABGL_PRIO[b.prio] ?? 1)) || ((b.grenze ? ecIsoTag(b.grenze) : Infinity) - (a.grenze ? ecIsoTag(a.grenze) : Infinity)) || (b.teil - a.teil));
      for (const a of kand) {
        if (L(p)[w] <= kap[p] + EPS) break;
        let ziel = -1;
        for (let w2 = w + 1; w2 < W + 52; w2++) {
          const neu = ecIsoPlus(a.due, 7 * (w2 - w));
          if (a.grenze && neu > a.grenze) break;
          if (a.wer.every(q => !(kap[q] > 0) || L(q)[w2] + a.teil <= kap[q] + EPS)) { ziel = w2; break; }
        }
        if (ziel < 0) continue;
        const neu = ecIsoPlus(a.due, 7 * (ziel - w));
        a.wer.forEach(q => { L(q)[w] -= a.teil; L(q)[ziel] += a.teil; });
        const da = moves.find(m => m.id === a.id);   // zweimal verschoben: ein Eintrag, erster alter und letzter neuer Termin
        if (da) da.neu = neu; else moves.push({ id: a.id, titel: a.titel, alt: a.due, neu, wer: a.wer.slice(), kw: ecKwVon(a.due), grund: p + ' in KW ' + ecKwVon(a.due) + ' über ' + r1(kap[p]).toLocaleString('de-DE') + ' h' });
        a.due = neu; a.w = ziel;
      }
      if (L(p)[w] > kap[p] + EPS) {
        const fest = offen.filter(a => a.w === w && a.wer.includes(p) && (a.ueberf || a.sperre)), gruende = Array.from(new Set(fest.map(a => (a.ueberf ? 'überfällig' : a.sperre))));
        konflikte.push({ wer: p, kw: ecKwVon(new Date(m0 + w * 7 * 86400000).toISOString().slice(0, 10)), h: r1(L(p)[w]), kap: r1(kap[p]),
          text: gruende.length ? 'Bleibt über, weil Aufgaben nicht verschoben werden dürfen (' + gruende.join(', ') + ') oder keine Woche bis zum Meilenstein Platz hat.' : 'Bleibt über: keine Woche bis zum Meilenstein hat genug Platz. Anteil erhöhen oder Aufgaben neu verteilen.' });
      }
    });
  }
  return { moves, konflikte, ueberVorher, ueberNachher: ueber() };
}

// Eingabe für ecAbgleich aus dem Zustand der App: offene Aufgaben eines Projekts, Kapazität = Projektanteil × planbare Zeit
function ecAbgleichDaten(app, pk, wochen, festNeu) {
  const pn = app.pnm(pk), heute = typeof TODAY_ISO !== 'undefined' ? TODAY_ISO : new Date().toISOString().slice(0, 10);
  const nodes = []; const wk = l => (l || []).forEach(n => { nodes.push(n); wk(n.children); }); wk(PTREE_OF[pk] || []);
  const krit = nodes.length ? app.critSet(nodes, app.depsOf()) : new Set(), fix = festNeu || app.state.dueFix || {};   // festNeu: gerade gesetzte feste Termine (setState ist noch nicht angekommen)
  const aufgaben = TASKS.filter(x => x && x.proj === pn && TASK[x.id] && !x.story && !x.zs && !app.isDone(x) && x.due).map(x => {
    const ms = x.ms && NODE[x.ms] ? NODE[x.ms] : null, kritisch = !!ms && krit.has(ms.id);
    return { id: x.id, titel: x.title, due: x.due, h: ecEstH(x), wer: Array.from(new Set([app.ownerOf(x)].concat(app.coOf(x)))).filter(Boolean), prio: x.prio || 'Mittel',
      grenze: ms && ms.end ? ms.end : null, sperre: fix[x.id] ? 'Termin fest' : (kritisch ? 'kritischer Pfad' : (app.state.dueReq && app.state.dueReq[x.id] && app.state.dueReq[x.id].st === 'offen' ? 'Verschiebung beantragt' : '')) }; });
  const kap = {}; aufgaben.forEach(a => a.wer.forEach(p => { if (kap[p] === undefined) kap[p] = app.shareOf(pk, p).anteil * PLAN_H; }));
  return { heute, wochen: wochen || 12, kap, aufgaben };
}
