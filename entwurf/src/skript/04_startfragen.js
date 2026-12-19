// Startfragen „So passt sich das Cockpit an dich an“ (REQ-ONB-016 bis 019): Fragen, Startseiten-Layouts und die Regeln, die aus den Antworten Vorgaben machen.
// Alles hier sind nur Vorgaben: jede Einstellung bleibt einzeln änderbar (Einstellungen › Meine Oberfläche), nichts wird gesperrt oder gelöscht.

// Fragen: [Schlüssel, Symbol, Titel, Untertitel]
const EC_SF_ZWECK = [['privat', '🏠', 'Privat', 'Umzug, Haushalt, Hobby'], ['studium', '🎓', 'Studium oder Ausbildung', 'Abschlussarbeit, Lernprojekte'], ['verein', '🤝', 'Verein oder Ehrenamt', 'Feste, Aktionen, Helfer'],
  ['handwerk', '🔧', 'Kleiner Betrieb oder Handwerk', 'Kundenaufträge, Baustellen'], ['team', '👥', 'Team in einer Firma', 'Aufgaben gemeinsam mit Kolleginnen und Kollegen'], ['leitung', '📊', 'Ich leite Projekte oder ein Portfolio', 'Mehrere Projekte im Blick behalten']];
const EC_SF_ERF = [['neu', '🌱', 'Neu', 'To-do-Listen reichen mir'], ['etwas', '📋', 'Etwas', 'Ich kenne Excel oder Trello'], ['viel', '🏗', 'Viel', 'Scrum, Gantt und V-Modell sind mir vertraut']];
const EC_SF_ARB = [['liste', '☐', 'Einfache Liste', 'Aufgaben anlegen und abhaken'], ['kanban', '▥', 'Board mit Spalten', 'Kanban: Karten wandern von links nach rechts'], ['scrum', '⟳', 'Sprints', 'Scrum: kurze Runden mit Backlog und Review'],
  ['phasen', '▭', 'Phasen mit Terminen', 'Wasserfall und Gantt mit Meilensteinen'], ['unsicher', '💡', 'Weiß ich nicht', 'Schlag mir etwas vor']];
const EC_SF_ZEIT = [['wenig', '⏱', 'Ein paar Minuten', 'Nur das Wichtigste'], ['regel', '📅', 'Regelmäßig', 'Ich plane gern'], ['viel', '🚀', 'Viel', 'Ich will alles im Griff haben, mit Berichten und Kapazität']];
const EC_SF_Q = [['zweck', 'Wofür nutzt du das Cockpit?', 'Das bestimmt, welche Vorlagen und Bereiche vorn stehen.', EC_SF_ZWECK], ['erfahrung', 'Wie viel Erfahrung hast du mit Projektplanung?', 'Je weniger, desto schlanker beginnt das Cockpit.', EC_SF_ERF],
  ['arbeitsweise', 'Wie arbeitest du am liebsten?', 'Das ist die Vorgabe für neue Projekte. Pro Projekt änderst du sie jederzeit.', EC_SF_ARB], ['zeit', 'Wie viel Zeit willst du pro Woche hineinstecken?', 'Wer wenig Zeit hat, sieht weniger Bereiche und Kacheln.', EC_SF_ZEIT]];
const EC_SF_NAV = [['projekte', 'Projekte'], ['teams', 'Teams'], ['wissen', 'Wissen'], ['berichte', 'Berichte'], ['eingang', 'Posteingang']];
// Kürzel der Befehlspalette in Texten: ⌘K auf Apple-Geräten, sonst Strg+K
const EC_KK = (typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(String(navigator.platform || navigator.userAgent || ''))) ? '⌘K' : 'Strg+K';
const EC_SF_ARBNAME = { liste: 'Liste und Board', kanban: 'Kanban', scrum: 'Scrum', phasen: 'Gantt (Wasserfall)' };
const EC_SF_TPL = { liste: 'leer', kanban: 'kan0', scrum: 'sc0', phasen: 'wf0' };
const EC_SF_TIEFE = [[25, 'Leicht'], [50, 'Mittel'], [75, 'Fortgeschritten'], [100, 'Lehrbuch']];
const EC_SF_KLEIN = ['privat', 'studium', 'verein', 'handwerk'];

// Layouts der Startseite (früher in 255_zusatzkacheln…): Schlüssel in den Zustand, den „Layout“ auf dem Start setzt. „ein“ ist neu: nur Aufgaben und Projekte.
const EC_DLAY = {
  std: ['Standard', 'Alles wie ausgeliefert', { dOrder: ['aufgaben', 'fokus', 'eingang', 'projekte', 'last', 'woche'], dSize: {}, dHidden: {}, dH: {}, dExtra: [] }],
  ein: ['Einfach', 'Nur Aufgaben und Projekte', { dOrder: ['aufgaben', 'projekte', 'fokus', 'eingang', 'last', 'woche'], dSize: { aufgaben: 1, projekte: 1 }, dHidden: { fokus: true, eingang: true, last: true, woche: true }, dH: {}, dExtra: [] }],
  pl: ['Projektleitung', 'Projekte, Meilensteine und Posteingang vorne', { dOrder: ['projekte', 'meilen', 'eingang', 'aufgaben', 'fokus', 'woche', 'last', 'kivor'], dSize: { projekte: 3, meilen: 1 }, dHidden: {}, dH: {}, dExtra: ['meilen', 'kivor'] }],
  bl: ['Bereichsleitung', 'Portfolio-Ampel, Meilensteine und Posteingang vorne', { dOrder: ['portfolio', 'meilen', 'eingang', 'projekte', 'aufgaben', 'fokus', 'woche', 'last', 'kivor'], dSize: { portfolio: 3, meilen: 1 }, dHidden: {}, dH: {}, dExtra: ['portfolio', 'meilen', 'kivor'], dPortSeen: true }],
  tl: ['Teamleitung', 'Team-Eingang, Auslastung und Zertifikate', { dOrder: ['teamein', 'last', 'zert', 'aufgaben', 'fokus', 'eingang', 'projekte', 'woche'], dSize: { teamein: 1, last: 1 }, dHidden: { projekte: true }, dH: {}, dExtra: ['teamein', 'zert'], dOpt: { teamein: 'automatisierung' } }],
  ih: ['Instandhaltung', 'Termine, Team-Eingang Instandhaltung, Fokus', { dOrder: ['termine', 'teamein', 'fokus', 'aufgaben', 'woche', 'eingang', 'projekte', 'last'], dSize: { teamein: 1 }, dHidden: { projekte: true, last: true }, dH: { aufgaben: 1 }, dExtra: ['termine', 'teamein'], dOpt: { teamein: 'instandhaltung' } }]
};

