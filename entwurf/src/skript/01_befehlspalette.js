// Befehlspalette (Strg/Cmd+K) und Tastenkürzel (REQ-NAV-011)
// Alles per Tastatur: springen, anlegen, Aufgaben finden und die offene Aufgabe ändern (Status, Fokus, Priorität, Typ, Termin, Person).
// Kürzel ohne Strg wirken nur, wenn der Cursor in keinem Eingabefeld steht.
if (typeof document !== 'undefined' && !window.__ecPal) { window.__ecPal = true;
  const PAL = { el: null, inp: null, list: null, items: [], sel: 0, prevFocus: null };
  const app = () => window.dcApp;
  const isoPlus = n => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dm = iso => iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.';
  const openTask = () => { const a = app(), p = a && a.state.panel; return p && p.kind === 'task' && TASK[p.id] ? TASK[p.id] : null; };
  const msg = text => { const a = app(); if (a) a.setState({ pMsg: text, mvMsg: text, boardMsg: text }); };
  const setFeld = (x, feld, label, alt, neu, wert) => { const a = app(); a.logH('t:' + x.id, label, alt, neu); if (wert === null) delete x[feld]; else x[feld] = wert; a.setState({ rev: (a.state.rev || 0) + 1 }); };
  const leute = () => { const echte = Array.isArray(window.EC_USERS) && window.EC_USERS.length ? window.EC_USERS : null;
    return echte ? echte.map(u => ({ k: u.ich ? 'Du' : u.kuerzel, n: u.ich ? 'mich' : (typeof ecMentionName === 'function' ? ecMentionName(u) : (u.name || u.kuerzel)) })) : Object.keys(typeof AV === 'object' ? AV : {}).map(k => ({ k, n: k === 'Du' ? 'mich' : k })); };
  // Teams gibt es nur in Firmen: Privatkonten (echte Konten ohne Firma) bekommen den Eintrag weder in der Palette noch als Kürzel (sonst leere Seite)
  const teamsDa = () => !(typeof EC_REAL !== 'undefined' && EC_REAL && !window.EC_FIRMA);
  const SCREENS_ALLE = [['start', 'Start', 's'], ['arbeit', 'Meine Arbeit', 'a'], ['projekte', 'Projekte', 'p'], ['teams', 'Teams', 't'], ['wissen', 'Wissen', 'w'], ['berichte', 'Berichte', 'b'], ['eingang', 'Posteingang', 'i']];
  const screens = () => SCREENS_ALLE.filter(z => z[0] !== 'teams' || teamsDa());
  const KUERZEL_G = () => teamsDa() ? ['G dann S/A/P/T/W/B/I', 'Springen zu Start, Meine Arbeit, Projekte, Teams, Wissen, Berichte, Posteingang'] : ['G dann S/A/P/W/B/I', 'Springen zu Start, Meine Arbeit, Projekte, Wissen, Berichte, Posteingang'];
  const KUERZEL = [['Strg+K', 'Befehlspalette öffnen'], ['Strg+M', 'Suche'], ['N', 'Neue Aufgabe'], null, ['?', 'Diese Übersicht'],
    ['E', 'Offene Aufgabe erledigt / wieder öffnen'], ['F', 'In den Fokus / aus dem Fokus'], ['1 2 3 4', 'Priorität Dringend, Hoch, Mittel, Niedrig'], ['A', 'Zuweisen an …'], ['D', 'Fällig am …'], ['T', 'Typ ändern …'], ['Esc', 'Oberstes Fenster oder Seitenfeld schließen'], ['Alt+← / Cmd+[', 'Zurück zur vorherigen Ansicht'], ['Alt+→ / Cmd+]', 'Wieder vorwärts']];

  // Alle Einträge für einen Suchtext
  function eintraege(q) {
    const a = app(); if (!a) return [];
    const out = [], x = openTask(), ql = q.trim().toLowerCase(), worte = ql.split(/\s+/).filter(Boolean);
    const passt = text => worte.every(w => text.toLowerCase().indexOf(w) >= 0);
    const add = (gruppe, icon, label, run, extra, kbd) => { if (!worte.length || passt(gruppe + ' ' + label + ' ' + (extra || ''))) out.push({ gruppe, icon, label, run, kbd: kbd || '' }); };
    if (x) {
      const g = 'Diese Aufgabe: ' + x.title.slice(0, 40), dn = a.isDone(x), inF = a.bucketOf(x) === 'Fokus';
      add(g, dn ? '↺' : '✓', dn ? 'Wieder öffnen' : 'Als erledigt markieren', () => a.toggleDone(x.id), 'status erledigt fertig done', 'E');
      add(g, inF ? '☆' : '★', inF ? 'Aus dem Fokus nehmen' : 'In den Fokus legen', () => a.toggleFocus(x.id), 'status fokus', 'F');
      if (!x.usOf) Object.keys(PRIO).forEach((pr, i) => { if (x.prio !== pr) add(g, '⚑', 'Priorität: ' + pr, () => setFeld(x, 'prio', 'Priorität', x.prio, pr, pr), 'prio', String(i + 1)); });
      if (!x.us && !x.usOf && !x.story) VTYP_WAHL.forEach(k => { if (ecArt(x) !== k) add(g, VTYP[k][1], 'Typ: ' + VTYP[k][0], () => { setFeld(x, 'art', 'Typ', VTYP[ecArt(x)][0], VTYP[k][0], k === 'aufgabe' ? null : k); if (k === 'bug' && !x.sev) x.sev = 'Normal'; if (k !== 'bug') delete x.sev; if (k === 'epic') delete x.epic; }, 'typ art vorgangstyp', ''); });
      { const pk = a.pkOf(x), R = a.state.rel || {}; Object.values(R).filter(r => r && r.pk === pk && r.status !== 'frei' && r.id !== x.rel).forEach(r => add(g, '🏷', 'Version: ' + r.name, () => setFeld(x, 'rel', 'Version', x.rel && R[x.rel] ? R[x.rel].name : '', r.name, r.id), 'version release fix', ''));
        if (x.rel && R[x.rel]) add(g, '🏷', 'Version entfernen (' + R[x.rel].name + ')', () => setFeld(x, 'rel', 'Version', R[x.rel].name, '', null), 'version release', ''); }
      if (ecArt(x) === 'bug') Object.keys(SEV).forEach(k => { if ((x.sev || 'Normal') !== k) add(g, '⚠', 'Schweregrad: ' + k, () => setFeld(x, 'sev', 'Schweregrad', x.sev || 'Normal', k, k), 'bug', ''); });
      const termine = [['heute', 0], ['morgen', 1], ['übermorgen', 2], ['in einer Woche', 7], ['in zwei Wochen', 14]];
      const frei = ql.replace(/^(fällig|termin|due)\s*/, '');
      const qp = frei && typeof ecQuickParse === 'function' ? ecQuickParse('x ' + frei) : null;
      const setDue = iso => () => a.changeDue(x.id, iso);   // changeDue meldet selbst (gespeichert, Warnung oder Antrag)
      if (qp && qp.due && qp.due !== x.due && !termine.some(t2 => isoPlus(t2[1]) === qp.due)) out.push({ gruppe: g, icon: '📅', label: 'Fällig: ' + dm(qp.due), run: setDue(qp.due), kbd: '' });
      termine.forEach(([l, n]) => { const iso = isoPlus(n); if (iso !== x.due) add(g, '📅', 'Fällig: ' + l + ' (' + dm(iso) + ')', setDue(iso), 'fällig termin datum due', ''); });
      const own = a.ownerOf(x);
      leute().forEach(p => { if (p.k !== own) add(g, '👤', 'Zuweisen an ' + p.n, () => a.reassign(x.id, p.k), 'an person zuweisen verantwortlich ' + p.k, ''); });
      add(g, '🔗', 'Link kopieren (' + a.kenn(x) + ')', () => { const url = location.origin + location.pathname + '#' + a.kenn(x); try { navigator.clipboard.writeText(url); msg('Link kopiert: ' + url); } catch (e) { msg(url); } }, 'kennung', '');
    }
    const roh = q.trim(), nTitel = roh.replace(/^(neu|neue aufgabe)\s*:?\s*/i, ''), nurWort = /^(neu|neue aufgabe|anlegen)$/i.test(roh);
    out.push(...(roh && !nurWort ? [{ gruppe: 'Anlegen', icon: '+', label: 'Neue Aufgabe „' + nTitel + '“', run: () => a.neu(nTitel), kbd: '' }] : []));
    add('Anlegen', '+', 'Neue Aufgabe', () => a.neu(''), 'neu anlegen erstellen', 'N');
    add('Anlegen', '🐞', 'Neuer Bug', () => a.neu('Bug: '), 'neu anlegen bug fehler', '');
    add('Anlegen', '📗', 'Neue Story', () => a.neu('Story: '), 'neu anlegen story', '');
    add('Anlegen', '⚡', 'Neues Epic', () => a.neu('Epic: '), 'neu anlegen epic', '');
    screens().forEach(([k, l, key]) => add('Springen', '→', l, () => a.setState({ screen: k, panel: null, navOpen: false }), 'gehe zu öffnen', 'G ' + key.toUpperCase()));
    add('Springen', '→', 'Einstellungen und Profil', () => a.setState({ screen: 'profil', panel: null }), 'profil einstellungen', '');
    add('Hilfe', '⌨', 'Tastenkürzel anzeigen', () => setTimeout(hilfe, 0), 'hilfe tastatur kürzel shortcuts', '?');
    if (worte.length) {
      TASKS.filter(t2 => t2 && TASK[t2.id] && passt(t2.title + ' ' + a.kenn(t2) + ' ' + (t2.proj || ''))).slice(0, 8)
        .forEach(t2 => out.push({ gruppe: 'Aufgaben', icon: VTYP[ecArt(t2)][1], label: a.kenn(t2) + ' ' + t2.title + (a.isDone(t2) ? ' ✓' : ''), run: () => a.openTask(t2.id, a.state.screen), kbd: '' }));
      Object.keys(PNAME_OF).filter(k => passt(PNAME_OF[k])).slice(0, 5).forEach(k => out.push({ gruppe: 'Projekte', icon: '▣', label: PNAME_OF[k], run: () => a.openProject(k), kbd: '' }));
    }
    // „Neue Aufgabe „…““ nur oben, wenn sonst nichts passt
    const neuFrei = out.findIndex(o => o.gruppe === 'Anlegen' && o.label.indexOf('„') > 0);
    if (neuFrei >= 0 && out.length > 1) out.push(out.splice(neuFrei, 1)[0]);
    return out.slice(0, 60);
  }

  function farben() { const f = document.getElementById('suche'), box = f && f.parentElement, cs = box ? getComputedStyle(box) : null, body = getComputedStyle(document.body);
    const bg = cs && cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : (body.backgroundColor || '#fff');
    const m = /rgba?\((\d+), (\d+), (\d+)/.exec(bg), hell = !m || (+m[1] + +m[2] + +m[3]) / 3 > 128;
    return { bg: hell ? '#FFFFFF' : '#292929', fg: hell ? '#1B1B1B' : '#F5F5F5', muted: hell ? '#616161' : '#ADADAD', line: hell ? '#E0E0E0' : '#444444', sel: hell ? '#EBF3FC' : '#1F3A5C' }; }

  function zeichnen() {
    const c = farben(); PAL.list.innerHTML = ''; let gr = null;
    if (!PAL.items.length) { const d = document.createElement('div'); d.textContent = 'Nichts gefunden.'; d.style.cssText = 'padding:14px 16px;color:' + c.muted; PAL.list.appendChild(d); }
    PAL.items.forEach((it, i) => {
      if (it.gruppe !== gr) { gr = it.gruppe; const h = document.createElement('div'); h.textContent = gr; h.setAttribute('role', 'presentation'); h.style.cssText = 'padding:10px 16px 4px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:' + c.muted; PAL.list.appendChild(h); }
      const b = document.createElement('div'); b.id = 'ec-pal-' + i; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', i === PAL.sel ? 'true' : 'false');
      b.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 16px;cursor:pointer;border-radius:6px;margin:0 6px;background:' + (i === PAL.sel ? c.sel : 'transparent');
      const ic = document.createElement('span'); ic.textContent = it.icon; ic.setAttribute('aria-hidden', 'true'); ic.style.cssText = 'width:20px;text-align:center;flex:none';
      const lb = document.createElement('span'); lb.textContent = it.label; lb.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      b.appendChild(ic); b.appendChild(lb);
      if (it.kbd) { const k = document.createElement('kbd'); k.textContent = it.kbd; k.style.cssText = 'font:11px ui-monospace,Consolas,monospace;padding:2px 6px;border:1px solid ' + c.line + ';border-radius:4px;color:' + c.muted; b.appendChild(k); }
      b.addEventListener('mousemove', () => { if (PAL.sel !== i) { PAL.sel = i; zeichnen(); } });
      b.addEventListener('click', () => ausfuehren(i));
      PAL.list.appendChild(b);
    });
    PAL.inp.setAttribute('aria-activedescendant', PAL.items.length ? 'ec-pal-' + PAL.sel : '');
    const s = document.getElementById('ec-pal-' + PAL.sel); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
  }
  function filtern() { PAL.items = eintraege(PAL.inp.value); PAL.sel = 0; zeichnen(); }
  function ausfuehren(i) { const it = PAL.items[i]; schliessen(); if (it) it.run(); }
  function schliessen() { if (!PAL.el) return; PAL.el.remove(); PAL.el = null; if (PAL.prevFocus && PAL.prevFocus.focus && document.contains(PAL.prevFocus)) PAL.prevFocus.focus(); }
  function oeffnen(start) {
    if (!app()) return; if (PAL.el) { PAL.inp.value = start || ''; filtern(); PAL.inp.focus(); return; }
    const c = farben(); PAL.prevFocus = document.activeElement;
    const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.35);display:flex;justify-content:center;align-items:flex-start;padding-top:12vh';
    ov.addEventListener('mousedown', e => { if (e.target === ov) schliessen(); });
    const box = document.createElement('div'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Befehlspalette');
    box.style.cssText = 'width:min(640px,92vw);max-height:70vh;display:flex;flex-direction:column;background:' + c.bg + ';color:' + c.fg + ';border-radius:12px;box-shadow:0 16px 48px rgba(0,0,0,.35);overflow:hidden;font:14px "Segoe UI",system-ui,sans-serif';
    const inp = document.createElement('input'); inp.type = 'text'; inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-expanded', 'true'); inp.setAttribute('aria-controls', 'ec-pal-list'); inp.setAttribute('aria-label', 'Befehl oder Aufgabe suchen'); inp.autocomplete = 'off';
    inp.placeholder = openTask() ? 'Befehl für diese Aufgabe, z. B. „erledigt“, „an Keller“, „fällig freitag“ …' : 'Befehl, Aufgabe oder Projekt – oder Titel für eine neue Aufgabe';
    inp.style.cssText = 'border:0;border-bottom:1px solid ' + c.line + ';padding:16px 18px;font:inherit;font-size:16px;background:transparent;color:inherit;outline:none';
    const list = document.createElement('div'); list.id = 'ec-pal-list'; list.setAttribute('role', 'listbox'); list.style.cssText = 'overflow:auto;padding:4px 0 8px';
    const fuss = document.createElement('div'); fuss.textContent = '↑↓ auswählen · Enter ausführen · Esc schließen · ? alle Kürzel'; fuss.style.cssText = 'padding:8px 16px;font-size:12px;border-top:1px solid ' + c.line + ';color:' + c.muted;
    box.appendChild(inp); box.appendChild(list); box.appendChild(fuss); ov.appendChild(box); document.body.appendChild(ov);
    Object.assign(PAL, { el: ov, inp, list });
    inp.addEventListener('input', filtern);
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); PAL.sel = Math.min(PAL.items.length - 1, PAL.sel + 1); zeichnen(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); PAL.sel = Math.max(0, PAL.sel - 1); zeichnen(); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); ausfuehren(PAL.sel); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); schliessen(); }
      else if (e.key === 'Tab') { e.preventDefault(); }
    });
    inp.value = start || ''; filtern(); inp.focus();
  }
  function hilfe() {
    oeffnen(''); const c = farben(); PAL.items = []; PAL.list.innerHTML = '';
    const h = document.createElement('div'); h.textContent = 'Tastenkürzel'; h.style.cssText = 'padding:12px 16px 6px;font-weight:700'; PAL.list.appendChild(h);
    KUERZEL.map(z => z || KUERZEL_G()).forEach(([k, l]) => { const r = document.createElement('div'); r.style.cssText = 'display:flex;gap:12px;padding:5px 16px;align-items:center';
      const kb = document.createElement('kbd'); kb.textContent = k; kb.style.cssText = 'min-width:150px;font:12px ui-monospace,Consolas,monospace;color:' + c.muted;
      const t2 = document.createElement('span'); t2.textContent = l; r.appendChild(kb); r.appendChild(t2); PAL.list.appendChild(r); });
    const n = document.createElement('div'); n.textContent = 'Kürzel ohne Strg wirken, wenn der Cursor in keinem Eingabefeld steht. E, F, 1–4, A, D und T betreffen die geöffnete Aufgabe.'; n.style.cssText = 'padding:10px 16px;font-size:12px;color:' + c.muted; PAL.list.appendChild(n);
    PAL.inp.placeholder = 'Tippen zum Suchen …';
  }
  window.ecBefehlspalette = oeffnen;

  let gWartet = 0;
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === 'k') { e.preventDefault(); if (PAL.el) schliessen(); else oeffnen(''); return; }
    if (PAL.el || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.isComposing) return;
    const t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    const a = app(); if (!a) return;
    const k = String(e.key);
    if (gWartet && Date.now() - gWartet < 1200) { gWartet = 0; const sc = screens().find(z => z[2] === k.toLowerCase()); if (sc) { e.preventDefault(); a.setState({ screen: sc[0], panel: null, navOpen: false }); } return; }
    if (k === 'g' || k === 'G') { gWartet = Date.now(); return; }
    if (k === '?') { e.preventDefault(); hilfe(); return; }
    if (k === 'n' || k === 'N') { e.preventDefault(); a.neu(''); return; }
    const x = openTask(); if (!x) return;
    if (k === 'e' || k === 'E') { e.preventDefault(); a.toggleDone(x.id); return; }
    if (k === 'f' || k === 'F') { e.preventDefault(); a.toggleFocus(x.id); return; }
    if (/^[1-4]$/.test(k)) { const pr = Object.keys(PRIO)[+k - 1]; if (pr && x.prio !== pr) { e.preventDefault(); setFeld(x, 'prio', 'Priorität', x.prio, pr, pr); } return; }
    if (k === 'a' || k === 'A') { e.preventDefault(); oeffnen('an '); return; }
    if (k === 'd' || k === 'D') { e.preventDefault(); oeffnen('fällig '); return; }
    if (k === 't' || k === 'T') { e.preventDefault(); oeffnen('typ '); return; }
  });
}
