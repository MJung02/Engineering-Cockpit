/* Engineering Cockpit – Vorschau ohne Server (GitHub Pages).
   Ersetzt die REST-API im Browser: Konten und Daten liegen nur im localStorage dieses Browsers.
   KI, API-Schlüssel, Firmen und Anmeldung mit Google & Co. gibt es nur im echten Cockpit. */
(function () {
  'use strict';
  var KEY = 'ecDemo1', origFetch = window.fetch.bind(window);
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* Speicher voll: ohne Speichern weiter */ } }
  var db = load(); db.users = db.users || {}; db.obj = db.obj || {}; db.ver = db.ver || 0;
  function kuerzel(name) { var p = String(name || '').trim().split(/\s+/); return p.length > 1 ? p[0][0].toUpperCase() + '. ' + p[p.length - 1] : (p[0] || 'Gast'); }
  function pub(u) { return u ? { id: u.id, email: u.email, name: u.name, kuerzel: u.kuerzel, rolle: 'benutzer', firma: null, hauptadmin: false } : null; }
  function me() { return db.cur && db.users[db.cur] ? db.users[db.cur] : null; }
  function res(status, body) { return Promise.resolve(new Response(JSON.stringify(body === undefined ? {} : body), { status: status, headers: { 'Content-Type': 'application/json' } })); }
  var NA = 'In der Vorschau nicht verfügbar – das gibt es im echten Cockpit (mit Server).';
  function apply(u, list) {
    var n = 0, v = db.ver;
    (list || []).forEach(function (c) {
      if (!c || !c.typ || !c.id) return;
      var k = u.id + '|' + c.typ + '|' + c.id; v += 1; n += 1;
      db.obj[k] = { typ: c.typ, id: c.id, daten: c.daten === null || c.daten === undefined ? null : c.daten, geloescht: c.daten === null || c.daten === undefined, version: v, von: u.id, zeit: new Date().toISOString() };
    });
    db.ver = v; save(db); return { version: v, n: n, abgelehnt: 0 };
  }
  // Rückmeldungen (Feedback) nachgestellt: nur im localStorage dieses Browsers, ohne Server
  function feedbackVorschau(u, p, method, body, qs) {
    db.feedback = db.feedback || []; var L = db.feedback;
    var w = function (t) { return new Set(String(t || '').toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').split(' ').filter(function (x) { return x.length >= 3; }).map(function (x) { return x.slice(0, 6); })); };
    if (method === 'POST' && p === 'feedback') {
      var id = L.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1;
      L.push({ id: id, uid: u.id, art: body.art || 'verb', titel: String(body.titel || body.was || '').slice(0, 120), was: body.was || '', status: 'neu', stimmen: 1, voter: [u.id], antwort: '', erstellt: new Date().toISOString() }); save(db); return { ok: true, id: id };
    }
    if (method === 'GET' && p === 'feedback/aehnlich') {
      var q = w(qs.get('q'));
      return L.filter(function (x) { return x.uid === u.id && ['neu', 'geprueft', 'geplant'].indexOf(x.status) >= 0; }).map(function (x) { var t = w(x.titel + ' ' + x.was), n = 0; q.forEach(function (k) { if (t.has(k)) n++; }); return { x: x, sc: q.size ? n / Math.min(q.size, t.size || 1) : 0 }; })
        .filter(function (o) { return o.sc >= 0.4; }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 5).map(function (o) { return { id: o.x.id, titel: o.x.titel, art: o.x.art, stimmen: o.x.stimmen, status: o.x.status, eigene: true, gestimmt: true }; });
    }
    if (method === 'GET' && p === 'feedback/meine') return L.filter(function (x) { return x.uid === u.id; }).reverse().map(function (x) { return { id: x.id, erstellt: x.erstellt, art: x.art, titel: x.titel, was: x.was, status: x.status, antwort: x.antwort, stimmen: x.stimmen }; });
    return { ok: true, neu: false, stimmen: 1 };
  }
  function handle(path, method, body) {
    var u = me(), q = path.split('?'), p = q[0], qs = new URLSearchParams(q[1] || '');
    if (p === 'status') return res(200, { version: 'Vorschau', ersterStart: false, heute: new Date().toISOString().slice(0, 10), firma: '', freigeber: '', sso: [], ssoAlle: [] });
    if (p === 'auth/anmeldewege') return res(200, { firma: null });
    if (p === 'auth/registrieren') {
      var em = String(body.email || '').trim().toLowerCase(), nm = String(body.name || '').trim();
      if (!em) return res(400, { fehler: 'Bitte eine E-Mail-Adresse eingeben.' });
      if (db.users[em]) return res(400, { fehler: 'Dieses Konto gibt es in diesem Browser schon. Bitte anmelden.' });
      db.users[em] = { id: 'demo' + Date.now().toString(36), email: em, name: nm || em.split('@')[0], kuerzel: kuerzel(nm || em.split('@')[0]) }; db.cur = em; save(db);
      return res(200, { benutzer: pub(db.users[em]) });
    }
    if (p === 'auth/anmelden') { var e2 = String(body.email || '').trim().toLowerCase(); if (!db.users[e2]) return res(401, { fehler: 'Unbekannt in diesem Browser. In der Vorschau bitte zuerst „Registrieren“.' }); db.cur = e2; save(db); return res(200, { benutzer: pub(db.users[e2]) }); }
    if (p === 'auth/abmelden') { db.cur = null; save(db); return res(200, { ok: true }); }
    if (p === 'auth/passwort-vergessen') return res(200, { ok: true, hinweis: 'In der Vorschau gibt es keine Passwörter – einfach mit der E-Mail anmelden.' });
    if (!u) return res(401, { fehler: 'Bitte anmelden.' });
    if (p === 'auth/ich') return res(200, { benutzer: pub(u), freigeber: '' });
    if (p === 'benutzer') return res(200, [{ id: u.id, name: u.name, kuerzel: u.kuerzel, email: u.email, rolle: 'benutzer', aktiv: true, foto: u.foto || '' }]);
    if (p === 'ich/foto' && method === 'PUT') { u.foto = String(body.foto || ''); save(db); return res(200, { foto: u.foto }); }
    if (p === 'auth/verknuepfungen') return res(200, []);
    if (p === 'sync' && method === 'GET') {
      var seit = +(qs.get('seit') || 0), out = Object.keys(db.obj).filter(function (k) { return k.indexOf(u.id + '|') === 0 && db.obj[k].version > seit; })
        .map(function (k) { var o = db.obj[k]; return o.geloescht ? { typ: o.typ, id: o.id, geloescht: true, version: o.version } : { typ: o.typ, id: o.id, daten: o.daten, version: o.version, von: o.von, zeit: o.zeit }; })
        .sort(function (a, b) { return a.version - b.version; });
      return res(200, { version: db.ver, mehr: false, objekte: out });
    }
    if ((p === 'sync' || p === 'sync-beacon') && method === 'POST') return res(200, apply(u, (body || {}).aenderungen));
    if (p === 'clientfehler') return res(200, { ok: true });
    if (p === 'feedback' || p.indexOf('feedback/') === 0) return res(200, feedbackVorschau(u, p, method, body, qs));
    if (/^(ki\/|schluessel|firma|admin\/|einladungen|import\/|ext\/|massnahmen|tasks)/.test(p)) return res(503, { fehler: NA, detail: NA });
    return res(404, { fehler: NA });
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '', i = url.indexOf('api/v1/');
    if (i < 0) return origFetch(input, init);
    init = init || {};
    var path = url.slice(i + 7), method = (init.method || 'GET').toUpperCase(), body = {};
    if (path.indexOf('dateien') === 0 && method === 'POST' && init.body && init.body.get) {
      var f = init.body.get('datei'); return res(200, { id: 'blob', name: f ? f.name : 'datei', groesse: f ? f.size : 0, url: f ? URL.createObjectURL(f) : '' });
    }
    try { body = init.body && typeof init.body === 'string' ? JSON.parse(init.body) : {}; } catch (e) { body = {}; }
    return handle(path, method, body);
  };
  if (navigator.sendBeacon) navigator.sendBeacon = function (url, data) {
    if (String(url).indexOf('api/v1/') < 0) return false;
    if (data && data.text) data.text().then(function (t) { try { var u = me(); if (u) apply(u, JSON.parse(t).aenderungen); } catch (e) { /* egal */ } });
    return true;
  };
  window.EC_VORSCHAU = true;
})();