// Aus den Antworten werden Vorgaben. a = { zweck, erfahrung, arbeitsweise, zeit }; firma: Firmenkonto (nur dort gibt es Teams).
// Gibt zurück: nav (sichtbar je Bereich), layout, neu (Vorgaben für NEUE Projekte), ui (Filterleiste, Tastenkürzel) und Klartext für die Zusammenfassung.
function ecSfAbleiten(a, firma) {
  a = a || {};
  const zw = a.zweck || (firma ? 'team' : 'privat'), erf = a.erfahrung || 'etwas', zt = a.zeit || 'regel';
  const e = { neu: 0, etwas: 1, viel: 2 }[erf], z = { wenig: 0, regel: 1, viel: 2 }[zt], klein = EC_SF_KLEIN.indexOf(zw) >= 0;
  // Tiefe der Oberfläche: 0 einfach, 1 mittel, 2 Profi (Erfahrung, Zeit, Leitung zählen)
  const punkte = e + z + (zw === 'leitung' ? 1 : 0), tief = punkte <= 1 ? 0 : (punkte <= 3 ? 1 : 2);
  const nav = { projekte: true, eingang: tief === 2 || (tief === 1 && (!!firma || !klein)), teams: !!firma && (tief === 2 || (tief === 1 && (zw === 'team' || zw === 'leitung'))),
    berichte: tief === 2 || (tief === 1 && zw === 'leitung'), wissen: tief === 2 || (tief === 1 && !!firma) };
  const navHide = {}; EC_SF_NAV.forEach(([k]) => { if (!nav[k]) navHide[k] = true; });
  const layout = zw === 'leitung' ? (firma ? 'bl' : 'pl') : (tief === 0 ? 'ein' : (tief === 2 ? 'pl' : 'std'));
  let arbeit = a.arbeitsweise || 'liste', vorschlag = false;
  if (arbeit === 'unsicher') { vorschlag = true; arbeit = e === 0 ? 'liste' : (e === 1 ? 'kanban' : (zw === 'team' ? 'scrum' : 'phasen')); }
  const stufe = e === 0 ? 1 : (e === 1 ? 2 : (z === 0 ? 2 : 3)), tiefe = e === 0 ? 25 : (e === 1 ? 50 : (z === 0 ? 50 : 75));
  const neu = { tpl: EC_SF_TPL[arbeit] || 'leer', stufe, tiefe, mods: {} };
  const ui = { filter: e === 2, kbd: e === 2 };
  const nameOf = (l, k) => ((l.find(x => x[0] === k) || [])[2]) || '';
  return { zweck: zw, arbeit, vorschlag, nav, navHide, layout, layoutName: EC_DLAY[layout][0], neu, ui, tief,
    arbeitName: arbeit === 'liste' && tiefe < 75 ? 'Liste (Board ab „Fortgeschritten“)' : EC_SF_ARBNAME[arbeit], stufeName: ((typeof STUFEN !== 'undefined' ? STUFEN : []).find(x => x[0] === stufe) || [0, ''])[1], tiefeName: (EC_SF_TIEFE.find(x => x[0] === tiefe) || [0, ''])[1],
    zweckName: nameOf(EC_SF_ZWECK, zw) };
}

// Zusammenfassung als Liste: ✓ sichtbar oder an, – ausgeblendet oder aus
function ecSfListe(abl, firma) {
  const out = [];
  EC_SF_NAV.forEach(([k, l]) => { if (k === 'teams' && !firma) return; out.push({ mark: abl.nav[k] ? '✓' : '–', on: !!abl.nav[k], label: 'Menü: ' + l, note: abl.nav[k] ? '' : 'ausgeblendet, über die Suche und Einstellungen erreichbar' }); });
  out.push({ mark: '✓', on: true, label: 'Startseite: ' + abl.layoutName, note: EC_DLAY[abl.layout][1] });
  out.push({ mark: '✓', on: true, label: 'Neue Projekte: ' + abl.arbeitName + (abl.vorschlag ? ' (unser Vorschlag)' : ''), note: 'Stufe ' + abl.neu.stufe + ' (' + abl.stufeName + '), streng nach Lehrbuch: ' + abl.tiefeName });
  out.push({ mark: abl.ui.filter ? '✓' : '–', on: abl.ui.filter, label: 'Filterleiste in Listen aufgeklappt', note: abl.ui.filter ? '' : 'eingeklappt, ein Klick klappt sie auf' });
  out.push({ mark: abl.ui.kbd ? '✓' : '–', on: abl.ui.kbd, label: 'Tastenkürzel-Hinweise', note: abl.ui.kbd ? '' : 'ausgeblendet, „?“ zeigt sie weiter' });
  return out;
}
