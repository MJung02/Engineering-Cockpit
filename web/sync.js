/* Engineering Cockpit – Abgleich zwischen Oberfläche und Server.
   Liest regelmäßig den Zustand der App, schickt Änderungen an /api/v1/sync und übernimmt
   Änderungen der Kollegen. „Du“ in der App ist auf dem Server der echte Name (Kürzel). */
(function () {
  'use strict';
  var API = 'api/v1/';
  // gemeinsame Sammlungen im Zustand (je Eintrag gespeichert)
  var SHARED_MAPS = ['anfNr', 'rel', 'akvTx', 'pTabRole', 'ownerOv', 'coOv', 'lnk', 'sbAuto', 'absDone', 'deps', 'depT', 'vTrace', 'verBy', 'mtgBy', 'standBy', 'antraege', 'teamsBy', 'teamAdd', 'akte', 'bk', 'blBy', 'briefBy', 'bucketsBy', 'chk', 'clBy', 'comments', 'crBy', 'decBy', 'done', 'dueReq', 'dueTol', 'gateRes', 'hist', 'invAdd', 'lbl', 'lblDel', 'lblNames', 'lblX',
    'mbrAkv', 'mtNotes', 'mtProt', 'nodeCo', 'psetBy', 'raciBy', 'raciX', 'rightsBy', 'riskBy', 'rolesExtra', 'rulesBy', 'sbBy', 'siteBy', 'testsBy', 'tplan', 'upAkv', 'upGate', 'upRaci', 'upRole', 'wait',
    'abwBy', 'audBy', 'ktBy', 'oplBy', 'wzBy', 'llTaken', 'lpaChg', 'claimed', 'reqAns', 'reqObj', 'ntDueBy', 'wordTpl', 'ckPlan', 'git', 'cf', 'cfBy', 'dueFix'];
  // gemeinsame Listen (als Ganzes)
  var SHARED_LISTS = [];
  // gemeinsame Listen, deren Einträge einzeln gespeichert werden (gleichzeitiges Hinzufügen überschreibt nichts)
  var ITEM_LISTS = ['sent', 'trash', 'pTrash', 'userTpl', 'absAdd', 'lpaLog', 'supAdd', 'uebergaben', 'anf', 'tf'];
  // persönliche Einstellungen (nur für mich)
  var PREFS = ['result', 'porder', 'pfSort', 'pfGrp', 'arbMore', 'absOff', 'thOrder', 'prfCat', 'upPlanV', 'pTabPin', 'pTabMe', 'wnHide', 'kiUse', 'kiSkip', 'planOv', 'wHelp', 'prioC', 'lay', 'dH', 'dHidden', 'dOpt', 'dSize', 'dOrder', 'dExtra', 'dPortSeen', 'dNote', 'mview', 'ovBy', 'svBy', 'mvf', 'mvg', 'navHide', 'kiPref', 'notif', 'kiToneBy', 'kiNoteBy', 'tplHide', 'arbHide',
    'calP', 'showArch', 'projF', 'tutDone', 'dayPlan', 'ntfRead', 'read', 'themeMode', 'accentOv', 'densOv', 'lang', 'prof', 'detMode', 'ibl', 'panelW', 'pTabBy', 'focus', 'kiSum', 'ecProfil', 'ecNeu', 'ecUi', 'ecFirma', 'uebLes'];

  var me = null, app = null, ec = null, sent = {}, version = 0, busy = false, lastErr = '', online = true, statusEl = null, loaded = false;

  // ---------- Offline: letzter Stand und ungesendete Änderungen auf dem Gerät (IndexedDB); Abmelden löscht alles ----------
  var OFF = (function () {
    var dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (ok, no) {
        if (!window.indexedDB) return no(new Error('kein IndexedDB'));
        var q = indexedDB.open('ec-offline', 1);
        q.onupgradeneeded = function () { q.result.createObjectStore('kv'); };
        q.onsuccess = function () { ok(q.result); }; q.onerror = function () { no(q.error); };
      });
      dbp.catch(function () { dbp = null; });
      return dbp;
    }
    function tx(mode, fn) {
      return open().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = function () { ok(q && q.result); }; t.onerror = function () { no(t.error); }; }); });
    }
    return {
      get: function (k) { return tx('readonly', function (st) { return st.get(k); }).catch(function () { return undefined; }); },
      set: function (k, v) { return tx('readwrite', function (st) { st.put(v, k); }).catch(function () { }); },
      del: function (k) { return tx('readwrite', function (st) { st.delete(k); }).catch(function () { }); },
      leeren: function () { return tx('readwrite', function (st) { st.clear(); }).catch(function () { }); }
    };
  })();
  // kein Netz (oder Server gerade nicht da): dann gilt der gemerkte Stand; echte Fehler (403, 409 …) bleiben Fehler
  function netzWeg(e) { return !e || !e.status || e.status >= 502; }
  var OFFLINE_GET = /^(status|auth\/ich|benutzer|firma\/oberflaeche)$/, offlineSeit = null;
  function req(method, path, body) {
    var p = reqNetz(method, path, body), k = path.replace(/\?.*$/, '');
    if (method !== 'GET' || !OFFLINE_GET.test(k)) return p;
    return p.then(function (j) { OFF.set('get:' + k, j); return j; }, function (e) {
      if (!netzWeg(e)) throw e;
      return OFF.get('get:' + k).then(function (v) { if (v === undefined) throw e; offlineSeit = offlineSeit || new Date(); return v; });
    });
  }
  function reqNetz(method, path, body) {
    return fetch(API + path, { method: method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.fehler || ('Fehler ' + r.status)); e.status = r.status; throw e; } return j; }); });
  }

  // „Du“ <-> echter Name
  function tr(v, from, to) {
    if (typeof v === 'string') return v === from ? to : v;
    if (Array.isArray(v)) return v.map(function (x) { return tr(x, from, to); });
    if (v && typeof v === 'object') { var o = {}; for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k) && typeof v[k] !== 'function') o[k === from ? to : k] = tr(v[k], from, to); } return o; }
    return v;
  }
  var out = function (v) { return tr(v, 'Du', me.kuerzel); }, inn = function (v) { return tr(v, me.kuerzel, 'Du'); };

  // Aktuellen Stand der App als { "typ|id": {typ,id,daten,projekt,privat} } erfassen
  function snapshot() {
    var s = app.state, snap = {}, put = function (typ, id, daten, extra) { var e = { typ: typ, id: String(id), daten: daten }; if (extra) for (var k in extra) e[k] = extra[k]; snap[typ + '|' + id] = e; };
    ec.TASKS.forEach(function (x) { if (x && x.id && !ec.demoTasks[x.id]) { var pk = ec.PK_OF[x.proj] || null; put('task', x.id, out(x), { projekt: pk, privat: !!x.priv, an: pk ? null : (x.owner === 'Du' || !x.owner ? me.id : (uid(x.owner) || me.id)) }); } });
    (ec.WISSEN || []).forEach(function (w) { if (w && w.id) put('wissen', w.id, out(w)); });
    (s.uprojs || []).forEach(function (u) { if (!ec.demoProj[u.key]) { var c = strip(u); c.pl = ec.PL_OF[u.key] || 'Du'; put('proj', u.key, out(c), { projekt: u.key }); } });
    Object.keys(ec.PMEMBERS).forEach(function (k) { if (!ec.demoProj[k]) put('pmem', k, out(ec.PMEMBERS[k]), { projekt: k }); });
    Object.keys(ec.FILE_URL).forEach(function (k) { var u = ec.FILE_URL[k]; if (typeof u === 'string' && u.indexOf('api/v1/dateien/') >= 0) put('datei', k, u); });
    SHARED_MAPS.forEach(function (key) { var m = s[key]; if (m && typeof m === 'object' && !Array.isArray(m)) Object.keys(m).forEach(function (id) { put('st_' + key, id, out(m[id]), { projekt: scopeOf(id) }); }); });
    SHARED_LISTS.forEach(function (key) { if (Array.isArray(s[key])) put('sl', key, out(s[key])); });
    ITEM_LISTS.forEach(function (key) { if (Array.isArray(s[key])) s[key].forEach(function (it) { put('li_' + key, idOf(it), out(it), { projekt: itemScope(it) }); }); });
    PREFS.forEach(function (key) { if (s[key] !== undefined) put('pref', me.id + ':' + key, s[key], { privat: true }); });
    var er = s.erst || {};
    (er.tasks || []).forEach(function (x) { put('todo', me.id + ':' + x.id, x, { privat: true }); });
    if (er.tiles) put('pref', me.id + ':erst.tiles', er.tiles, { privat: true });
    if (er.note !== undefined) put('pref', me.id + ':erst.note', er.note, { privat: true });
    return snap;
  }
  // Zu welchem Projekt gehört ein Eintrag? (Server zeigt Projektdaten nur Mitgliedern)
  function projKey(k) { return k && (app.state.uprojs || []).some(function (u) { return u.key === k; }) ? k : null; }
  function projOfName(n) { var k = n && ec.PK_OF[n]; return projKey(k); }
  function scopeOf(id) {
    if (typeof id !== 'string' || !id) return null;
    if (projKey(id)) return id;
    var rl = app.state.rel && app.state.rel[id]; if (rl && rl.pk) return projKey(rl.pk);
    var t = ec.TASK[id] || (/^t:/.test(id) && ec.TASK[id.slice(2)]);
    if (t) return projOfName(t.proj);
    var nid = ec.NODE[id] ? id : (/^n:/.test(id) && ec.NODE[id.slice(2)] ? id.slice(2) : null);
    if (nid) { var r = nid; while (ec.PARENT[r]) r = ec.PARENT[r]; var u = (app.state.uprojs || []).find(function (x) { return (x.tree || []).some(function (n) { return n.id === r; }); }); return u ? u.key : null; }
    return null;
  }
  function itemScope(it) {
    if (!it || typeof it !== 'object') return null;
    if (it.u && it.u.key) return it.u.key;
    if (it.node && it.proj) return projKey(it.proj);
    if (it.t && it.t.proj) return projOfName(it.t.proj);
    if (typeof it.proj === 'string') return projKey(it.proj) || projOfName(it.proj);
    return null;
  }
  // Fingerabdruck eines Listeneintrags (FNV-1a, 52 Bit) als Kennung
  function fp(o) { var j = JSON.stringify(o), h1 = 0x811c9dc5, h2 = 0x01000193; for (var i = 0; i < j.length; i++) { var c = j.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 2246822519) >>> 0; } return (h1 >>> 0).toString(36) + (h2 & 0xfffff).toString(36); }
  // Kennung eines Listeneintrags: einmal vergeben, bleibt am Objekt (auch wenn es später geändert wird)
  var ITEM_ID = new WeakMap();
  function idOf(it) { if (!it || typeof it !== 'object') return fp(out(it)); var v = ITEM_ID.get(it); if (!v) { v = fp(out(it)); ITEM_ID.set(it, v); } return v; }
  function strip(u) { var c = {}; for (var k in u) if (Object.prototype.hasOwnProperty.call(u, k) && k !== 'nodes') c[k] = u[k]; c.tree = strip_tree(u.tree || []); return c; }
  function strip_tree(l) { return l.map(function (n) { var c = {}; for (var k in n) if (Object.prototype.hasOwnProperty.call(n, k) && typeof n[k] !== 'function') c[k] = k === 'children' ? strip_tree(n[k] || []) : n[k]; return c; }); }

  function key(e) { return e.typ + '|' + e.id; }
  function ser(e) { return JSON.stringify([e.daten, e.privat || false]); }

  // Nachrichten an Kollegen aus Änderungen ableiten (Aufgabe zugewiesen, ins Projekt aufgenommen, @-Erwähnung)
  function uid(k) { var u = (window.EC_USERS || []).find(function (x) { return x.kuerzel === k; }); return u && u.id !== me.id ? u.id : null; }
  function msgs(changes) {
    var out = [], now = new Date().toISOString();
    var mk = function (an, typ, titel, text, ctx, ref) { var id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), d = { id: id, an: an, von: me.kuerzel, typ: typ, titel: titel, text: text, ctx: ctx || '', ref: ref || {}, at: now };
      out.push({ e: { typ: 'msg', id: id, daten: d, an: uid(an) }, j: '' }); };
    // ein unerwarteter Eintrag darf nie das Speichern blockieren: Fehler betreffen nur die eine Nachricht
    changes.forEach(function (c) { try { msgOne(c); } catch (er) { if (window.console) console.warn('Nachricht nicht erzeugt für', c.e && c.e.typ, c.e && c.e.id, er); } });
    return out;
    function msgOne(c) {
      var e = c.e, k = key(e), old = null;
      try { old = sent[k] ? JSON.parse(sent[k])[0] : null; } catch (er) { old = null; }
      if (!e.daten) return;
      // Zuweisungen und @-Erwähnungen benachrichtigt der Server selbst (zuverlässig, auch per Mail)
      if (e.typ === 'task' && false) {
        var x = e.daten;
        if (x.owner && x.owner !== me.kuerzel && uid(x.owner) && (!old || old.owner !== x.owner))
          mk(x.owner, 'zuweisung', me.kuerzel + ' hat dir eine Aufgabe gegeben: ' + x.title, 'Aufgabe „' + x.title + '“' + (x.proj && x.proj !== 'Ohne Projekt' ? ' im Projekt „' + x.proj + '“' : '') + (x.due ? ', fällig ' + x.due.slice(8, 10) + '.' + x.due.slice(5, 7) + '.' : '') + '.', x.proj, { task: x.id });
      } else if (e.typ === 'pmem') {
        var was = (old || []).map(function (m) { return m[0]; }), pn = (ec.PNAME_OF && ec.PNAME_OF[e.id]) || e.id;
        (e.daten || []).forEach(function (m) { if (m[0] !== me.kuerzel && uid(m[0]) && was.indexOf(m[0]) < 0)
          mk(m[0], 'projekt', me.kuerzel + ' hat dich in das Projekt „' + pn + '“ aufgenommen', 'Rolle: ' + (m[1] || 'Bearbeiter') + '. Das Projekt steht ab jetzt unter Projekte.', pn, { proj: e.id }); });
      } else if (e.typ === 'st_antraege') {
        var a = e.daten, o0 = old || {};
        if (!old && a.von === me.kuerzel && a.status === 'eingereicht' && uid(a.an))
          mk(a.an, 'antrag', me.kuerzel + ' hat einen Projektantrag eingereicht: ' + a.titel, [a.anlass, a.ziel ? 'Ziel: ' + a.ziel : '', a.nutzen ? 'Nutzen: ' + a.nutzen : '', a.aufwand ? 'Aufwand: ' + a.aufwand : '', a.start ? 'Wunschstart: ' + a.start : '', a.zone ? 'Einordnung: ' + a.zone : ''].filter(Boolean).join(' · '), 'Projektantrag', { antrag: a.id });
        else if (old && o0.status !== a.status) {
          if (a.an === me.kuerzel && uid(a.von) && ['rueckfrage', 'genehmigt', 'abgelehnt'].indexOf(a.status) >= 0)
            mk(a.von, 'antrag', { rueckfrage: me.kuerzel + ' hat eine Rückfrage zu deinem Antrag „' + a.titel + '“', genehmigt: me.kuerzel + ' hat deinen Antrag „' + a.titel + '“ genehmigt', abgelehnt: me.kuerzel + ' hat deinen Antrag „' + a.titel + '“ abgelehnt' }[a.status],
              { rueckfrage: 'Frage: „' + (a.frage || '') + '“. Antworten unter Projekte › Meine Anträge.', genehmigt: 'Das Projekt „' + a.titel + '“ ist angelegt, du bist Projektleitung.', abgelehnt: a.grund ? 'Begründung: „' + a.grund + '“' : 'Ohne Begründung.' }[a.status], 'Projektantrag', a.status === 'genehmigt' && a.proj ? { proj: a.proj } : {});
          else if (a.von === me.kuerzel && a.status === 'bewertung' && uid(a.an))
            mk(a.an, 'antrag', me.kuerzel + ' hat deine Rückfrage zu „' + a.titel + '“ beantwortet', 'Antwort: „' + (a.antwort || '') + '“', 'Projektantrag', { antrag: a.id });
        }
      } else if (e.typ === 'st_mtgBy') {
        var mt = e.daten, wasW = (old && old.who) || [];
        (mt.who || []).forEach(function (w) { if (w !== me.kuerzel && uid(w) && wasW.indexOf(w) < 0)
          mk(w, 'besprechung', me.kuerzel + ' lädt dich ein: ' + mt.title, 'Am ' + mt.day.slice(8, 10) + '.' + mt.day.slice(5, 7) + '.' + mt.day.slice(0, 4) + ' um ' + mt.time + (mt.proj && mt.proj !== 'Ohne Projekt' ? ' · Projekt „' + mt.proj + '“' : '') + ((mt.agenda || []).length ? ' · Tagesordnung: ' + mt.agenda.join(', ') : '') + '. Steht unter Meine Arbeit › Besprechungen.', mt.proj, { mtg: mt.id }); });
      } else if (e.typ === 'st_comments' && false) {
        var oldS = (old || []).map(function (z) { return JSON.stringify(z); });
        (e.daten || []).forEach(function (cm) {
          if (oldS.indexOf(JSON.stringify(cm)) >= 0) return;
          var who = Array.isArray(cm) ? cm[0] : (cm && (cm.who || cm.von)), text = Array.isArray(cm) ? cm[2] : (cm && (cm.text || cm.t)) || '';
          if (who !== me.kuerzel || !text) return;
          (window.EC_USERS || []).forEach(function (u) {
            if (u.id === me.id) return;
            var first = (u.name || '').split(' ')[0];
            if (text.indexOf('@' + u.kuerzel) >= 0 || (first && new RegExp('@' + first + '\\b', 'i').test(text))) {
              var t0 = ec.TASK[e.id];
              mk(u.kuerzel, 'erwaehnung', me.kuerzel + ' hat dich erwähnt' + (t0 ? ': ' + t0.title : ''), text, t0 ? t0.proj : '', t0 ? { task: e.id } : {});
            }
          });
        });
      }
    }
  }

  // Änderungen senden
  function push() {
    if (!loaded || busy) return Promise.resolve();
    try { return pushInner(); } catch (er) { lastErr = 'interner Fehler (' + ((er && er.message) || er) + ')'; setStatus(false); if (window.console) console.error(er); return Promise.resolve(); }
  }
  function pushInner() {
    var snap = snapshot(), changes = [];
    Object.keys(snap).forEach(function (k) { var e = snap[k], j = ser(e); if (sent[k] !== j) {
      // Ausgangsstand mitschicken: hat jemand anderes inzwischen gespeichert, führt der Server feldweise zusammen
      if (sent[k]) { try { var v = JSON.parse(sent[k])[0]; if (v && typeof v === 'object' && !Array.isArray(v)) { e = Object.assign({}, e, { vorher: v }); } } catch (er) { /* ohne Ausgangsstand */ } }
      changes.push({ e: e, j: j }); } });
    changes = changes.concat(msgs(changes));
    Object.keys(sent).forEach(function (k) { if (!snap[k] && sent[k] !== null) { var p = k.split('|'); changes.push({ e: { typ: p[0], id: p.slice(1).join('|'), daten: null }, j: null }); } });
    if (!changes.length) return Promise.resolve();
    busy = true;
    return req('POST', 'sync', { aenderungen: changes.map(function (c) { return c.e; }) })
      .then(function (r) { if (offenGemerkt) { offenGemerkt = false; OFF.del('offen'); } changes.forEach(function (c) { if (c.e.typ === 'msg') return; if (c.j === null) delete sent[key(c.e)]; else sent[key(c.e)] = c.j; });
        if (r && r.zurueck && r.zurueck.length) zurueckholen(r.zurueck);
        if (r && r.abgelehnt) { lastErr = (r.gruende && r.gruende.length) ? r.gruende.join(' · ') : r.abgelehnt + (r.abgelehnt === 1 ? ' Änderung' : ' Änderungen') + ' ohne Berechtigung'; setStatus(false); if (app && r.gruende && r.gruende.length) app.setState({ pMsg: r.gruende[0], calMsg: r.gruende[0], boardMsg: r.gruende[0] }); } else setStatus(true);
        if (app && r && !r.abgelehnt && r.hinweise && r.hinweise.length) app.setState({ pMsg: r.hinweise[0], mbrMsg: r.hinweise[0] }); })
      .catch(function (e) {
        if (netzWeg(e) && me) { var basis = {}; changes.forEach(function (c) { var k = key(c.e); basis[k] = sent[k] === undefined ? null : sent[k]; });
          offenGemerkt = true; OFF.set('offen', { uid: me.id, zeit: new Date().toISOString(), aenderungen: changes.filter(function (c) { return c.e.typ !== 'msg'; }).map(function (c) { return c.e; }), basis: basis }); }
        onErr(e);
      }).then(function () { busy = false; });
  }
  var offenGemerkt = false;
  // Beim Start: was beim letzten Mal ohne Netz liegen blieb, wieder als ungesendete Änderung einsetzen (der nächste Abgleich schickt es)
  function offenZurueck() {
    return OFF.get('offen').then(function (v) {
      if (!v || v.uid !== me.id || !v.aenderungen || !v.aenderungen.length) return;
      var objs = v.aenderungen.map(function (e) { return e.daten === null ? { typ: e.typ, id: e.id, geloescht: true } : { typ: e.typ, id: e.id, daten: e.daten }; });
      applyAll(objs);
      objs.forEach(function (o) { var k = o.typ + '|' + o.id, b = v.basis ? v.basis[k] : null; if (b === null || b === undefined) delete sent[k]; else sent[k] = b; });
      offenGemerkt = true;
      app.setState({ rev: (app.state.rev || 0) + 1 });
    });
  }

  // Vom Server abgelehnte Änderungen: dessen gültigen Stand übernehmen (sonst würde der Browser den abgelehnten Stand immer wieder schicken)
  function zurueckholen(list) {
    var sn = snapshot();
    list.forEach(function (o) { var k = o.typ + '|' + o.id; if (sn[k]) sent[k] = ser(sn[k]); });  // lokale Änderung gilt als verworfen
    var changed = applyAll(list.map(function (o) { return o.geloescht ? { typ: o.typ, id: o.id, geloescht: true } : { typ: o.typ, id: o.id, daten: o.daten, version: o.version }; }));
    var sn2 = snapshot();
    list.forEach(function (o) { var k = o.typ + '|' + o.id; if (sn2[k]) sent[k] = ser(sn2[k]); else delete sent[k]; });
    if (changed) app.setState({ rev: (app.state.rev || 0) + 1 });
  }

  // Änderungen holen und anwenden
  var vorrat = null, vorratAlt = null, vorratT = null;   // Datenstand wie vom Server (neu aufgebaut ab dem Start); vorratAlt = gemerkter Stand für den Start ohne Netz
  function vorratMerken(list) {
    if (!vorrat || !me) return;
    list.forEach(function (o) { var k = o.typ + '|' + o.id; if (o.geloescht) delete vorrat.objekte[k]; else vorrat.objekte[k] = o; });
    vorrat.version = version; vorrat.zeit = new Date().toISOString();
    clearTimeout(vorratT); vorratT = setTimeout(function () { OFF.set('daten', vorrat); }, 1500);
  }
  function pull(initial) {
    if (busy && !initial) return Promise.resolve();
    busy = true;
    return req('GET', 'sync?seit=' + version).then(function (r) {
      var changed = applyAll(r.objekte || []);
      version = r.version || version;
      if ((r.objekte || []).length) vorratMerken(r.objekte);
      if (offlineSeit) { offlineSeit = null; lastErr = ''; }
      setStatus(true);
      busy = false;
      if (changed) app.setState({ rev: (app.state.rev || 0) + 1 });
      if (r.mehr) return pull(initial);
    }).catch(function (e) {
      busy = false;
      // Start ohne Netz: gemerkten Stand derselben Person anzeigen; Änderungen gehen raus, sobald wieder Netz da ist
      if (initial && netzWeg(e) && vorratAlt && vorratAlt.version) {
        vorrat = vorratAlt; vorratAlt = null;
        applyAll(Object.keys(vorrat.objekte).map(function (k) { return vorrat.objekte[k]; }));
        version = vorrat.version; offlineSeit = new Date(vorrat.zeit || Date.now());
      }
      onErr(e);
    });
  }

  function applyAll(list) {
    if (!list.length) return false;
    var s = app.state, patch = {}, maps = {}, lists = {}, projs = null, todos = null, er = s.erst || {};
    // Lokale, noch nicht gesendete Änderungen gewinnen: sonst überschreibt das Echo eines älteren Stands
    // (z. B. die eigene vorige Speicherung) eine Änderung, die gerade erst gemacht wurde.
    var snap0 = loaded ? snapshot() : {}, skip = {};
    list.forEach(function (o) {
      var k = o.typ + '|' + o.id, gel = !!o.geloescht, d = gel ? null : o.daten;
      if (snap0[k] && sent[k] !== undefined && sent[k] !== ser(snap0[k])) { skip[k] = true; return; }
      // interne Beispieldaten nie überschreiben (gleiche IDs wie Server-Objekte wären ein Zufall)
      if ((o.typ === 'task' && ec.demoTasks[o.id]) || ((o.typ === 'proj' || o.typ === 'pmem') && ec.demoProj[o.id])) return;
      if (o.typ === 'task') {
        var x = ec.TASK[o.id];
        if (gel) { if (x) { var i = ec.TASKS.indexOf(x); if (i >= 0) ec.TASKS.splice(i, 1); delete ec.TASK[o.id]; } }
        else { var y = inn(d); if (y && typeof y === 'object' && !y.id) y.id = o.id; y.mine = y.owner === 'Du'; if (x) { Object.keys(x).forEach(function (kk) { if (!(kk in y)) delete x[kk]; }); Object.assign(x, y); } else { ec.TASKS.push(y); ec.TASK[o.id] = y; } }
      } else if (o.typ === 'wissen') {
        var W = ec.WISSEN, wi = W.findIndex(function (z) { return z.id === o.id; });
        if (gel) { if (wi >= 0) W.splice(wi, 1); } else { var wv = inn(d); if (wi >= 0) W[wi] = wv; else W.unshift(wv); }
      } else if (o.typ === 'proj') {
        projs = projs || (s.uprojs || []).slice();
        var idx = projs.findIndex(function (u) { return u.key === o.id; });
        if (gel) { if (idx >= 0) projs.splice(idx, 1); }
        else { var u = inn(d); regProj(u); if (idx >= 0) projs[idx] = u; else projs.push(u); }
      } else if (o.typ === 'pmem') { if (gel) delete ec.PMEMBERS[o.id]; else ec.PMEMBERS[o.id] = inn(d); }
      else if (o.typ === 'datei') { if (!gel) ec.FILE_URL[o.id] = d; }
      else if (o.typ === 'msg') { maps.ecMsgs = maps.ecMsgs || Object.assign({}, s.ecMsgs || {}); if (gel) delete maps.ecMsgs[o.id]; else { var mm = inn(d); mm.toMe = mm.an === 'Du'; mm.from = mm.von; maps.ecMsgs[o.id] = mm; } }
      else if (o.typ.indexOf('st_') === 0) { var mk = o.typ.slice(3); maps[mk] = maps[mk] || Object.assign({}, s[mk] || {}); if (gel) delete maps[mk][o.id]; else maps[mk][o.id] = inn(d); }
      else if (o.typ === 'sl') { if (gel) return; if (ITEM_LISTS.indexOf(o.id) >= 0) {
          // alter Stand (ganze Liste): Einträge übernehmen, die Gesamtliste wird beim nächsten Senden gelöscht
          lists[o.id] = lists[o.id] || (s[o.id] || []).slice(); inn(d).forEach(function (it) { var f0 = idOf(it); if (!lists[o.id].some(function (z) { return idOf(z) === f0; })) lists[o.id].push(it); }); sent[k] = 'alt'; return; }
        patch[o.id] = inn(d); }
      else if (o.typ.indexOf('li_') === 0) { var lk = o.typ.slice(3); lists[lk] = lists[lk] || (s[lk] || []).slice(); var at = lists[lk].findIndex(function (z) { return idOf(z) === o.id; });
        if (gel) { if (at >= 0) lists[lk].splice(at, 1); } else { var nv = inn(d); ITEM_ID.set(nv, o.id); if (at >= 0) lists[lk][at] = nv; else lists[lk].push(nv); } }
      else if (o.typ === 'pref') { var pk = o.id.slice(me.id.length + 1); if (gel) return; if (pk.indexOf('erst.') === 0) { if (s.erst && s.erst.stage) { er = Object.assign({}, er, pk === 'erst.tiles' ? { tiles: d } : { note: d }); patch.erst = er; } } else patch[pk] = d; }
      else if (o.typ === 'todo') { todos = todos || (er.tasks || []).slice(); var tid = o.id.slice(me.id.length + 1), ti = todos.findIndex(function (z) { return String(z.id) === tid; }); if (gel) { if (ti >= 0) todos.splice(ti, 1); } else if (ti >= 0) todos[ti] = d; else todos.push(d); }
      // gesendeten Stand angleichen, damit nichts zurückgeschickt wird
      if (gel) delete sent[k];
    });
    Object.keys(maps).forEach(function (mk) { patch[mk] = maps[mk]; });
    Object.keys(lists).forEach(function (lk) { patch[lk] = lists[lk]; });
    if (projs) patch.uprojs = projs;
    if (todos && s.erst && s.erst.stage) { er = Object.assign({}, patch.erst || er, { tasks: todos }); patch.erst = er; }
    Object.assign(app.state, patch);
    // nach dem Übernehmen: aktuellen Stand als „gesendet“ merken
    var snap = snapshot();
    list.forEach(function (o) { var k = o.typ + '|' + o.id; if (snap[k] && !skip[k]) sent[k] = ser(snap[k]); });
    return true;
  }

  function regProj(u) {
    var reg = function (l, parent) { l.forEach(function (n) { n.children = n.children || []; n.tasks = n.tasks || []; ec.NODE[n.id] = n; ec.PARENT[n.id] = parent; reg(n.children, n.id); }); };
    var flat = []; (function f(l) { l.forEach(function (n) { flat.push(n); f(n.children || []); }); })(u.tree || []);
    reg(u.tree || [], null); u.nodes = flat;
    ec.PTREE_OF[u.key] = u.tree || []; ec.PK_OF[u.name] = u.key; ec.PL_OF[u.key] = u.pl || 'Du'; ec.PCODE[u.name] = u.code;
  }

  function onErr(e) {
    if (e && e.status === 401) { lastErr = 'Sitzung abgelaufen'; setStatus(false); setTimeout(function () { location.reload(); }, 1500); return; }
    lastErr = netzWeg(e) ? 'offline' + (offlineSeit && vorrat && vorrat.zeit ? ' (Stand ' + new Date(vorrat.zeit).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ')' : '') + ', wird gesendet, sobald wieder Netz da ist' : ((e && e.message) || 'keine Verbindung');
    setStatus(false);
  }
  function setStatus(ok) {
    online = ok;
    if (!statusEl) { statusEl = document.createElement('div'); statusEl.setAttribute('role', 'status'); statusEl.style.cssText = 'position:fixed;left:12px;bottom:10px;z-index:9999;padding:3px 10px;border-radius:999px;font:12px Segoe UI,system-ui,sans-serif;pointer-events:none;transition:opacity .4s'; document.body.appendChild(statusEl); }
    statusEl.textContent = ok ? '● gespeichert' : '● nicht gespeichert – ' + lastErr;
    statusEl.style.background = ok ? '#DFF6DD' : '#FDE7E9'; statusEl.style.color = ok ? '#0E4F0E' : '#A4262C'; statusEl.style.opacity = ok ? '0.75' : '1';
    // „gespeichert“ nur kurz zeigen, damit es keinen Inhalt verdeckt; Fehler bleiben sichtbar
    clearTimeout(setStatus._t); if (ok) setStatus._t = setTimeout(function () { if (online) statusEl.style.opacity = '0'; }, 2000);
  }

  // Dateien beim Anhängen auf den Server laden
  function hookFiles() {
    var orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (obj) {
      var u = orig(obj);
      if (typeof File !== 'undefined' && obj instanceof File) {
        var fd = new FormData(); fd.append('datei', obj, obj.name);
        fetch(API + 'dateien', { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
          if (!j.url) return; var url = j.url.replace(/^\//, ''); Object.keys(ec.FILE_URL).forEach(function (k) { if (ec.FILE_URL[k] === u) ec.FILE_URL[k] = url; }); push();
        }).catch(onErr);
      }
      return u;
    };
  }

  window.ecSync = {
    start: function (user, appInst) {
      me = user; app = appInst; ec = window.__ec;
      // Beispieldaten des Entwurfs nie speichern
      ec.demoTasks = {}; ec.TASKS.forEach(function (x) { ec.demoTasks[x.id] = 1; });
      ec.demoProj = {}; Object.keys(ec.PMEMBERS).forEach(function (k) { ec.demoProj[k] = 1; }); (app.state.uprojs || []).forEach(function (u) { ec.demoProj[u.key] = 1; });
      // Ausgangsstand gilt als „schon gesendet“
      var snap = snapshot(); Object.keys(snap).forEach(function (k) { sent[k] = ser(snap[k]); });
      hookFiles();
      return OFF.get('daten').then(function (v) { vorratAlt = v && v.uid === me.id && v.objekte ? v : null; vorrat = { uid: me.id, version: 0, objekte: {} }; })
        .then(function () { return pull(true); }).then(offenZurueck).then(function () {
        loaded = true;
        // Optionale Standard-Oberfläche der Firma (nur Startwert, keine Sperre): nur Firmenmitglieder fragen (nicht Gäste: die Vorgabe gilt für Mitarbeiter); ohne Antwort oder bei Fehler gilt „keine Vorgabe“
        return (window.EC_FIRMA && !(me && me.rolle === 'gast') ? req('GET', 'firma/oberflaeche').then(function (r) { return r && r.vorhanden ? { daten: r.daten, geaendert_am: r.geaendert_am } : null; }, function () { return null; }) : Promise.resolve(null)).then(function (fv) {
        app.setState({ firmaVorgabe: fv, ecLoaded: true });  // erst jetzt weiß die App, ob das Konto neu ist und ob die Firma eine Oberfläche vorschlägt (Startfragen)
        setInterval(push, 1200);
        setInterval(function () { push().then(function () { return pull(false); }); }, 4000);
        window.addEventListener('beforeunload', function () { var snap2 = snapshot(), ch = []; Object.keys(snap2).forEach(function (k) { if (sent[k] !== ser(snap2[k])) ch.push(snap2[k]); }); if (ch.length && navigator.sendBeacon) navigator.sendBeacon(API + 'sync-beacon', new Blob([JSON.stringify({ aenderungen: ch })], { type: 'application/json' })); });
        });
      });
    },
    // Einladungslink aus der App beim Server anmelden (Code aus dem Link ist der Schlüssel)
    invite: function (o) {
      if (!o || !o.c || window.__ecInv && window.__ecInv[o.c]) return; window.__ecInv = window.__ecInv || {}; window.__ecInv[o.c] = 1;
      var days = 7; try { days = Math.max(1, Math.round((new Date(o.exp) - new Date()) / 864e5)); } catch (e) { /* Standard */ }
      req('POST', 'einladungen', { code: 'ec-' + o.c, rolle: /Gast/.test(o.r || '') ? 'gast' : 'nutzer', projekt: o.s === 'projekt' ? o.k : null, projektRolle: o.r || null, tage: days, max: o.max || 0, domain: o.d || null })
        .then(function (j) { window.__ecInv[o.c] = j.code; window.__ecInvMap = window.__ecInvMap || {}; window.__ecInvMap[o.c] = j.code; }).catch(onErr);
    },
    maps: SHARED_MAPS.slice(), lists: SHARED_LISTS.slice(), items: ITEM_LISTS.slice(),
    pushNow: function () { return push(); },
    // Abmelden: Daten dieses Kontos vom Gerät entfernen (Programm-Cache bleibt, er enthält nichts Persönliches)
    offlineLeeren: function () { vorrat = vorratAlt = null; clearTimeout(vorratT); return OFF.leeren(); },
    istOffline: function () { return !!offlineSeit; },
    // Diagnose: was erfasst ist und was als gesendet gilt
    debug: function (re) { var sn = snapshot(), o = {}; Object.keys(sn).concat(Object.keys(sent)).forEach(function (k) { if (!re || re.test(k)) o[k] = { jetzt: sn[k] ? ser(sn[k]).slice(0, 160) : null, gesendet: sent[k] === undefined ? undefined : String(sent[k]).slice(0, 160) }; }); return o; },
    pullNow: function () { return pull(false); },
    req: req
  };
})();
