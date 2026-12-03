
    // Mein Tag: Outlook-Termine und eingeplante Aufgaben auf einer Zeitachse
    const OUTLOOK = (typeof EC_REAL !== 'undefined' && EC_REAL) ? (typeof ecOutlookMap === 'function' ? ecOutlookMap() : {}) : {
      TODAY_ISO: [['08:00', 0.5, 'Schichtübergabe Halle 2', 'Halle 2'], ['09:30', 0.5, 'Daily SM42', 'Teams-Besprechung'], ['10:00', 2, 'Fokuszeit', 'Serientermin, Kategorie Fokuszeit', 'fokus'], ['12:00', 0.5, 'Mittagspause', '', 'pause'], ['13:00', 1.5, 'Abstimmung Lieferant Servoantriebe', 'Besprechungsraum 2'], ['15:30', 0.5, '1:1 mit ' + (window.EC_CHEF || 'Geschäftsleitung') + '', 'Teams-Besprechung']],
      '2026-11-16': [['09:00', 1.5, 'Gate-Review G2', 'mit Geschäftsführung'], ['10:00', 2, 'Fokuszeit', 'Serientermin, Kategorie Fokuszeit', 'fokus'], ['12:00', 0.5, 'Mittagspause', '', 'pause'], ['14:00', 1, 'Safety-Unterweisung', 'Schulungsraum 1']] };
    const DAYS2 = [[TODAY_ISO, 'Heute, Fr ' + TODAY_DM + ''], ['2026-11-16', 'Mo 16.11.']];
    const dIso = s.daySel || TODAY_ISO, isToday = dIso === TODAY_ISO, H0 = 7, H1 = 16, PX = 52, NOW = 9;
    const tnum = v => { const [h, m] = v.split(':').map(Number); return h + m / 60; };
    const hhmm = v => String(Math.floor(v)).padStart(2, '0') + ':' + (v % 1 ? '30' : '00');
    const fmtH2 = v => (Math.round(v * 10) / 10).toLocaleString('de-DE') + ' h';
    const fokusFree = s.cal.fokusFree !== false, isFok = (title, kind) => kind === 'fokus' || /fokus|focus|blocker/i.test(title);
    const evAll = (OUTLOOK[dIso] || []).map(([st, h, title, where, kind]) => ({ start: tnum(st), h, title, where, kind: isFok(title, kind) && fokusFree ? 'fokus' : (kind === 'fokus' ? 'termin' : (kind || 'termin')) }));
    const evs = evAll.filter(e => e.kind !== 'fokus'), fokEv = evAll.filter(e => e.kind === 'fokus');
    const inFokus = (a, h) => fokEv.some(f => a >= f.start && a + h <= f.start + f.h);
    const dPlan = ((s.dayPlan || {})[dIso] || []).filter(p => TASK[p.id]);
    const clash = (a, h, skipId, plan) => { const e = evs.find(x => a < x.start + x.h && a + h > x.start); if (e) return e.title; const q = (plan || dPlan).find(p => p.id !== skipId && a < p.start + p.h && a + h > p.start); return q ? TASK[q.id].title : null; };
    const needOf = id => Math.max(0.5, Math.min(4, Math.ceil(estOf(TASK[id]) * 2) / 2));