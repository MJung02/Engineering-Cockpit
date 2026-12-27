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

  // Angaben zur Einladung im Link (vom Server): wer lädt wohin als wen ein, bis wann, und warum sie evtl. nicht mehr gilt
  var invInfo = null;
  function invLoad() {
    var inv = inviteFromUrl(); invInfo = null; if (!inv) return Promise.resolve();
    return ecSync.req('GET', 'einladungen/' + encodeURIComponent(inv.code)).then(function (r) { invInfo = r; },
      function () { invInfo = inv.info ? null : { ok: false, grund: 'Diese Einladung gibt es nicht (mehr). Bitte die Person, die dich eingeladen hat, um einen neuen Link.' }; });
  }
  function invDatum(iso) { return iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : ''; }
  function invSatz(i) {
    var was = i.ziel === 'projekt' ? 'Projekt „' + (i.zielName || '') + '“' + (i.rolleName ? ' als ' + i.rolleName : '') : (i.ziel === 'firma' ? 'die Firma „' + (i.zielName || '') + '“' : (i.ziel === 'team' ? 'das Team „' + (i.zielName || '') + '“' : 'das Engineering Cockpit'));
    return (i.von || 'Ein Kollege') + ' lädt dich ein: ' + was + '.' + (i.rolleText ? ' Das darfst du dort: ' + i.rolleText.replace(/^./, function (c) { return c.toLowerCase(); }) : '') + ' Gültig bis ' + invDatum(i.ablauf) + '.' + (i.email ? ' Die Einladung gilt nur für ' + i.email + '.' : '');
  }

  function resetTokenFromUrl() { var m = /[#&?]neues-passwort=([A-Za-z0-9_-]+)/.exec(location.href); return m ? m[1] : null; }

  // Original-Logos der Anbieter (für „Weiter mit …“)
  var LOGO = {
    google: '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>',
    microsoft: '<svg width="20" height="20" viewBox="0 0 21 21" aria-hidden="true"><rect x="1" y="1" width="9" height="9" fill="#F25022"/><rect x="11" y="1" width="9" height="9" fill="#7FBA00"/><rect x="1" y="11" width="9" height="9" fill="#00A4EF"/><rect x="11" y="11" width="9" height="9" fill="#FFB900"/></svg>',
    apple: '<svg width="18" height="20" viewBox="0 0 384 512" aria-hidden="true"><path class="lg-apple" fill="#000" d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>',
    facebook: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.09 10.13 24v-8.44H7.08v-3.49h3.05V9.43c0-3 1.79-4.67 4.53-4.67 1.31 0 2.69.24 2.69.24v2.95h-1.51c-1.49 0-1.96.93-1.96 1.87v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.09 24 18.1 24 12.07z"/></svg>'
  };
  var NAME = { google: 'Google', microsoft: 'Microsoft-Konto', apple: 'Apple', facebook: 'Facebook' }, ORDER = ['google', 'apple', 'facebook'];  // Microsoft nur als Firmen-SSO über die E-Mail-Domain

  // Ansichten: login (Schritt E-Mail, dann Passwort), reg, forgot (Passwort vergessen), reset (neues Passwort über Link)
  var pwStep = false;
  function show(mode, st, info) {
    var inv = inviteFromUrl(), reg = mode === 'reg', forgot = mode === 'forgot', reset = mode === 'reset', login = mode === 'login';
    var showPw = reg || reset || (login && pwStep);
    $('login').hidden = false; $('app').hidden = true;
    $('lg-title').textContent = reset ? 'Neues Passwort' : (forgot ? 'Passwort vergessen' : (st.ersterStart ? 'Willkommen' : (reg ? 'Konto erstellen' : 'Willkommen zurück')));
    var invTxt = inv && invInfo ? (invInfo.ok ? invSatz(invInfo) : invInfo.grund) : inv ? (inv.info ? (inv.info.by || 'Ein Kollege') + ' lädt dich ein' + (inv.info.n ? ' in „' + inv.info.n + '“' : '') + (inv.info.r ? ' als ' + inv.info.r : '') + '.' : 'Du hast einen Einladungslink.') : '';
    $('lg-sub').textContent = reset ? 'Für ' + (info && info.name ? info.name + ' (' + info.email + ')' : 'dein Konto') + '. Mindestens 10 Zeichen, Buchstaben und eine Ziffer.'
      : forgot ? 'Gib deine E-Mail-Adresse ein. Ein Admin bekommt Bescheid und schickt dir einen Link zum Zurücksetzen.'
      : st.ersterStart ? 'Du bist die erste Person hier und wirst Admin. Lege dein Konto an.'
      : reg ? (invTxt || 'Kostenlos und sofort nutzbar. Projekte teilst du per Einladungslink.') + (reg ? ' Passwort: mindestens 10 Zeichen, Buchstaben und eine Ziffer.' : '')
      : invTxt;
    $('lg-name-row').hidden = !reg; $('lg-ok-row').hidden = !reg;
    $('lg-email-row').hidden = reset || (login && pwStep);
    $('lg-who').hidden = !(login && pwStep); $('lg-who-mail').textContent = $('lg-email').value;
    var fs = window.__ecFirmSso; $('lg-firmsso').hidden = !(login && pwStep && fs);
    $('lg-firmsso').innerHTML = fs && !fs.sso ? '<div class="lg-firm-hint" role="note">Deine Adresse gehört zu <b>' + fs.firma.replace(/</g, '&lt;') + '</b>. Die Anmeldung mit Microsoft ist für @' + String(fs.domain || '').replace(/</g, '&lt;') + ' noch nicht eingerichtet – das macht der Admin deiner Firma unter Verwaltung › „Anmeldung (Microsoft)“. Bis dahin meldest du dich mit Passwort an.</div>'
      : fs ? '<a class="lg-sso-btn lg-firm" href="' + fs.start + (inviteFromUrl() ? '&einladung=' + encodeURIComponent(inviteFromUrl().code) : '') + '"><span class="lg-ic">' + LOGO.microsoft + '</span><span>Weiter mit Microsoft · ' + fs.firma.replace(/</g, '&lt;') + '</span></a><div class="lg-or">oder mit Passwort</div>' : '';
    $('lg-pw-row').hidden = !showPw; $('lg-pw2-row').hidden = !(reg || reset); $('lg-stay-row').hidden = !(reg || login);
    $('lg-pw').autocomplete = reg || reset ? 'new-password' : 'current-password'; $('lg-pw').placeholder = reset ? 'Neues Passwort' : 'Passwort';
    $('lg-forgot').hidden = !(login && pwStep);
    $('lg-go').textContent = reset ? 'Passwort speichern' : (forgot ? 'Link anfordern' : (reg ? 'Konto erstellen' : (pwStep ? 'Anmelden' : 'Weiter')));
    $('lg-switch-txt').textContent = forgot || reset ? '' : (reg ? 'Sie haben schon ein Konto?' : 'Sie haben noch kein Konto?');
    $('lg-switch').textContent = forgot || reset ? 'Zurück zur Anmeldung' : (reg ? 'Anmelden' : 'Registrieren');
    $('lg-switch-row').hidden = !!st.ersterStart && !forgot && !reset;
    $('lg-msg').textContent = ''; $('lg-msg').className = ''; $('lg-go').disabled = false;
    // Anbieter: nur die, die ein Admin unter Verwaltung › Anmeldung (SSO) eingeschaltet und vollständig eingerichtet hat
    var sb = $('lg-sso'), all = st.ssoAlle || (st.sso || []).map(function (p) { return { id: p.id, label: p.label, bereit: true }; });
    var list = ORDER.map(function (k) { return all.find(function (p) { return p.id === k && p.bereit; }); }).filter(Boolean);
    sb.hidden = forgot || reset || !list.length;
    if ($('lg-via')) $('lg-via').textContent = list.length ? ' (auch über ' + list.map(function (p) { return NAME[p.id] || p.label; }).join(', ') + ')' : '';
    sb.innerHTML = '<div class="lg-or">oder</div>' + list.map(function (p) {
      var inner = '<span class="lg-ic">' + (LOGO[p.id] || '') + '</span><span>Weiter mit ' + (NAME[p.id] || p.label) + '</span>';
      return '<a class="lg-sso-btn" href="api/v1/auth/sso/' + p.id + '/start' + (inv ? '?einladung=' + encodeURIComponent(inv.code) : '') + '">' + inner + '</a>';
    }).join('');
    $('lg-form').onsubmit = function (e) {
      e.preventDefault();
      var email = $('lg-email').value.trim(), pw = $('lg-pw').value, msg = $('lg-msg');
      msg.textContent = ''; msg.className = '';
      if (!reset && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg.textContent = 'Bitte eine gültige E-Mail-Adresse eingeben.'; $('lg-email').focus(); return; }
      if (login && !pwStep && !pw) { pwStep = true; window.__ecFirmSso = null; ecSync.req('GET', 'auth/anmeldewege?email=' + encodeURIComponent(email)).then(function (r) { window.__ecFirmSso = r && r.firma ? r : null; }, function () { }).then(function () { show('login', st); setTimeout(function () { $('lg-pw').focus(); }, 20); }); return; }
      if (reg && $('lg-name').value.trim().length < 3) { msg.textContent = 'Bitte Vor- und Nachnamen eingeben.'; $('lg-name').focus(); return; }
      if ((reg || reset) && pw !== $('lg-pw2').value) { msg.textContent = 'Die Passwörter stimmen nicht überein.'; return; }
      if (reg && !$('lg-ok').checked) { msg.textContent = 'Bitte bestätige Datenschutzerklärung und Nutzungsbedingungen.'; $('lg-ok').focus(); return; }
      $('lg-go').disabled = true;
      if (forgot) {
        ecSync.req('POST', 'auth/passwort-vergessen', { email: email }).then(function (r) { msg.className = 'ok'; msg.textContent = r.hinweis; })
          .catch(function (er) { msg.textContent = er.message; }).then(function () { $('lg-go').disabled = false; });
        return;
      }
      if (reset) {
        ecSync.req('POST', 'auth/passwort-neu', { token: resetTokenFromUrl(), passwort: pw }).then(function (r) {
          try { history.replaceState(null, '', location.pathname); } catch (er) { /* egal */ }
          $('lg-email').value = r.email || ''; pwStep = true; show('login', st); $('lg-msg').className = 'ok'; $('lg-msg').textContent = r.hinweis; $('lg-pw').focus();
        }).catch(function (er) { msg.textContent = er.message; $('lg-go').disabled = false; });
        return;
      }
      var body = reg ? { email: email, name: $('lg-name').value.trim(), passwort: pw, einladung: inv ? inv.code : null, zustimmung: true, bleiben: $('lg-stay').checked } : { email: email, passwort: pw, bleiben: $('lg-stay').checked };
      ecSync.req('POST', reg ? 'auth/registrieren' : 'auth/anmelden', body).then(function (r) { if (reg) start(r.benutzer, inv, r); else startWithInvite(r.benutzer, inv); })
        .catch(function (er) { msg.textContent = er.message + (login && er.status === 401 ? ' Noch kein Konto? Unten auf „Registrieren“.' : ''); $('lg-go').disabled = false; if (login) $('lg-pw').select(); });
    };
    $('lg-switch').onclick = function () { if (reset) { try { history.replaceState(null, '', location.pathname); } catch (er) { /* egal */ } } pwStep = false; show(forgot || reset || reg ? 'login' : 'reg', st); };
    $('lg-forgot').onclick = function () { pwStep = false; show('forgot', st); };
    $('lg-who-edit').onclick = function () { pwStep = false; $('lg-pw').value = ''; show('login', st); $('lg-email').focus(); };
    if (inv && invInfo && (reg || login)) {
      if (invInfo.ok === false) { $('lg-msg').className = ''; $('lg-msg').textContent = invInfo.grund; }
      else if (invInfo.email && !$('lg-email').value) { $('lg-email').value = invInfo.email; }
    }
    setTimeout(function () { (reg ? $('lg-name') : (reset || (login && pwStep) ? $('lg-pw') : $('lg-email'))).focus(); }, 30);
  }

  function hashVal(name) { var m = new RegExp('[#&]' + name + '(?:=([^&]*))?').exec(location.hash); return m ? decodeURIComponent(m[1] || '') : null; }
  function clearHash() { try { history.replaceState(null, '', location.pathname); } catch (e) { /* egal */ } }
  // Mit Projektlink, aber schon ein Konto: Einladung beim Server annehmen (macht zum Projektmitglied), dann starten
  function startWithInvite(me, inv) {
    if (!inv || !inv.code) return start(me, null, null);
    if (invInfo && invInfo.ok === false) { clearHash(); start(me, null, null); setTimeout(function () { alert(invInfo.grund); }, 600); return; }
    if (invInfo && invInfo.ok && !window.confirm(invSatz(invInfo) + '\n\nEinladung annehmen?')) { clearHash(); return start(me, null, null); }
    ecSync.req('POST', 'einladungen/' + encodeURIComponent(inv.code) + '/annehmen').then(function (r) { start(me, inv, r && r.projekt ? { projekt: r.projekt } : null); },
      function (er) { start(me, null, null); setTimeout(function () { alert('Einladung: ' + er.message); }, 600); });
  }
  // Kontoart je Person: Firma, Freigeber, Urlaub und Feiertage kommen aus dem eigenen Konto
  function applyAccount(me, chef) {
    var f = me && me.firma;
    window.EC_FIRMA = f ? f.name : ''; window.EC_CHEF = chef || (f && f.freigeber) || ''; window.EC_FIRMA_CFG = f || null; window.EC_ORG = (f && f.org) || [];
    document.body.classList.toggle('ec-priv', !f); document.body.classList.toggle('ec-no-abs', !!(f && f.urlaub === false));
    document.body.classList.toggle('ec-is-admin', !!(me && (me.hauptadmin || (f && f.rolle === 'admin'))));
  }
  // Anmeldung für einen KI-Assistenten (OAuth, z. B. claude.ai oder ChatGPT): danach zurück zur Freigabeseite des Servers
  function oauthWeiter() { var w = null; try { w = sessionStorage.getItem('ec-oauth-weiter'); } catch (e) { /* egal */ } return w && /^\/oauth\/authorize\?[^\\]*$/.test(w) ? w : null; }
  function start(me, inv, regResult) {
    var ow = oauthWeiter();
    if (ow) { try { sessionStorage.removeItem('ec-oauth-weiter'); } catch (e) { /* egal */ } location.replace(ow); return; }
    ecSync.req('GET', 'auth/ich').then(function (r) { window.ecDarfGruenden = !!r.firma_gruenden; applyAccount(r.benutzer, r.freigeber); start2(r.benutzer, inv, regResult); }, function () { applyAccount(me, ''); start2(me, inv, regResult); });
  }
  function start2(me, inv, regResult) {
    $('login').hidden = true; $('app').hidden = false; $('app').innerHTML = '<div id="dc-loading">Daten werden geladen …</div>';
    ecSync.req('GET', 'benutzer').then(function (users) {
      window.EC_USERS = users.map(function (u, i) { return { id: u.id, name: u.name, kuerzel: u.kuerzel, email: u.email, rolle: u.rolle, ich: u.id === me.id }; });
      // Profilbilder der anderen (nur Personen aus dem eigenen Kreis liefert der Server); das eigene Bild kommt aus dem Profil
      window.EC_FOTO = {}; users.forEach(function (u) { if (u.foto && u.id !== me.id) window.EC_FOTO[u.kuerzel] = u.foto; });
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
        window.ecPush.hier().then(function (v) { inst.setState({ pushHier: v }); });
        if (inst.state.erst && !inst.state.erst.stage) inst.setState({ erst: null });
        // Profilbild aus der Zeit vor dem Server-Abgleich: einmal nachreichen, damit die anderen es sehen
        var pf = inst.state.prof || {}, mine = users.filter(function (u) { return u.id === me.id; })[0];
        if (pf.photo && /^data:image\//.test(pf.photoUrl || '') && !(mine && mine.foto) && window.__ec && window.__ec.ecFotoPush) window.__ec.ecFotoPush(pf.photoUrl);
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

  // Abmelden hat Vorrang: offene Änderungen werden höchstens 4 Sekunden lang gespeichert; klappt das nicht,
  // wird trotzdem abgemeldet (Hinweis auf der Anmeldeseite). Scheitert das Abmelden selbst, bleibt die Seite stehen
  // und sagt das deutlich – nie stilles Neuladen mit weiter gültiger Sitzung (geteilte Rechner).
  // Anmeldung mit Google, Apple, Facebook, Microsoft: „Angemeldet bleiben“ mitgeben
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a.lg-sso-btn') : null, cb = document.getElementById('lg-stay');
    if (!a || !cb) return;
    var h = a.getAttribute('href').replace(/([?&])bleiben=1(&|$)/, '$1').replace(/[?&]$/, '');
    a.setAttribute('href', cb.checked ? h + (h.indexOf('?') >= 0 ? '&' : '?') + 'bleiben=1' : h);
  }, true);
  // Hinweis nach dem Abmelden: Wer sich mit Google, Microsoft oder Facebook angemeldet hat, ist beim Anbieter im Browser noch angemeldet
  var SSO_ABM = {
    google: { text: 'Du bist noch bei Google angemeldet. An einem fremden Rechner melde dich dort auch ab.', link: 'Bei Google abmelden', url: 'https://accounts.google.com/Logout' },
    microsoft: { text: 'Du bist noch bei Microsoft angemeldet. An einem fremden Rechner melde dich dort auch ab.', link: 'Bei Microsoft abmelden', url: 'https://login.microsoftonline.com/common/oauth2/v2.0/logout' },
    facebook: { text: 'Du bist noch bei Facebook angemeldet. An einem fremden Rechner melde dich dort auch ab.', link: 'Auf facebook.com abmelden', url: 'https://www.facebook.com/' }
  };
  function ssoHinweis() {
    var box = $('lg-sso-out'), k = null;
    try { k = sessionStorage.getItem('ec-sso-abmeldung'); sessionStorage.removeItem('ec-sso-abmeldung'); } catch (e) { k = null; }  // nur einmal zeigen
    if (!box) return;
    if (!k || !SSO_ABM[k]) { box.hidden = true; box.innerHTML = ''; return; }
    var a = SSO_ABM[k];
    box.innerHTML = '<span class="lg-sso-out-t">' + a.text + ' <a href="' + a.url + '" target="_blank" rel="noopener">' + a.link + '</a></span>'
      + '<button type="button" class="lg-sso-out-x" aria-label="Hinweis schließen">&times;</button>';
    box.hidden = false;
    box.querySelector('button').onclick = function () { box.hidden = true; box.innerHTML = ''; };
  }
  // ---------- PWA: Programm offline (Service Worker) und Mitteilungen aufs Gerät (Web-Push) ----------
  var swOk = 'serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname));
  if (swOk) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* ohne Service Worker geht alles außer offline und Push */ }); });
  function b64u8(s) { var b = atob((s + '==='.slice((s.length + 3) % 4)).replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function geraetName() { var ua = navigator.userAgent || ''; return (/iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Gerät') + ' · ' + (/Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser'); }
  function iosOhneApp() { return /iPhone|iPad/.test(navigator.userAgent || '') && !(window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)); }
  window.ecPush = {
    moeglich: function () { return swOk && 'PushManager' in window && 'Notification' in window; },
    // Abo dieses Browsers (oder null)
    abo: function () { return this.moeglich() ? navigator.serviceWorker.ready.then(function (r) { return r.pushManager.getSubscription(); }).catch(function () { return null; }) : Promise.resolve(null); },
    hier: function () { return this.abo().then(function (a) { return !!a && (!('Notification' in window) || Notification.permission === 'granted'); }); },
    ein: function () {
      if (iosOhneApp()) return Promise.reject(new Error('Auf iPhone und iPad gehen Mitteilungen nur aus der installierten App: im Teilen-Menü „Zum Home-Bildschirm“, dann dort einschalten.'));
      if (!this.moeglich()) return Promise.reject(new Error('Dieser Browser kann keine Mitteilungen empfangen' + (location.protocol !== 'https:' ? ' (nur über https).' : '.')));
      return Notification.requestPermission().then(function (p) {
        if (p !== 'granted') throw new Error(p === 'denied' ? 'Mitteilungen sind für das Cockpit blockiert. Bitte in den Browser-Einstellungen der Seite erlauben.' : 'Mitteilungen wurden nicht erlaubt.');
        return Promise.all([ecSync.req('GET', 'push/schluessel'), navigator.serviceWorker.ready]);
      }).then(function (x) {
        if (!x[0].verfuegbar) throw new Error('Der Server verschickt (noch) keine Mitteilungen.');
        return x[1].pushManager.getSubscription().then(function (alt) { return alt || x[1].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u8(x[0].schluessel) }); })
          .catch(function () { throw new Error('Dieser Browser lässt keine Mitteilungen zu (z. B. privates Fenster oder Push-Dienst abgeschaltet). Bitte Chrome, Edge, Firefox oder Safari im normalen Fenster nutzen.'); });
      }).then(function (a) {
        var j = a.toJSON(); return ecSync.req('POST', 'push/abo', { endpoint: j.endpoint, keys: j.keys, geraet: geraetName() });
      }).then(function () { return ecSync.req('POST', 'push/test'); })
        .then(function () { return 'Mitteilungen auf diesem Gerät sind an. Eine Probe-Mitteilung ist unterwegs.'; });
    },
    aus: function () {
      return this.abo().then(function (a) {
        if (!a) return;
        var ep = a.endpoint;
        return a.unsubscribe().catch(function () { }).then(function () { return ecSync.req('POST', 'push/abo/loeschen', { endpoint: ep }).catch(function () { }); });
      }).then(function () { return 'Mitteilungen auf diesem Gerät sind aus.'; });
    }
  };

  var abmeldenLaeuft = false;
  window.ecLogout = function () {
    if (abmeldenLaeuft) return; abmeldenLaeuft = true;
    var gespeichert = true;
    var speichern = window.ecSync && ecSync.pushNow ? Promise.race([
      Promise.resolve().then(function () { return ecSync.pushNow(); }).then(function () { }, function () { gespeichert = false; }),
      new Promise(function (ok) { setTimeout(function () { gespeichert = false; ok(); }, 4000); })]) : Promise.resolve();
    var senden = function () { return fetch('api/v1/auth/abmelden', { method: 'POST', credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('Fehler ' + r.status);
      // Sitzung per Google/Microsoft/Facebook entstanden: Hinweis für die Anmeldeseite merken (nur für diesen Tab)
      return r.json().then(function (j) { try { if (j && j.sso) sessionStorage.setItem('ec-sso-abmeldung', j.sso); else sessionStorage.removeItem('ec-sso-abmeldung'); } catch (e) { /* egal */ } }, function () { });
    }); };
    var aufraeumen = function () { return Promise.race([Promise.all([window.ecPush.aus().catch(function () { }), ecSync.offlineLeeren ? ecSync.offlineLeeren() : null]),
      new Promise(function (ok) { setTimeout(ok, 2500); })]); };
    speichern.then(function () { return gespeichert ? aufraeumen() : null; }).then(function () { return senden().catch(function () { return new Promise(function (ok) { setTimeout(ok, 1500); }).then(senden); }); })
      .then(function () { location.replace(location.pathname + '#abgemeldet' + (gespeichert ? '' : '=ungespeichert')); location.reload(); }, function () {
        abmeldenLaeuft = false;
        var d = document.createElement('div'); d.setAttribute('role', 'alert');
        d.style.cssText = 'position:fixed;left:50%;top:20px;transform:translateX(-50%);z-index:100001;max-width:560px;padding:14px 18px;border-radius:10px;background:#C50F1F;color:#fff;font:600 14px system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)';
        d.textContent = 'Abmelden hat nicht geklappt – der Server ist gerade nicht erreichbar. Du bist noch angemeldet. Bitte Verbindung prüfen und erneut auf Abmelden klicken (oder den Browser ganz schließen).';
        document.body.appendChild(d); setTimeout(function () { d.remove(); }, 15000);
      });
  };

  // Link zum Zurücksetzen in einen offenen Tab eingefügt: nur der #-Teil ändert sich, also neu starten
  window.addEventListener('hashchange', function () { if (resetTokenFromUrl()) location.reload(); });
  window.addEventListener('DOMContentLoaded', function () {
    ecSync.req('GET', 'status').then(function (st) {
      return invLoad().then(function () { return st; });
    }).then(function (st) {
      var rt = resetTokenFromUrl();
      if (rt) return ecSync.req('GET', 'auth/passwort-link?token=' + encodeURIComponent(rt)).then(function (info) { show('reset', st, info); }, function (er) { try { history.replaceState(null, '', location.pathname); } catch (e2) { /* egal */ } show('login', st); $('lg-msg').textContent = er.message; });

      var ssoErr = hashVal('anmeldefehler'), ssoOk = hashVal('sso-ok');
      var abg = hashVal('abgemeldet');
      var oaw = hashVal('oauth-weiter');
      if (oaw !== null) { clearHash(); try { if (/^\/oauth\/authorize\?[^\\]*$/.test(oaw)) sessionStorage.setItem('ec-oauth-weiter', oaw); } catch (e) { /* egal */ } }
      if (abg !== null) { clearHash(); show('login', st); ssoHinweis(); $('lg-msg').className = abg === 'ungespeichert' ? '' : 'ok'; $('lg-msg').textContent = abg === 'ungespeichert' ? 'Du bist abgemeldet. Die letzten Änderungen konnten vorher nicht mehr gespeichert werden – bitte nach dem Anmelden kurz prüfen.' : 'Du bist abgemeldet.'; return; }
      if (ssoErr !== null) { clearHash(); show('login', st); $('lg-msg').textContent = ssoErr; return; }
      return ecSync.req('GET', 'auth/ich').then(function (r) {
        // Bestehendes Konto, Einladungslink, Anmeldung über Google/Microsoft/Facebook: der Server reicht den Code in der Adresse zurück (#sso-ok&einladung=…).
        // Dann genau wie nach der Passwort-Anmeldung: Angaben zeigen, Beitritt bestätigen lassen, Einladung annehmen.
        if (ssoOk === '' && inviteFromUrl()) return startWithInvite(r.benutzer, inviteFromUrl());
        if (ssoOk !== null) { clearHash(); var pr = ssoOk ? ssoOk.split(':') : null; return start(r.benutzer, null, pr ? { projekt: { key: pr[0], rolle: pr.slice(1).join(':') || 'Bearbeiter' } } : null); }
        startWithInvite(r.benutzer, inviteFromUrl());
      }, function () { var wReg = hashVal('registrieren') !== null; if (wReg) clearHash(); show(st.ersterStart || inviteFromUrl() || wReg ? 'reg' : 'login', st); if (oauthWeiter()) { $('lg-msg').className = 'ok'; $('lg-msg').textContent = 'Melde dich an, um deinen KI-Assistenten mit dem Cockpit zu verbinden. Danach fragen wir, was er darf.'; } });
    }).catch(function () { $('login').hidden = false; $('lg-msg').textContent = 'Server nicht erreichbar. Läuft START_COCKPIT?'; });
  });
})();
