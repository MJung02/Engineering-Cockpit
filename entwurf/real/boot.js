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

  function resetTokenFromUrl() { var m = /[#&?]neues-passwort=([A-Za-z0-9_-]+)/.exec(location.href); return m ? m[1] : null; }

  // Ansichten: login, reg, forgot (Passwort vergessen), reset (neues Passwort über Link)
  function show(mode, st, info) {
    var inv = inviteFromUrl(), reg = mode === 'reg', forgot = mode === 'forgot', reset = mode === 'reset';
    $('login').hidden = false; $('app').hidden = true;
    $('lg-title').textContent = reset ? 'Neues Passwort setzen' : (forgot ? 'Passwort vergessen' : (st.ersterStart ? 'Willkommen im Engineering Cockpit' : (reg ? 'Konto anlegen' : 'Anmelden')));
    $('lg-sub').textContent = reset ? 'Für ' + (info && info.name ? info.name + ' (' + info.email + ')' : 'dein Konto') + '. Mindestens 10 Zeichen, Buchstaben und eine Ziffer.'
      : forgot ? 'Gib deine E-Mail ein. Ein Admin bekommt Bescheid und schickt dir einen Link zum Zurücksetzen.'
      : st.ersterStart ? 'Du bist der erste Nutzer und wirst Admin. Lege dein Konto an.' : (inv ? (inv.info ? (inv.info.by || 'Ein Kollege') + ' lädt dich ein' + (inv.info.n ? ' in „' + inv.info.n + '“' : '') + (inv.info.r ? ' als ' + inv.info.r : '') + '.' : 'Du hast einen Einladungslink.') + (reg ? '' : ' Schon ein Konto? Dann einfach anmelden.') : 'Mit deiner E-Mail-Adresse und deinem Passwort.');
    $('lg-name-row').hidden = !reg; $('lg-pw2-row').hidden = !(reg || reset); $('lg-pw-row').hidden = forgot; $('lg-email-row').hidden = reset;
    $('lg-email').required = !reset; $('lg-pw').required = !forgot; $('lg-pw2').required = reg || reset;
    $('lg-pw').autocomplete = reg || reset ? 'new-password' : 'current-password';
    $('lg-pw-label').firstChild.nodeValue = reset ? 'Neues Passwort' : 'Passwort';
    $('lg-go').textContent = reset ? 'Passwort speichern' : (forgot ? 'Admin benachrichtigen' : (reg ? 'Konto anlegen' : 'Anmelden'));
    $('lg-switch').textContent = forgot || reset ? 'Zurück zur Anmeldung' : (reg ? 'Ich habe schon ein Konto – anmelden' : 'Neu hier? Konto anlegen' + (inv || st.ersterStart ? '' : ' (nur mit Einladungslink)'));
    $('lg-switch').hidden = !!st.ersterStart && !forgot && !reset;
    $('lg-forgot').hidden = reg || forgot || reset || !!st.ersterStart;
    // Anmeldewege: eingerichtete als Knopf, noch nicht eingerichtete ausgegraut (Hinweis für Admins)
    var sb = $('lg-sso'), list = (st.ssoAlle || (st.sso || []).map(function (p) { return { id: p.id, label: p.label, bereit: true }; }));
    var ICON = { microsoft: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="6.5" height="6.5" fill="#F25022"/><rect x="8.5" y="1" width="6.5" height="6.5" fill="#7FBA00"/><rect x="1" y="8.5" width="6.5" height="6.5" fill="#00A4EF"/><rect x="8.5" y="8.5" width="6.5" height="6.5" fill="#FFB900"/></svg>',
      google: '<b style="font-size:15px;color:#4285F4">G</b>', apple: '<b style="font-size:15px">A</b>', facebook: '<b style="font-size:15px;color:#1877F2">f</b>' };
    var NAME = { microsoft: 'Microsoft', google: 'Google', apple: 'Apple', facebook: 'Facebook' };
    sb.hidden = forgot || reset || !list.length;
    sb.innerHTML = list.length ? '<div class="lg-or"><span>oder</span></div>' + list.map(function (p) {
      var txt = 'Mit ' + (NAME[p.id] || p.label) + ' ' + (reg ? 'registrieren' : 'anmelden');
      return p.bereit ? '<a class="lg-sso-btn" href="api/v1/auth/sso/' + p.id + '/start' + (inv ? '?einladung=' + encodeURIComponent(inv.code) : '') + '"><span class="lg-ic">' + (ICON[p.id] || '') + '</span>' + txt + '</a>'
        : '<span class="lg-sso-btn off" aria-disabled="true" title="Noch nicht eingerichtet: Ein Admin trägt die Zugangsdaten unter Verwaltung › Anmeldung (SSO) ein."><span class="lg-ic">' + (ICON[p.id] || '') + '</span>' + txt + '<small>noch nicht eingerichtet</small></span>';
    }).join('') : '';
    $('lg-msg').textContent = ''; $('lg-msg').className = ''; $('lg-go').disabled = false;
    $('lg-form').onsubmit = function (e) {
      e.preventDefault();
      var email = $('lg-email').value.trim(), pw = $('lg-pw').value, msg = $('lg-msg');
      msg.textContent = ''; msg.className = '';
      if ((reg || reset) && pw !== $('lg-pw2').value) { msg.textContent = 'Die Passwörter stimmen nicht überein.'; return; }
      $('lg-go').disabled = true;
      if (forgot) {
        ecSync.req('POST', 'auth/passwort-vergessen', { email: email }).then(function (r) { msg.className = 'ok'; msg.textContent = r.hinweis; })
          .catch(function (er) { msg.textContent = er.message; }).then(function () { $('lg-go').disabled = false; });
        return;
      }
      if (reset) {
        ecSync.req('POST', 'auth/passwort-neu', { token: resetTokenFromUrl(), passwort: pw }).then(function (r) {
          try { history.replaceState(null, '', location.pathname); } catch (er) { /* egal */ }
          show('login', st); $('lg-email').value = r.email || ''; $('lg-msg').className = 'ok'; $('lg-msg').textContent = r.hinweis; $('lg-pw').focus();
        }).catch(function (er) { msg.textContent = er.message; $('lg-go').disabled = false; });
        return;
      }
      var body = reg ? { email: email, name: $('lg-name').value.trim(), passwort: pw, einladung: inv ? inv.code : null } : { email: email, passwort: pw };
      ecSync.req('POST', reg ? 'auth/registrieren' : 'auth/anmelden', body).then(function (r) { if (reg) start(r.benutzer, inv, r); else startWithInvite(r.benutzer, inv); })
        .catch(function (er) { msg.textContent = er.message; $('lg-go').disabled = false; });
    };
    $('lg-switch').onclick = function () { if (reset) { try { history.replaceState(null, '', location.pathname); } catch (er) { /* egal */ } } show(forgot || reset ? 'login' : (reg ? 'login' : 'reg'), st); };
    $('lg-forgot').onclick = function () { var em = $('lg-email').value; show('forgot', st); $('lg-email').value = em; };
    setTimeout(function () { (reg ? $('lg-name') : (reset ? $('lg-pw') : $('lg-email'))).focus(); }, 30);
  }

  function hashVal(name) { var m = new RegExp('[#&]' + name + '(?:=([^&]*))?').exec(location.hash); return m ? decodeURIComponent(m[1] || '') : null; }
  function clearHash() { try { history.replaceState(null, '', location.pathname); } catch (e) { /* egal */ } }
  // Mit Projektlink, aber schon ein Konto: Einladung beim Server annehmen (macht zum Projektmitglied), dann starten
  function startWithInvite(me, inv) {
    if (!inv || !inv.code) return start(me, null, null);
    ecSync.req('POST', 'einladungen/' + encodeURIComponent(inv.code) + '/annehmen').then(function (r) { start(me, inv, r && r.projekt ? { projekt: r.projekt } : null); },
      function (er) { start(me, null, null); setTimeout(function () { alert('Einladung: ' + er.message); }, 600); });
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

  // Link zum Zurücksetzen in einen offenen Tab eingefügt: nur der #-Teil ändert sich, also neu starten
  window.addEventListener('hashchange', function () { if (resetTokenFromUrl()) location.reload(); });
  window.addEventListener('DOMContentLoaded', function () {
    ecSync.req('GET', 'status').then(function (st) {
      var rt = resetTokenFromUrl();
      if (rt) return ecSync.req('GET', 'auth/passwort-link?token=' + encodeURIComponent(rt)).then(function (info) { show('reset', st, info); }, function (er) { try { history.replaceState(null, '', location.pathname); } catch (e2) { /* egal */ } show('login', st); $('lg-msg').textContent = er.message; });
      window.EC_FIRMA = st.firma || ''; window.EC_CHEF = st.freigeber || ''; document.body.classList.toggle('ec-priv', !st.firma);
      var ssoErr = hashVal('anmeldefehler'), ssoOk = hashVal('sso-ok');
      if (ssoErr !== null) { clearHash(); show('login', st); $('lg-msg').textContent = ssoErr; return; }
      return ecSync.req('GET', 'auth/ich').then(function (r) {
        if (ssoOk !== null) { clearHash(); var pr = ssoOk ? ssoOk.split(':') : null; return start(r.benutzer, null, pr ? { projekt: { key: pr[0], rolle: pr.slice(1).join(':') || 'Bearbeiter' } } : null); }
        startWithInvite(r.benutzer, inviteFromUrl());
      }, function () { show(st.ersterStart || inviteFromUrl() ? 'reg' : 'login', st); });
    }).catch(function () { $('login').hidden = false; $('lg-msg').textContent = 'Server nicht erreichbar. Läuft START_COCKPIT?'; });
  });
})();
