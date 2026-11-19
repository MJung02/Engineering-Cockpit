/* Engineering Cockpit – Start der echten App: Anmeldung, Registrierung, Einladung, dann App + Abgleich. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PAL = ['#0F6CBD', '#0E7A6E', '#5B2D90', '#A33F06', '#8A3707', '#2B5797', '#107C10', '#C239B3', '#004E8C', '#8E562E', '#5B5FC7', '#A4262C'];

  function inviteFromUrl() {
    var m = /[#&?]einladung=([A-Za-z0-9_-]+)/.exec(location.href);
    if (!m) return null;
    try { var b = m[1].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; var o = JSON.parse(decodeURIComponent(escape(atob(b)))); return { code: 'ec-' + o.c, info: o }; }
    catch (e) { return { code: m[1], info: null }; }
  }

  function show(mode, st) {
    var inv = inviteFromUrl();
    $('login').hidden = false; $('app').hidden = true;
    var reg = mode === 'reg';
    $('lg-title').textContent = st.ersterStart ? 'Willkommen im Engineering Cockpit' : (reg ? 'Konto anlegen' : 'Anmelden');
    $('lg-sub').textContent = st.ersterStart ? 'Du bist der erste Nutzer und wirst Admin. Lege dein Konto an.' : (inv ? (inv.info ? (inv.info.by || 'Ein Kollege') + ' lädt dich ein' + (inv.info.n ? ' in „' + inv.info.n + '“' : '') + (inv.info.r ? ' als ' + inv.info.r : '') + '.' : 'Du hast einen Einladungslink.') + (reg ? '' : ' Schon ein Konto? Dann einfach anmelden.') : 'Mit deiner E-Mail-Adresse und deinem Passwort.');
    $('lg-name-row').hidden = !reg; $('lg-pw2-row').hidden = !reg;
    $('lg-go').textContent = reg ? 'Konto anlegen' : 'Anmelden';
    $('lg-switch').textContent = reg ? 'Ich habe schon ein Konto – anmelden' : 'Neu hier? Konto anlegen' + (inv || st.ersterStart ? '' : ' (nur mit Einladungslink)');
    $('lg-switch').hidden = !!st.ersterStart;
    $('lg-msg').textContent = '';
    $('lg-form').onsubmit = function (e) {
      e.preventDefault();
      var email = $('lg-email').value.trim(), pw = $('lg-pw').value, msg = $('lg-msg');
      msg.textContent = '';
      if (reg && pw !== $('lg-pw2').value) { msg.textContent = 'Die Passwörter stimmen nicht überein.'; return; }
      $('lg-go').disabled = true;
      var body = reg ? { email: email, name: $('lg-name').value.trim(), passwort: pw, einladung: inv ? inv.code : null } : { email: email, passwort: pw };
      ecSync.req('POST', reg ? 'auth/registrieren' : 'auth/anmelden', body).then(function (r) { start(r.benutzer, inv, r); })
        .catch(function (er) { msg.textContent = er.message; $('lg-go').disabled = false; });
    };
    $('lg-switch').onclick = function () { show(reg ? 'login' : 'reg', st); };
    setTimeout(function () { (reg ? $('lg-name') : $('lg-email')).focus(); }, 30);
  }

  function start(me, inv, regResult) {
    $('login').hidden = true; $('app').hidden = false; $('app').innerHTML = '<div id="dc-loading">Daten werden geladen …</div>';
    ecSync.req('GET', 'benutzer').then(function (users) {
      window.EC_USERS = users.map(function (u, i) { return { id: u.id, name: u.name, kuerzel: u.kuerzel, email: u.email, rolle: u.rolle, ich: u.id === me.id }; });
      var AV = (window.__ec && window.__ec.AV) || {};
      users.forEach(function (u, i) { if (!AV[u.kuerzel]) AV[u.kuerzel] = PAL[i % PAL.length]; });
      var EC = window.__ec || {};
      users.forEach(function (u) { if (u.id === me.id) return; if (EC.DIR && !EC.DIR.some(function (d) { return d[0] === u.kuerzel; })) EC.DIR.push([u.kuerzel, u.email]); if (EC.NT_PEOPLE && EC.NT_PEOPLE.indexOf(u.kuerzel) < 0) EC.NT_PEOPLE.push(u.kuerzel); });
      window.ecMe = me;
      // Beispielinhalte der Vorlage entfernen, Personen und Team aus echten Benutzern
      window.__ec.reset(users.map(function (u) { return { id: u.id, name: u.name, kuerzel: u.kuerzel, email: u.email, rolle: u.rolle }; }), me);
      // Einladungslink ist schon vom Server-Login verarbeitet: aus der Adresszeile nehmen, sonst startet die Vorlage ihre simulierte Anmeldung
      try { if (/einladung=/.test(location.href)) history.replaceState(null, '', location.pathname); } catch (e) { /* egal */ }
      var app = $('app'); app.innerHTML = '';
      var inst = dcMount(window.__dcComponent, window.__dcProps, document.getElementById('dc-template'), app);
      // volle Oberfläche der Vorlage, aber leer: keine Projekte, keine fertigen Dashboard-Kacheln
      var dh = {}; (inst.state.dOrder || []).forEach(function (k) { dh[k] = true; });
      inst.setState({ erst: null, erVia: null, screen: 'start', team: 'alle', inSel: null, proj: null, panel: null, dHidden: dh, editDash: false, porder: [], akSup: '', nodeCo: {}, coOv: {},
        prof: Object.assign({}, inst.state.prof, { title: '', site: '', phone: '', levels: {}, extra: [], certs: [] }) });
      return ecSync.start(me, inst).then(function () {
        if (inst.state.erst && !inst.state.erst.stage) inst.setState({ erst: null });
        if (regResult && regResult.projekt) {
          var k = regResult.projekt.key, PM = window.__ec.PMEMBERS;
          PM[k] = (PM[k] || []).filter(function (m) { return m[0] !== 'Du'; }).concat([['Du', regResult.projekt.rolle || 'Bearbeiter', '', '–']]);
          var u = (inst.state.uprojs || []).find(function (x) { return x.key === k; });
          if (u) { u.members = (u.members || []).filter(function (m) { return m !== 'Du'; }).concat(['Du']); inst.openProject(k); }
        }
        try { if (/einladung=/.test(location.href)) history.replaceState(null, '', location.pathname); } catch (e) { /* egal */ }
      });
    }).catch(function (e) { $('app').innerHTML = '<div id="dc-loading">Start fehlgeschlagen: ' + (e.message || e) + '. Bitte Seite neu laden.</div>'; });
  }

  window.ecLogout = function () {
    (window.ecSync && ecSync.pushNow ? ecSync.pushNow() : Promise.resolve()).then(function () { return ecSync.req('POST', 'auth/abmelden'); }).then(function () { location.href = location.pathname; }, function () { location.reload(); });
  };

  window.addEventListener('DOMContentLoaded', function () {
    ecSync.req('GET', 'status').then(function (st) {
      window.EC_FIRMA = st.firma || ''; window.EC_CHEF = st.freigeber || '';
      return ecSync.req('GET', 'auth/ich').then(function (r) { start(r.benutzer, inviteFromUrl(), null); }, function () { show(st.ersterStart || inviteFromUrl() ? 'reg' : 'login', st); });
    }).catch(function () { $('login').hidden = false; $('lg-msg').textContent = 'Server nicht erreichbar. Läuft START_COCKPIT?'; });
  });
})();
