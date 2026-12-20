// Kontextmenü (Rechtsklick, langer Druck, Umschalt+F10), Verbinderpunkt im Gantt, Aufgaben duplizieren/kopieren/zurückstellen
// Ein Menü für alles: ecMenu.open(items, { x, y }). Eintrag: { l, i, run, sub, off, danger, sep, head, kbd }.
//   off = Text: Eintrag ist ausgegraut, der Text erklärt den Grund (Tooltip und Hinweiszeile unten im Menü).
// Elemente mit data-ctx="n:<Planknoten>" oder data-ctx="t:<Aufgabe>" (und Balken mit data-nid) öffnen es.
if (typeof document !== 'undefined' && document.head && !window.__ecCtx) { window.__ecCtx = true;
  const app = () => window.dcApp;
  const shortT = (s, n) => { s = String(s || ''); return s.length > (n || 40) ? s.slice(0, (n || 40) - 1) + '…' : s; };
  const col = () => { try { const x = app().theme(); return Object.assign({ acc: x.accent, accT: x.accentText, dark: x.t.bg === '#1B1B1B' }, x.t); } catch (e) { const dk = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    return dk ? { bg: '#1B1B1B', surface: '#262626', surface2: '#2E2E2E', border: '#3B3B3B', strong: '#8A8A8A', text: '#FFFFFF', muted: '#B3B3B3', soft: '#0F6CBD33', acc: '#0F6CBD', accT: '#9CC9F5', dark: true } : { bg: '#F4F5F7', surface: '#FFFFFF', surface2: '#F7F7F8', border: '#E1E1E3', strong: '#8A8886', text: '#242424', muted: '#5E5E5E', soft: '#0F6CBD1A', acc: '#0F6CBD', accT: '#0F6CBD', dark: false }; } };
  const mk = (tag, css, txt, at) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; if (at) Object.keys(at).forEach(k => e.setAttribute(k, at[k])); return e; };
  const isEdit = t => { const tg = t && t.tagName; return tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT' || (t && t.isContentEditable); };
  const isoPlus = n => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dm = iso => (iso || '').slice(8, 10) + '.' + (iso || '').slice(5, 7) + '.';
  const montag = () => { const w = TODAY.getDay(); return isoPlus(((8 - w) % 7) || 7); };
  const mid = () => 'q' + Date.now().toString(36) + TASKS.length + Math.random().toString(36).slice(2, 5);
  const bump = a => a.setState({ rev: (a.state.rev || 0) + 1 });

  // ---------- Stile (Hover, Fokus, Berührung) ----------
  const css = mk('style'); css.id = 'ec-ctx-css';
  css.textContent = '.ec-cm-i{display:flex;align-items:center;gap:10px;width:100%;min-height:36px;padding:8px 12px;border:0;border-radius:6px;background:transparent;color:var(--cm-fg);font:inherit;font-size:14px;text-align:left;cursor:pointer;box-sizing:border-box}'
    + '.ec-cm-i:hover,.ec-cm-i:focus{background:var(--cm-sel);outline:none}.ec-cm-i:focus-visible{box-shadow:inset 0 0 0 2px var(--cm-acc)}'
    + '.ec-cm-i[aria-disabled=true]{opacity:.55;cursor:not-allowed}.ec-cm-i.ec-cm-d{color:var(--cm-dng,#C50F1F)}'
    + '@media (pointer:coarse){.ec-cm-i{min-height:44px}}'
    + '[data-ctx],[data-nid]{-webkit-touch-callout:none}'
    + '.ec-hdl:hover .ec-hdl-d,.ec-hdl:focus-visible .ec-hdl-d{transform:scale(1.25)}.ec-hdl:focus-visible{outline:2px solid var(--cm-acc);outline-offset:1px;border-radius:50%}'
    + '.ec-hdl{-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}'
    + '.ec-hdl.ec-hdl-t .ec-hdl-d{width:28px!important;height:28px!important;border-width:3px!important;box-shadow:0 2px 8px rgba(0,0,0,.4)!important}'
    + '@media (prefers-reduced-motion:reduce){.ec-hdl-d{transition:none!important}}';
  document.head.appendChild(css);

  // ---------- Hinweis (Toast) mit Rückgängig ----------
  let TO = null, toT = 0;
  function toast(text, act, sticky) {
    if (TO) { TO.remove(); TO = null; } clearTimeout(toT); const c = col();
    const el = mk('div', 'position:fixed;left:50%;bottom:calc(72px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:max-content;z-index:100005;display:flex;align-items:center;gap:10px;box-sizing:border-box;max-width:min(560px,calc(100vw - 24px));padding:10px 14px;border-radius:10px;background:' + (c.dark ? '#F5F5F5' : '#242424') + ';color:' + (c.dark ? '#1B1B1B' : '#FFFFFF') + ';box-shadow:0 8px 28px rgba(0,0,0,.3);font:13px/1.4 "Segoe UI",system-ui,sans-serif', null, { role: 'status', 'aria-live': 'polite' });
    el.appendChild(mk('span', 'min-width:0;overflow-wrap:anywhere', text));
    (act ? [].concat(act) : []).forEach(a0 => { const b = mk('button', 'flex:none;min-height:32px;padding:4px 10px;border-radius:6px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer', a0.l, { type: 'button' }); b.addEventListener('click', () => { el.remove(); if (TO === el) TO = null; if (a0.run) a0.run(); }); el.appendChild(b); });
    // Nie über einem offenen Dialog (z. B. „Was ist neu?“): erst anzeigen, wenn er zu ist (höchstens 20 s warten, dann verfällt der Hinweis)
    TO = el; const zeigen = () => { if (TO !== el) return; document.body.appendChild(el); if (!sticky) toT = setTimeout(() => { if (TO === el) { el.remove(); TO = null; } }, act ? 10000 : 6000); };
    if (dialogOffen()) { let n = 0; const w = setInterval(() => { if (TO !== el || ++n > 80) { clearInterval(w); if (TO === el) TO = null; return; } if (!dialogOffen()) { clearInterval(w); zeigen(); } }, 250); } else zeigen();
    return { close: () => { el.remove(); if (TO === el) TO = null; } };
  }
  function dialogOffen() { return [...document.querySelectorAll('[role="dialog"]')].some(d => d.getClientRects().length > 0); }
  const say = (a, text, undo) => { a.setState({ pnMsg: text, mvMsg: text, boardMsg: text }); toast(text, undo ? { l: '↶ Rückgängig', run: undo } : null); };

  // ---------- Dialog ----------
  function modal(title, build, buttons, o) {
    o = o || {}; const c = col(), prev = document.activeElement;
    const ov = mk('div', 'position:fixed;inset:0;z-index:100003;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box');
    const box = mk('div', 'width:100%;max-width:' + (o.w || 440) + 'px;max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:16px;border-radius:14px;background:' + c.surface + ';color:' + c.text + ';box-shadow:0 12px 40px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:12px;font:14px "Segoe UI",system-ui,sans-serif', null, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    box.appendChild(mk('b', 'font-size:16px;overflow-wrap:anywhere', title)); const body = mk('div', 'display:flex;flex-direction:column;gap:10px;min-width:0'); box.appendChild(body);
    const foot = mk('div', 'display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px'); box.appendChild(foot); ov.appendChild(box); document.body.appendChild(ov);
    const ctl = { body, box, close: () => { document.removeEventListener('keydown', kd, true); ov.remove(); if (prev && prev.focus && document.contains(prev)) prev.focus(); } };
    const bs = [];
    (buttons || []).forEach(b0 => { const b = mk('button', 'min-height:38px;padding:0 16px;border-radius:8px;font:inherit;font-weight:700;cursor:pointer;border:' + (b0.primary || b0.danger ? '0' : '1px solid ' + c.strong) + ';background:' + (b0.danger ? '#C50F1F' : (b0.primary ? c.acc : c.surface)) + ';color:' + (b0.danger || b0.primary ? '#FFFFFF' : c.text), b0.l, { type: 'button' }); b.addEventListener('click', () => { const r = b0.run ? b0.run(ctl) : null; if (r !== false) ctl.close(); }); foot.appendChild(b); bs.push(b); });
    const kd = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ctl.close(); } else if (e.key === 'Tab') { const f = [...box.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(x => !x.disabled && x.offsetParent); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } else if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && o.enter) { e.preventDefault(); o.enter(ctl); } };
    document.addEventListener('keydown', kd, true); ov.addEventListener('mousedown', e => { if (e.target === ov) ctl.close(); });
    build(body, ctl); setTimeout(() => { const f = o.focus ? body.querySelector(o.focus) : null; (f || bs[bs.length - 1] || box).focus(); if (f && f.select) f.select(); }, 30); return ctl;
  }
  const inputCss = c => 'width:100%;min-height:38px;padding:6px 10px;border-radius:8px;border:1px solid ' + c.strong + ';background:' + c.surface + ';color:' + c.text + ';font:inherit;box-sizing:border-box';
  function confirmDlg(title, text, okLabel, run) { modal(title, b => { b.appendChild(mk('div', 'overflow-wrap:anywhere', text)); }, [{ l: 'Abbrechen' }, { l: okLabel || 'Ja, löschen', danger: true, run }]); }
  function dateDlg(title, value, run) { const c = col(); let inp; modal(title, b => { inp = mk('input', inputCss(c), null, { type: 'date', 'aria-label': title, value: value || '' }); inp.value = value || ''; b.appendChild(inp); }, [{ l: 'Abbrechen' }, { l: 'Übernehmen', primary: true, run: () => { if (!/^\d{4}-\d\d-\d\d$/.test(inp.value)) return false; run(inp.value); } }], { focus: 'input', enter: ctl => { if (/^\d{4}-\d\d-\d\d$/.test(inp.value)) { run(inp.value); ctl.close(); } } }); }
  function textDlg(title, label, value, okLabel, run) { const c = col(); let inp; modal(title, b => { b.appendChild(mk('label', 'font-weight:600', label)); inp = mk('input', inputCss(c), null, { type: 'text', 'aria-label': label }); inp.value = value || ''; b.appendChild(inp); }, [{ l: 'Abbrechen' }, { l: okLabel || 'Übernehmen', primary: true, run: () => { if (!inp.value.trim()) return false; run(inp.value.trim()); } }], { focus: 'input', enter: ctl => { if (inp.value.trim()) { run(inp.value.trim()); ctl.close(); } } }); }
  // Umbenennen direkt an der Stelle: Eingabefeld über dem Namen
  function inlineEdit(el, value, label, run) {
    const c = col(), r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 20, top: 80, width: 260, height: 32 }, vw = document.documentElement.clientWidth;
    const w = Math.min(Math.max(r.width, 240), vw - 16), inp = mk('input', 'position:fixed;z-index:100004;box-sizing:border-box;height:36px;padding:4px 10px;border-radius:8px;border:2px solid ' + c.acc + ';background:' + c.surface + ';color:' + c.text + ';font:14px "Segoe UI",system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)', null, { type: 'text', 'aria-label': label });
    inp.style.width = w + 'px'; inp.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px'; inp.style.top = Math.max(8, Math.min(r.top + (r.height - 36) / 2, innerHeight - 44)) + 'px'; inp.value = value; document.body.appendChild(inp); inp.focus(); inp.select();
    let done = false; const fin = ok => { if (done) return; done = true; const v = inp.value.trim(); inp.remove(); if (ok && v && v !== value) run(v); };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); fin(true); } else if (e.key === 'Escape') { e.preventDefault(); fin(false); } });
    inp.addEventListener('blur', () => fin(true));
  }

  // ---------- Das Menü ----------
  const M = { el: null, lv: [], opener: null, ax: 0, ay: 0, key: false, btns: [], note: null, onClose: null };
  function menuClose(restore) { if (!M.el) return; const oc = M.onClose; M.el.remove(); M.el = null; document.removeEventListener('keydown', menuKey, true); document.removeEventListener('pointerdown', menuOut, true); window.removeEventListener('scroll', menuScroll, true); window.removeEventListener('resize', menuClose); M.onClose = null; if (restore && M.key && M.opener && M.opener.focus && document.contains(M.opener)) M.opener.focus(); if (oc) oc(); }
  function menuOut(e) { if (M.el && !M.el.contains(e.target)) menuClose(false); }
  function menuScroll(e) { if (M.el && !(e.target && e.target.nodeType === 1 && M.el.contains(e.target))) menuClose(false); }
  function menuPlace() {
    const r = M.el.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight; let x = M.ax, y = M.ay;
    if (x + r.width > vw - 8) x = vw - r.width - 8; if (x < 8) x = 8;
    if (y + r.height > vh - 8) y = (!M.key && M.ay - r.height >= 8) ? M.ay - r.height : Math.max(8, vh - r.height - 8);
    M.el.style.left = x + 'px'; M.el.style.top = y + 'px'; M.el.style.visibility = 'visible';
  }
  function menuRender(focusFirst) {
    const c = col(), L = M.lv[M.lv.length - 1]; M.el.innerHTML = ''; M.btns = []; M.el.style.maxHeight = (window.innerHeight - 16) + 'px';
    M.el.style.setProperty('--cm-fg', c.text); M.el.style.setProperty('--cm-sel', c.dark ? '#3A3A3A' : '#EBF3FC'); M.el.style.setProperty('--cm-acc', c.acc); M.el.style.setProperty('--cm-dng', c.dark ? '#FF8A8A' : '#C50F1F');
    const add = (it) => {
      if (it.sep) { M.el.appendChild(mk('div', 'height:1px;margin:4px 6px;background:' + c.border, null, { role: 'separator' })); return; }
      if (it.head) { M.el.appendChild(mk('div', 'padding:6px 12px 4px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:' + c.muted + ';overflow-wrap:anywhere', it.head, { role: 'presentation' })); return; }
      const b = mk('button', null, null, { type: 'button', role: 'menuitem', tabindex: '-1' }); b.className = 'ec-cm-i' + (it.danger ? ' ec-cm-d' : '');
      if (it.off) { b.setAttribute('aria-disabled', 'true'); b.title = it.off; }
      if (it.sub) b.setAttribute('aria-haspopup', 'menu');
      const ic = mk('span', 'width:20px;text-align:center;flex:none', it.i || '', { 'aria-hidden': 'true' }), lb = mk('span', 'flex:1;min-width:0;overflow-wrap:anywhere', it.l);
      b.appendChild(ic); b.appendChild(lb);
      if (it.kbd) b.appendChild(mk('span', 'flex:none;font:11px ui-monospace,Consolas,monospace;color:' + c.muted, it.kbd));
      if (it.sub) b.appendChild(mk('span', 'flex:none;color:' + c.muted, '›', { 'aria-hidden': 'true' }));
      b.addEventListener('mouseenter', () => { b.focus({ preventScroll: true }); note(it); }); b.addEventListener('focus', () => note(it)); b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); menuAct(it); });
      b._it = it; M.btns.push(b); M.el.appendChild(b);
    };
    if (M.lv.length > 1) add({ l: 'Zurück', i: '‹', run: null, back: true }), M.btns[0]._it.back = true;
    L.items.forEach(add);
    M.note = mk('div', 'display:none;padding:6px 12px 8px;margin-top:2px;border-top:1px solid ' + c.border + ';font-size:12px;line-height:1.4;color:' + c.muted + ';overflow-wrap:anywhere', '', { role: 'status', 'aria-live': 'polite' }); M.el.appendChild(M.note);
    menuPlace(); const i = Math.max(0, Math.min(L.sel, M.btns.length - 1)); if (focusFirst !== false && M.btns[i]) { M.btns[i].focus({ preventScroll: true }); note(M.btns[i]._it); }
  }
  function note(it) { if (!M.note) return; if (it && it.off) { M.note.textContent = '🛈 ' + it.off; M.note.style.display = 'block'; } else { M.note.style.display = 'none'; M.note.textContent = ''; } menuPlace(); }
  function menuAct(it) {
    if (!it) return; if (it.back) { M.lv.pop(); menuRender(); return; }
    if (it.off) { note(it); return; } if (it.sub) { M.lv.push({ items: [{ head: it.l }].concat(it.sub), sel: 0 }); menuRender(); return; }
    const run = it.run; menuClose(true); if (run) setTimeout(run, 0);
  }
  function menuKey(e) {
    if (!M.el) return; const k = e.key, i = M.btns.indexOf(document.activeElement), n = M.btns.length;
    const stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (k === 'Escape') { stop(); if (M.lv.length > 1) { M.lv.pop(); menuRender(); } else menuClose(true); }
    else if (k === 'ArrowDown') { stop(); if (n) M.btns[(i + 1) % n].focus(); } else if (k === 'ArrowUp') { stop(); if (n) M.btns[(i <= 0 ? n : i) - 1].focus(); }
    else if (k === 'Home') { stop(); if (n) M.btns[0].focus(); } else if (k === 'End') { stop(); if (n) M.btns[n - 1].focus(); }
    else if (k === 'Enter' || k === ' ' || (k === 'ArrowRight' && i >= 0 && M.btns[i]._it.sub)) { stop(); if (i >= 0) menuAct(M.btns[i]._it); }
    else if ((k === 'ArrowLeft' || k === 'Backspace') && M.lv.length > 1) { stop(); M.lv.pop(); menuRender(); }
    else if (k === 'Tab') { stop(); menuClose(true); }
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && n) { const l = k.toLowerCase(), j = M.btns.findIndex((b, x) => x > i && (b._it.l || '').toLowerCase().indexOf(l) === 0); if (j >= 0) M.btns[j].focus(); }
  }
  function menuOpen(items, o) {
    menuClose(false); o = o || {}; M.lv = [{ items, sel: 0 }]; M.opener = document.activeElement; M.ax = o.x || 0; M.ay = o.y || 0; M.key = !!o.key; M.onClose = o.onClose || null;
    const c = col(); M.el = mk('div', 'position:fixed;left:0;top:0;visibility:hidden;z-index:100001;box-sizing:border-box;min-width:208px;width:max-content;max-width:min(340px,calc(100vw - 16px));overflow:auto;overscroll-behavior:contain;padding:4px;border-radius:10px;border:1px solid ' + c.border + ';background:' + c.surface + ';color:' + c.text + ';box-shadow:0 8px 28px rgba(0,0,0,.28);font:14px "Segoe UI",system-ui,sans-serif', null, { role: 'menu', 'aria-label': o.label || 'Kontextmenü' });
    document.body.appendChild(M.el); document.addEventListener('keydown', menuKey, true); document.addEventListener('pointerdown', menuOut, true); window.addEventListener('scroll', menuScroll, true); window.addEventListener('resize', menuClose); menuRender();
  }
  window.ecMenu = { open: menuOpen, close: menuClose, isOpen: () => !!M.el, toast, modal };

  // ---------- Rechte ----------
  const roleOf = pk => { const r = (PMEMBERS[pk] || []).find(x => x[0] === 'Du'); return r ? r[1] : ''; };
  const planOk = (a, pk) => !!(a.canPlan(pk || '') || PL_OF[pk] === 'Du');
  const planWhy = pk => 'Das dürfen die Projektleitung und Bearbeiter. Du bist hier ' + (roleOf(pk) || 'Leser') + '.';
  const taskOk = (a, x) => { const pk = a.pkOf(x); return planOk(a, pk) || a.ownerOf(x) === 'Du' || a.coOf(x).includes('Du'); };
  const taskWhy = (a, x) => 'Das dürfen die Zuständigen, die Projektleitung und Bearbeiter. Du bist hier ' + (roleOf(a.pkOf(x)) || 'Leser') + '.';

  // ---------- Plankonten: Menü ----------
  const kindOf = n => (n.type === 'phase' ? 'Phase' : (n.type === 'gate' ? (n.msPoint ? 'Meilenstein' : 'Quality Gate') : (n.kindLabel || 'Arbeitspaket')));
  function nodeAdd(a, par, kind, name) {
    const pk = a.projPk(par.id), id = 'nk' + (a.state.rev || 0) + '_' + Object.keys(NODE).length, rng = kind === 'ap' || kind === 'msr'; a.planSnap(par.id);
    let st = par.start, en = rng ? a.isoAdd(par.start, 6) : par.end; if (rng && en > par.end) en = par.end;
    const c = { id, name, type: rng ? 'ms' : 'gate', start: rng ? st : en, end: en, owner: 'Du', tasks: [], done: false, kindLabel: ({ ap: 'Arbeitspaket', msr: 'Meilenstein', ms: 'Meilenstein', gate: 'Quality Gate' })[kind], msPoint: kind === 'ms', checks: kind === 'gate' ? ['Checkliste vollständig', 'Dokumente freigegeben', 'Offene Punkte bewertet'] : [] }; if (rng) c.children = [];
    par.children = (par.children || []).concat([c]); NODE[id] = c; PARENT[id] = par.id; const fit = a.fitInto(c, par) + a.autoDep(id); bump(a);
    say(a, c.kindLabel + ' „' + name + '“ unter „' + par.name + '“ angelegt (' + (rng ? fmt(D(c.start)) + ' bis ' + fmt(D(c.end)) : 'Termin ' + fmt(D(c.end))) + ').' + fit, () => { a.planStep(pk, true); });
  }
  function nodeDup(a, n) {
    const pk = a.projPk(n.id), id = 'nd' + Date.now().toString(36) + Object.keys(NODE).length; a.planSnap(n.id);
    const c = Object.assign({}, n, { id, name: n.name + ' (Kopie)', tasks: [], done: false }); delete c.arbeit; c.children = n.type === 'phase' || n.children ? [] : undefined; if (c.children === undefined) delete c.children;
    if (n.checks) c.checks = n.checks.slice(); const par = PARENT[n.id] ? NODE[PARENT[n.id]] : null, list = par ? (par.children = par.children || []) : PTREE_OF[pk];
    if (!list) return toast('Hier lässt sich nichts duplizieren.'); list.splice(list.indexOf(n) + 1, 0, c); NODE[id] = c; PARENT[id] = par ? par.id : null; if (!par) list.sort((x, y) => (x.start < y.start ? -1 : 1)); bump(a);
    say(a, kindOf(n) + ' „' + c.name + '“ angelegt (Kopie mit denselben Terminen, ohne Unterelemente und Aufgaben).', () => { a.planStep(pk, true); });
  }
  function nodeItems(a, id) {
    const n = NODE[id]; if (!n) return []; const pk = a.projPk(id) || '', ok = planOk(a, pk), off = ok ? false : planWhy(pk), kind = kindOf(n), from = a.state.screen === 'pn' ? 'pn' : 'planung', own = !!a.nodeOwner(id);
    const vl = a.verLevelOf(pk, id), vers = vl ? a.verOf(id) : [], kids = !!(n.children && n.children.length), pt = n.type === 'gate', deps = a.depsOf(), preds = (deps[id] || []).filter(x => NODE[x]), st = a.nodeStatus(n), derived = st === 'erledigt' && !n.done;
    const day = d => () => a.shiftNode(id, 'move', d), nameEl = () => document.querySelector('[data-nid="' + id + '"]') || document.querySelector('[data-ctx="n:' + id + '"]');
    const dsub = [{ l: '1 Tag früher', i: '◀', run: day(-1) }, { l: '1 Tag später', i: '▶', run: day(1) }, { l: '1 Woche früher', i: '⏪', run: day(-7) }, { l: '1 Woche später', i: '⏩', run: day(7) }];
    if (pt) dsub.push({ l: 'Datum wählen …', i: '📅', run: () => dateDlg('Termin von „' + shortT(n.name) + '“', n.end, v => a.setNodeDate(id, 'end', v)) });
    else { dsub.push({ l: 'Start wählen …', i: '📅', off: kids ? 'Beginn und Ende ergeben sich aus den Unterelementen. Verschiebe sie oder nutze die Zeitleiste.' : false, run: () => dateDlg('Beginn von „' + shortT(n.name) + '“', n.start, v => a.setNodeDate(id, 'start', v)) });
      dsub.push({ l: 'Ende wählen …', i: '📅', off: kids ? 'Beginn und Ende ergeben sich aus den Unterelementen. Verschiebe sie oder nutze die Zeitleiste.' : false, run: () => dateDlg('Ende von „' + shortT(n.name) + '“', n.end, v => a.setNodeDate(id, 'end', v)) }); }
    const addSub = pt && n.msPoint ? null : [{ l: 'Arbeitspaket', i: '▬', k: 'ap' }, { l: 'Meilenstein', i: '◆', k: 'ms' }, { l: 'Quality Gate', i: '▣', k: 'gate' }].map(z => ({ l: z.l, i: z.i, run: () => textDlg(z.l + ' unter „' + shortT(n.name) + '“ anlegen', 'Name', 'Neues ' + z.l, 'Anlegen', v => nodeAdd(a, n, z.k, v)) }));
    const items = [{ head: kind + ' · ' + shortT(n.name, 34) },
      { l: 'Öffnen / Bearbeiten', i: '↗', run: () => a.openNode(id, from) },
      { l: 'Umbenennen', i: '✎', off: off || (n.pd ? 'Dieses Element gehört zu einem Beispielprojekt und ist fest vorgegeben.' : false), run: () => inlineEdit(nameEl(), n.name, 'Neuer Name', v => { const o = n.name; n.name = v; if (VNODE[id]) VNODE[id].name = v; a.logH('n:' + id, 'Name', o, v); bump(a); say(a, kind + ' heißt jetzt „' + v + '“.', () => { n.name = o; if (VNODE[id]) VNODE[id].name = o; bump(a); }); }) },
      { l: 'Termin verschieben', i: '📅', off, sub: dsub },
      { l: n.done || st === 'erledigt' ? 'Wieder öffnen' : 'Als erledigt markieren', i: n.done || st === 'erledigt' ? '↺' : '✓', off: off || (derived ? 'Erledigt, weil alle Unterelemente und Aufgaben erledigt sind. Öffne dort etwas wieder.' : false), run: () => { const was = !!n.done; n.done = !was; a.logH('n:' + id, 'Status', was ? 'erledigt' : 'offen', was ? 'offen' : 'erledigt'); bump(a); say(a, '„' + n.name + '“ ist ' + (was ? 'wieder offen.' : 'erledigt.'), () => { n.done = was; bump(a); }); } },
      { sep: true },
      { l: 'Abhängigkeit hinzufügen …', i: '🔗', off, run: () => linkMode(id) },
      { l: 'Abhängigkeiten entfernen', i: '⛓', off: off || (preds.length ? false : 'Es gibt keine Vorgänger, die du entfernen könntest.'), sub: preds.map(p => ({ l: 'von „' + shortT(NODE[p].name, 30) + '“', i: '✕', run: () => unlink(a, id, p) })) },
      ].concat(vl && vl.side !== 'B' ? [
      { l: 'Verifikation verbinden …', i: '✓', off, run: () => verStart(id) },
      { l: 'Verifikation entfernen', i: '⛓', off: off || (vers.length ? false : 'Hier ist keine Verifikation verbunden.'), sub: vers.map(v => ({ l: (v.role === 'prueft' ? 'prüft „' : 'geprüft von „') + shortT(v.otherName, 26) + '“', i: '✕', run: () => verRemoveUi(a, v.pk, v.pruefung, v.gegen) })) }] : []).concat([
      { sep: true },
      { l: 'Unterelement anlegen', i: '＋', off: off || (addSub ? false : 'Ein Meilenstein-Termin hat keine Unterelemente.'), sub: addSub || [] },
      { l: 'Aufgabe anlegen …', i: '☑', off: off || (pt && n.msPoint ? 'Einem Meilenstein-Termin ordnest du Aufgaben im Detail zu.' : false), run: () => nodeAddTask(a, n) },
      { l: 'Duplizieren', i: '⧉', off: off || (n.pd ? 'Dieses Element gehört zu einem Beispielprojekt und ist fest vorgegeben.' : false), run: () => nodeDup(a, n) },
      { l: 'Löschen …', i: '🗑', danger: true, off: off || (own ? (typeof ecScLeave === 'function' && ecScLeave(a, id, 'del')) || false : 'Dieses Element gehört zu einem Beispielprojekt und lässt sich hier nicht löschen.'), run: () => confirmDlg(kind + ' löschen?', kind + ' „' + n.name + '“ in den Papierkorb legen?' + (kids ? ' Die ' + n.children.length + ' Unterpunkte bleiben erhalten.' : ''), 'Ja, löschen', () => { a.trashNode(id); toast(kind + ' „' + n.name + '“ liegt im Papierkorb.', { l: '↶ Rückgängig', run: () => a.restoreNode(id) }); }) }]);
    return items;
  }
  function unlink(a, succ, pred) { const pk = a.projPk(succ), m = a.unlinkDo(succ, pred); say(a, m, () => a.planStep(pk, true)); }

  // ---------- Verifikationslinien (V-Modell) ----------
  // Die Daten und Regeln stehen in den Methoden ver… der App (10_klasse-und-methoden.js); hier Menü, Dialoge und Hinweise.
  const VER_LB = { offen: ['○', 'offen'], bestanden: ['✓', 'bestanden'], nicht_bestanden: ['✕', 'nicht bestanden'] };
  const verCol = () => (col().dark ? '#B794F4' : '#7B3FC1');
  function verDone(a, res) { const r = a.verAdd(res.pk, res.pruefung, res.gegen); if (!r.ok) { a.setState({ pnMsg: r.msg, mvMsg: r.msg }); return toast(r.msg); } say(a, r.msg, r.undo); }
  function verSetStatus(a, pk, pr, ge, st) {
    const r = a.verSet(pk, pr, ge, { status: st }); if (r.ok) return say(a, r.msg, r.undo);
    if (r.blocked && r.pl) return confirmDlg('Trotzdem als bestanden setzen?', r.msg + ' Als Projektleitung darfst du das trotzdem. Der Verlauf vermerkt es.', 'Ja, trotzdem bestanden', () => { const r2 = a.verSet(pk, pr, ge, { status: st }, true); if (r2.ok) say(a, r2.msg, r2.undo); });
    a.setState({ pnMsg: r.msg, mvMsg: r.msg }); toast(r.msg);
  }
  function verNoteDlg(a, pk, pr, ge) {
    const e = a.verList(pk).find(z => z.pruefung === pr && z.gegen === ge); if (!e) return; const c = col(); let inp;
    modal('Notiz zur Verifikation', b => { b.appendChild(mk('div', 'font-size:13px;color:' + c.muted + ';overflow-wrap:anywhere', '„' + NODE[pr].name + '“ prüft „' + NODE[ge].name + '“')); inp = mk('textarea', inputCss(c) + ';min-height:90px;resize:vertical', null, { 'aria-label': 'Notiz' }); inp.value = e.notiz || ''; b.appendChild(inp); },
      [{ l: 'Abbrechen' }, { l: 'Speichern', primary: true, run: () => { const r = a.verSet(pk, pr, ge, { notiz: inp.value.trim() }); if (r.ok) say(a, r.msg, r.undo); else toast(r.msg); } }], { focus: 'textarea' });
  }
  function verRemoveUi(a, pk, pr, ge) { const r = a.verRemove(pk, pr, ge); if (r.ok) say(a, r.msg, r.undo); else toast(r.msg); }
  function verMenu(a, pk, pr, ge, x, y, key) {
    const e = a.verList(pk).find(z => z.pruefung === pr && z.gegen === ge); if (!e || !NODE[pr] || !NODE[ge]) return; const ok = planOk(a, pk), off = ok ? false : planWhy(pk), L = VER_LB[e.status] || VER_LB.offen, d = e.datum ? ' seit ' + dm(e.datum) : '';
    const st = (k, ic) => ({ l: VER_LB[k][1].charAt(0).toUpperCase() + VER_LB[k][1].slice(1) + (e.status === k ? ' (aktuell)' : ''), i: ic, off, run: () => { if (e.status !== k) verSetStatus(a, pk, pr, ge, k); } });
    menuOpen([{ head: 'Verifikation · ' + L[1] + d }, { l: '„' + shortT(NODE[pr].name, 24) + '“ prüft „' + shortT(NODE[ge].name, 24) + '“', i: '↦', run: () => a.openNode(pr, a.state.screen === 'pn' ? 'pn' : 'planung') }, { sep: true },
      st('bestanden', '✓'), st('nicht_bestanden', '✕'), st('offen', '○'), { sep: true },
      { l: e.notiz ? 'Notiz: „' + shortT(e.notiz, 26) + '“ ändern …' : 'Notiz hinzufügen …', i: '✎', off, run: () => verNoteDlg(a, pk, pr, ge) },
      { l: 'Verbindung entfernen', i: '🗑', danger: true, off, run: () => verRemoveUi(a, pk, pr, ge) }], { x, y, key, label: 'Menü für Verifikationslinie' });
  }
  function verStart(id) { const a = app(); if (a) linkMode(id, 'ver'); }
  window.ecVer = { menuAt: (pk, pr, ge, ev) => { const el = ev && ev.currentTarget, kb = !ev || (ev.clientX === 0 && ev.clientY === 0), r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null; verMenu(app(), pk, pr, ge, kb && r ? r.left + 8 : (ev ? ev.clientX : 20), kb && r ? r.bottom : (ev ? ev.clientY : 80), !!kb); },
    setStatus: (pk, pr, ge, st) => verSetStatus(app(), pk, pr, ge, st), note: (pk, pr, ge) => verNoteDlg(app(), pk, pr, ge), remove: (pk, pr, ge) => verRemoveUi(app(), pk, pr, ge), start: verStart,
    // „Modus Verifikation verbinden“ der V-Ansicht
    toggle: () => { const a = app(); if (!a) return; const on = !a.state.verMode; a.setState({ verMode: on ? a.state.proj : null, pnMsg: on ? 'Verifikation verbinden: Zieh vom Punkt an einem Meilenstein auf einen Meilenstein der anderen Seite des V. Rechts steht die Prüfung, links die Spezifikation.' : '' }); } };
  // Untermeilenstein und Aufgabe direkt am Meilenstein anlegen (V-Ansicht und Menü)
  function nodeAddTask(a, n) {
    const pk = a.projPk(n.id); textDlg('Aufgabe in „' + shortT(n.name) + '“ anlegen', 'Titel der Aufgabe', '', 'Anlegen', v => {
      const id = a.quickTask({ title: v, proj: a.pnm(pk), due: n.end, ms: n.id, owner: 'Du' }); n.tasks = (n.tasks || []).concat([id]); bump(a); say(a, 'Aufgabe „' + v + '“ in „' + n.name + '“ angelegt. Eine Checkliste legst du in der Aufgabe an.', () => { a.trashTask(id); n.tasks = (n.tasks || []).filter(z => z !== id); bump(a); }); });
  }
  window.ecNodeAdd = { sub: id => { const a = app(), n = NODE[id]; if (!a || !n) return; if (!planOk(a, a.projPk(id) || '')) return toast(planWhy(a.projPk(id) || '')); textDlg('Untermeilenstein unter „' + shortT(n.name) + '“ anlegen', 'Name', 'Neuer Untermeilenstein', 'Anlegen', v => nodeAdd(a, n, 'msr', v)); },
    task: id => { const a = app(), n = NODE[id]; if (!a || !n) return; if (!planOk(a, a.projPk(id) || '')) return toast(planWhy(a.projPk(id) || '')); nodeAddTask(a, n); } };

  // ---------- Verknüpfen: Ziel anklicken (Rechtsklick-Menü) ----------
  let LM = null, HLs = [], TT = null;
  const nidOf = el => { const e = el && el.closest ? el.closest('[data-nid],[data-ctx^="n:"]') : null; if (!e) return null; return e.getAttribute('data-nid') || (e.getAttribute('data-ctx') || '').slice(2); };
  const nodeEl = (t) => (t && t.closest ? t.closest('[data-nid]') : null);
  function hlClear() { HLs.forEach(h => { h.el.style.outline = h.o; h.el.style.outlineOffset = h.oo; }); HLs = []; if (TT) { TT.remove(); TT = null; } }
  function hlSet(el, res, x, y) {
    hlClear(); if (!el) return; HLs.push({ el, o: el.style.outline, oo: el.style.outlineOffset }); el.style.outline = '3px solid ' + (res.ok ? '#107C10' : '#C50F1F'); el.style.outlineOffset = '2px';
    const c = col(); TT = mk('div', 'position:fixed;z-index:100006;pointer-events:none;box-sizing:border-box;max-width:min(300px,calc(100vw - 16px));padding:8px 10px;border-radius:8px;font:12px/1.4 "Segoe UI",system-ui,sans-serif;overflow-wrap:anywhere;background:' + (res.ok ? '#107C10' : '#C50F1F') + ';color:#FFFFFF;box-shadow:0 6px 18px rgba(0,0,0,.3)', (res.ok ? '✓ ' : '✕ ') + res.msg, { role: 'tooltip' });
    document.body.appendChild(TT); const r = TT.getBoundingClientRect(), vw = document.documentElement.clientWidth; TT.style.left = Math.max(8, Math.min(x + 14, vw - r.width - 8)) + 'px';
    // Mit dem Finger liegt der Hinweis über dem Finger (sonst verdeckt ihn die Hand), mit Maus darunter
    TT.style.top = (DR.touch ? Math.max(8, y - r.height - 44) : Math.max(8, Math.min(y + 18, innerHeight - r.height - 8))) + 'px';
  }
  const verdict = (a, from, to, kind) => { if (kind === 'ver') return a.verCheck(from, to); const r = a.linkCheck(from, to); return r.ok ? { ok: true, msg: 'Loslassen: „' + shortT(NODE[to].name, 30) + '“ beginnt nach „' + shortT(NODE[from].name, 30) + '“ (Ende → Anfang).' } : r; };
  function linkDone(a, from, to) { const pk = a.projPk(to), m = a.linkDo(from, to); say(a, m, () => a.planStep(pk, true)); }
  function linkMode(from, kind) {
    const a = app(), F = NODE[from]; if (!a || !F) return; linkEnd(); const VR = kind === 'ver', inV = el => !!(el && el.closest && el.closest('[data-vmodell]'));
    const t = toast(VR ? 'Verifikation: „' + F.name + '“ ist gewählt. Jetzt den Meilenstein auf der anderen Seite des V anklicken. Esc bricht ab.' : 'Vorgänger: „' + F.name + '“. Jetzt den Nachfolger anklicken (Balken oder Zeile). Esc bricht ab.', { l: 'Abbrechen', run: () => linkEnd() }, true);
    const mv = e => { const el = e.target && e.target.closest ? e.target.closest('[data-nid],[data-ctx^="n:"]') : null; if (!el) return hlClear(); const to = nidOf(el); if (!to || to === from || (VR && !inV(el))) return hlClear(); hlSet(el, verdict(a, from, to, kind), e.clientX, e.clientY); };
    const ck = e => { if (TO && TO.contains(e.target)) return; const to = nidOf(e.target); if (!to || (VR && !inV(e.target))) { linkEnd(); return; } e.preventDefault(); e.stopPropagation(); const res = VR ? a.verCheck(from, to) : a.linkCheck(from, to); if (to === from) { return; } linkEnd(); if (!res.ok) { a.setState({ pnMsg: res.msg, mvMsg: res.msg }); toast(res.msg); } else if (VR) verDone(a, res); else linkDone(a, from, to); };
    const kd = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); linkEnd(); } };
    LM = { t, mv, ck, kd }; document.addEventListener('pointermove', mv); document.addEventListener('click', ck, true); document.addEventListener('keydown', kd, true);
  }
  function linkEnd() { if (!LM) return; document.removeEventListener('pointermove', LM.mv); document.removeEventListener('click', LM.ck, true); document.removeEventListener('keydown', LM.kd, true); LM.t.close(); LM = null; hlClear(); }

  // ---------- Verbinderpunkt (Ziehgriff) ----------
  // Maus/Stift: erscheint beim Darüberfahren. Finger: erscheint, wenn ein Balken oder Meilenstein angetippt (ausgewählt/fokussiert) ist.
  // Touch: 28 px sichtbar, 44 px Trefferfläche, touch-action:none nur am Griff (der Rest der Seite scrollt normal).
  const H = { el: null, node: null, hide: 0, touch: false, side: 'r' }, DR = { on: false, touch: false };
  // Verifikationsmodus: In der V-Ansicht zieht der Griff Verifikationslinien (violett) statt Abhängigkeiten. Rechte Meilensteine haben den Griff links (zur Mitte des V).
  const verOn = a => !!(a && a.state.verMode), inVm = el => !!(el && el.closest && el.closest('[data-vmodell]')), verSideL = (a, el) => verOn(a) && inVm(el) && el.getAttribute('data-vside') === 'R';
  function hdlInit() {
    if (H.el) return; const c = col();
    H.el = mk('div', 'position:fixed;z-index:100000;display:none;width:28px;height:28px;margin:0;padding:0;border-radius:50%;cursor:crosshair;touch-action:none;align-items:center;justify-content:center;background:transparent', null, { role: 'button', 'aria-label': 'Abhängigkeit ziehen: Linie auf einen anderen Balken oder Meilenstein ziehen (Ende → Anfang)', title: 'Auf einen anderen Balken ziehen: er beginnt dann nach diesem (Ende → Anfang)' }); H.el.className = 'ec-hdl';
    H.el.appendChild(mk('span', 'display:block;width:14px;height:14px;box-sizing:border-box;border-radius:50%;border:2px solid ' + c.acc + ';background:' + c.surface + ';box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .12s', null, { 'aria-hidden': 'true', class: 'ec-hdl-d' })); document.body.appendChild(H.el);
    H.el.addEventListener('pointerenter', () => clearTimeout(H.hide)); H.el.addEventListener('pointerleave', e => { if (!DR.on && e.pointerType !== 'touch') hdlLater(); });
    H.el.addEventListener('contextmenu', e => e.preventDefault()); // Lang-Drücken auf dem Griff öffnet kein Menü
    H.el.addEventListener('pointerdown', e => { if (!H.node || e.button > 0) return; e.preventDefault(); e.stopPropagation(); LPc(); dragStart(e); });
  }
  function hdlShow(el, touch, vis) {
    const a = app(); if (!a || LM || DR.on) return; const id = el.getAttribute('data-nid'); if (!id || !NODE[id]) return hdlHide(); const pk = a.projPk(id) || ''; if (!planOk(a, pk)) return hdlHide(); const VM = verOn(a); if (VM && !inVm(el)) return hdlHide();
    hdlInit(); clearTimeout(H.hide); H.node = el; H.touch = !!touch; const c = col(); const hc = VM ? verCol() : c.acc; H.el.firstChild.style.borderColor = hc; H.el.firstChild.style.background = touch ? hc : c.surface; H.side = verSideL(a, el) ? 'l' : 'r'; H.el.classList.toggle('ec-hdl-t', !!touch);
    const r = vis || el.getBoundingClientRect(), vw = document.documentElement.clientWidth; if (!r.width && !r.height) return hdlHide();
    const S = touch ? 44 : 28; H.el.style.width = S + 'px'; H.el.style.height = S + 'px'; H.el.style.display = 'flex';
    let x = Math.min(r.right + (touch ? 4 : 2), vw - S - 2); if (touch && r.right + 4 + S > vw - 2 && r.left - 4 - S >= 2) x = r.left - 4 - S; // kein Platz rechts: links vom Element
    if (H.side === 'l') x = Math.max(2, r.left - (touch ? 4 : 2) - S);
    H.el.style.left = Math.max(2, x) + 'px'; H.el.style.top = Math.max(2, Math.min(r.top + r.height / 2 - S / 2, innerHeight - S - 2)) + 'px';
    H.el.setAttribute('aria-label', VM ? 'Verifikation ziehen: „' + NODE[id].name + '“ auf einen Meilenstein auf der anderen Seite des V ziehen' : 'Abhängigkeit ziehen: Ende von „' + NODE[id].name + '“ auf einen anderen Eintrag ziehen'); H.el.title = VM ? 'Auf einen Meilenstein der anderen V-Seite ziehen: Verifikationslinie (Prüfung prüft Spezifikation)' : 'Auf einen anderen Balken ziehen: er beginnt dann nach diesem (Ende → Anfang)';
  }
  function hdlHide() { clearTimeout(H.hide); if (H.el) H.el.style.display = 'none'; H.node = null; H.touch = false; }
  function hdlLater() { clearTimeout(H.hide); H.hide = setTimeout(() => { if (!DR.on) hdlHide(); }, 220); }
  // scrollbare Vorfahren des Balkens (innerster zuerst) plus die Seite selbst
  function scrollers(el) { const L = []; for (let p = el && el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const cs = getComputedStyle(p); if ((/(auto|scroll)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1) || (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1)) L.push(p); } L.push(document.scrollingElement || document.documentElement); return L; }
  function dragStart(e) {
    const a = app(), from = H.node.getAttribute('data-nid'), nd = H.node, touch = e.pointerType === 'touch', r = H.el.getBoundingClientRect(), nr0 = nd.getBoundingClientRect(), kind = verOn(a) && inVm(nd) ? 'ver' : 'dep', sideL = H.side === 'l', x0 = r.left + r.width / 2, y0 = r.top + r.height / 2, ox = x0 - (sideL ? nr0.left : nr0.right), oy = y0 - (nr0.top + nr0.height / 2); if (!a || !NODE[from]) return;
    const c = col(), lc = kind === 'ver' ? verCol() : c.acc, ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:100002;pointer-events:none;overflow:visible';
    const ln = document.createElementNS(ns, 'line'); ln.setAttribute('x1', x0); ln.setAttribute('y1', y0); ln.setAttribute('x2', x0); ln.setAttribute('y2', y0); ln.setAttribute('stroke', lc); ln.setAttribute('stroke-width', '2.5'); ln.setAttribute('stroke-dasharray', '7 5'); ln.setAttribute('stroke-linecap', 'round'); svg.appendChild(ln);
    const dot = document.createElementNS(ns, 'circle'); dot.setAttribute('r', touch ? '8' : '5'); dot.setAttribute('fill', lc); dot.setAttribute('cx', x0); dot.setAttribute('cy', y0); svg.appendChild(dot); document.body.appendChild(svg);
    DR.on = true; DR.touch = touch; DR.moved = false; const hd = H.el; try { hd.setPointerCapture(e.pointerId); } catch (er) { /* ohne */ } document.body.style.userSelect = 'none'; hd.style.opacity = '.35';
    let px = x0, py = y0, raf = 0; const sc = scrollers(nd);
    const at = (x, y) => { const L = document.elementsFromPoint(x, y); for (const z of L) { const t = z.closest ? z.closest('[data-nid]') : null; if (t && t !== nd && t.getAttribute('data-nid') !== from && (kind !== 'ver' || inVm(t))) return t; } return null; };
    // Linie und Hervorhebung für die aktuelle Zeigerstelle (px, py) neu berechnen; der Start folgt dem Balken, wenn gescrollt wird
    const paint = () => { if (nd.isConnected) { const nr = nd.getBoundingClientRect(); ln.setAttribute('x1', (sideL ? nr.left : nr.right) + ox); ln.setAttribute('y1', nr.top + nr.height / 2 + oy); }
      ln.setAttribute('x2', px); ln.setAttribute('y2', py); dot.setAttribute('cx', px); dot.setAttribute('cy', py); const t = at(px, py); if (!t) return hlClear(); const to = t.getAttribute('data-nid'); hlSet(t, verdict(a, from, to, kind), px, py); };
    const mv = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) DR.moved = true; px = ev.clientX; py = ev.clientY; paint(); };
    // Auto-Scroll: nähert sich der Zeiger dem Rand eines scrollbaren Containers (Gantt/Zeitachse) oder der Seite, scrollt dieser langsam mit (Maus und Finger)
    const EDGE = 56, MAXV = 5; // höchstens 5 px je Bild (ca. 300 px/s), nahe am Rand langsamer
    const step = () => { raf = 0; if (!DR.on) return; let dx = 0, dy = 0;
      sc.forEach(p => { const isDoc = p === (document.scrollingElement || document.documentElement), q = isDoc ? { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: innerHeight } : p.getBoundingClientRect(), L = Math.max(q.left, 0), T = Math.max(q.top, 0), R = Math.min(q.right, document.documentElement.clientWidth), B = Math.min(q.bottom, innerHeight);
        const spd = d => Math.max(1, Math.round(MAXV * Math.min(1, (EDGE - d) / EDGE)));
        if (!dx && py >= T - EDGE && py <= B + EDGE) { if (px < L + EDGE && p.scrollLeft > 0) dx = -spd(Math.max(0, px - L)); else if (px > R - EDGE && p.scrollLeft < p.scrollWidth - p.clientWidth - 1) dx = spd(Math.max(0, R - px)); if (dx) { const b = p.scrollLeft; p.scrollLeft += dx; if (p.scrollLeft === b) dx = 0; else dx = 1; } }
        if (!dy && px >= L - EDGE && px <= R + EDGE) { if (py < T + EDGE && p.scrollTop > 0) dy = -spd(Math.max(0, py - T)); else if (py > B - EDGE && p.scrollTop < p.scrollHeight - p.clientHeight - 1) dy = spd(Math.max(0, B - py)); if (dy) { const b = p.scrollTop; p.scrollTop += dy; if (p.scrollTop === b) dy = 0; else dy = 1; } } });
      if (dx || dy) paint(); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    const end = (ev, ok, keep) => { cancelAnimationFrame(raf); raf = 0; hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', cn); document.removeEventListener('keydown', kd, true); try { hd.releasePointerCapture(e.pointerId); } catch (er) { /* ohne */ }
      svg.remove(); hlClear(); DR.on = false; DR.touch = false; hd.style.opacity = ''; document.body.style.userSelect = ''; if (!keep) selClear(); setTimeout(() => { DR.moved = false; }, 400); return ok; };
    const up = ev => { px = ev.clientX; py = ev.clientY; const t = at(px, py), tap = !DR.moved; end(ev, true, touch && tap); if (touch && tap) { toast(kind === 'ver' ? 'Zieh den Punkt auf einen Meilenstein der anderen Seite des V. Dann prüft die rechte Seite die linke.' : 'Zieh den Punkt auf einen anderen Balken oder Meilenstein. Er beginnt dann nach diesem.'); return; } if (!t) { if (touch) toast('Verknüpfen abgebrochen: Du hast nicht auf einem Balken oder Meilenstein losgelassen.'); return; } const to = t.getAttribute('data-nid'), res = kind === 'ver' ? a.verCheck(from, to) : a.linkCheck(from, to); if (!res.ok) { a.setState({ pnMsg: res.msg, mvMsg: res.msg }); toast(res.msg); } else if (kind === 'ver') verDone(a, res); else linkDone(a, from, to); };
    const cn = ev => { end(ev, false); if (touch) toast('Verknüpfen abgebrochen.'); }, kd = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); end(ev, false); toast('Verknüpfen abgebrochen.'); } };
    hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', cn); document.addEventListener('keydown', kd, true);
  }
  document.addEventListener('pointerover', e => { if (e.pointerType === 'touch' || DR.on || LM) return; if (H.el && H.el.contains(e.target)) return; const el = nodeEl(e.target); if (el && !el.closest('[role=menu],[role=dialog]')) hdlShow(el); else if (H.node) hdlLater(); });
  // Finger: Das zuletzt angetippte Element (Balken/Meilenstein) gilt als ausgewählt. Solange es sichtbar und nicht verdeckt ist
  // (z. B. von der Detailansicht, die das Antippen öffnet), sitzt der große Griff daneben und wandert beim Scrollen mit.
  // Tippen auf eine freie Stelle (ohne offene Detailansicht) wählt ab.
  let TP = null, SEL = null, selT = 0, selMiss = 0, selRaf = 0; const idOfEl = el => el && el.getAttribute('data-nid');
  function selClear() { SEL = null; clearInterval(selT); selT = 0; hdlHide(); }
  function selSet(id) { SEL = id; selMiss = 0; clearInterval(selT); selT = setInterval(hdlSync, 350); hdlSync(); }
  // sichtbarer Teil des Elements: geschnitten mit Fenster und allen scrollbaren Vorfahren
  function visRect(el) { const r = el.getBoundingClientRect(); let L = Math.max(r.left, 0), T = Math.max(r.top, 0), R = Math.min(r.right, document.documentElement.clientWidth), B = Math.min(r.bottom, innerHeight);
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX + cs.overflowY)) { const q = p.getBoundingClientRect(); L = Math.max(L, q.left); T = Math.max(T, q.top); R = Math.min(R, q.right); B = Math.min(B, q.bottom); } }
    return R - L > 2 && B - T > 2 ? { left: L, top: T, right: R, bottom: B, width: R - L, height: B - T } : null; }
  function hdlSync() {
    if (!SEL) return; if (DR.on) return; if (LM || M.el || document.querySelector('[role=dialog][aria-modal=true]')) return hdlHide();
    const el = document.querySelector('[data-nid="' + SEL + '"]'); if (!el || !el.offsetParent) { if (++selMiss > 4) selClear(); else hdlHide(); return; } selMiss = 0;
    const v = visRect(el); if (!v) return hdlHide(); const top = document.elementFromPoint(v.left + v.width / 2, v.top + v.height / 2);
    if (!top || !((H.el && H.el.contains(top)) || idOfEl(nodeEl(top)) === SEL)) return hdlHide();
    const hr = H.el && H.el.style.display === 'flex' && H.touch && H.node === el ? H.el.getBoundingClientRect() : null, S = 44, want = verSideL(app(), el) ? Math.max(2, v.left - 4 - S) : Math.min(v.right + 4, document.documentElement.clientWidth - S - 2);
    if (hr && Math.abs(hr.top - (v.top + v.height / 2 - S / 2)) < 1 && (Math.abs(hr.left - want) < 1 || Math.abs(hr.left - (v.left - 4 - S)) < 1)) return; hdlShow(el, true, v);
  }
  const syncSoon = () => { if (!SEL || selRaf) return; selRaf = requestAnimationFrame(() => { selRaf = 0; hdlSync(); }); };
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; if (H.el && H.el.contains(e.target)) return; const n = nodeEl(e.target); TP = { x: e.clientX, y: e.clientY, id: idOfEl(n) };
    if (SEL && !n && !(app() && app().state.panel) && !(e.target.closest && e.target.closest('[role=dialog],[role=menu]'))) selClear(); }, true);
  document.addEventListener('pointermove', e => { if (TP && e.pointerType === 'touch' && Math.hypot(e.clientX - TP.x, e.clientY - TP.y) > 10) TP = null; }, { passive: true });
  document.addEventListener('pointercancel', () => { TP = null; }, { passive: true });
  document.addEventListener('pointerup', e => { const t = TP; TP = null; if (!t || !t.id || e.pointerType !== 'touch' || DR.on || LM || M.el || Date.now() - swallow < 700) return; if (!NODE[t.id]) return; setTimeout(() => selSet(t.id), 120); }, { passive: true });
  // Fokus auf einem Balken nach Berührung zählt ebenfalls als Auswahl
  document.addEventListener('focusin', e => { if (window.__ecLastPT !== 'touch' || DR.on || LM) return; const el = nodeEl(e.target); if (el && NODE[idOfEl(el)] && !el.closest('[role=menu],[role=dialog]')) setTimeout(() => { if (document.activeElement === el) selSet(idOfEl(el)); }, 140); });
  document.addEventListener('pointerdown', e => { window.__ecLastPT = e.pointerType; }, true);
  window.addEventListener('scroll', () => { if (DR.on) return; if (SEL && H.touch) syncSoon(); else hdlHide(); }, true); window.addEventListener('resize', () => { if (DR.on) return; if (SEL) syncSoon(); else hdlHide(); });

  // ---------- vorhandene Abhängigkeitslinien: anklickbar ----------
  window.ecDepClick = (sid, pid, x, y) => {
    const a = app(); if (!a || !NODE[sid] || !NODE[pid]) return; const pk = a.projPk(sid) || '', ok = planOk(a, pk); window.__ecDepSel = sid + '>' + pid; a.drawDeps();
    menuOpen([{ head: 'Abhängigkeit' }, { l: '„' + shortT(NODE[pid].name, 26) + '“ → „' + shortT(NODE[sid].name, 26) + '“', i: '↦', run: () => a.openNode(sid, a.state.screen === 'pn' ? 'pn' : 'planung') }, { sep: true },
      { l: 'Abhängigkeit entfernen', i: '✕', danger: true, off: ok ? false : planWhy(pk), run: () => unlink(a, sid, pid) }], { x, y, label: 'Abhängigkeit', onClose: () => { window.__ecDepSel = null; a.drawDeps(); } });
  };

  // ---------- Aufgaben ----------
  const peopleOf = x => { const a = app(), pk = a.pkOf(x), real = Array.isArray(window.EC_USERS) && window.EC_USERS.length ? window.EC_USERS : null;
    if (PMEMBERS[pk] && (PMEMBERS[pk] || []).length) return PMEMBERS[pk].map(m => m[0]).filter(n => n !== 'Kunde').map(n => ({ k: n, n: n === 'Du' ? 'mich' : n }));
    return real ? real.map(u => ({ k: u.ich ? 'Du' : u.kuerzel, n: u.ich ? 'mich' : (typeof ecMentionName === 'function' ? ecMentionName(u) : (u.name || u.kuerzel)) })) : Object.keys(typeof AV === 'object' ? AV : {}).map(k => ({ k, n: k === 'Du' ? 'mich' : k })); };
  const chkOf = (a, id) => ((a.state.chk || {})[id] || (CHK_SEED[id] || []).map(([t, d]) => ({ t, d })));
  const lblOf = (a, id) => (a.state.lbl || {})[id] || LBL_SEED[id] || [];
  const nextTitle = t => { const m = /^(.*) \(Kopie(?: (\d+))?\)$/.exec(t); return m ? m[1] + ' (Kopie ' + ((+m[2] || 1) + 1) + ')' : t + ' (Kopie)'; };
  // Daten für den Zwischenspeicher: nur, was übernommen werden soll (keine Kommentare, Zeiten, Anhänge, Verlauf, Status)
  function taskSnap(a, x) { return { src: x.id, kenn: a.kenn(x), title: x.title, proj: x.proj, desc: x.desc || '', est: ecEstH(x), prio: x.prio, owner: a.ownerOf(x), co: a.coOf(x).slice(), art: x.art, sev: x.sev, epic: x.epic, rel: x.rel, priv: x.priv, due: x.due, dueTime: x.dueTime, ms: x.ms,
    bucket: (() => { const b = a.bucketOf(x); return a.catOf(x, b) === 'fertig' ? 'Backlog' : b; })(), chk: chkOf(a, x.id).map(c => c.t), lbl: lblOf(a, x.id).slice() }; }
  function taskCreate(a, d, o) {
    o = o || {}; const id = mid(), proj = o.proj || d.proj || 'Ohne Projekt', owner = d.owner || 'Du';
    const y = { id, created: (typeof EC_TODAY !== 'undefined' ? EC_TODAY : TODAY_ISO), title: o.title || nextTitle(d.title), proj, due: d.due || TODAY_ISO, bucket: 'Backlog', prio: d.prio || 'Mittel', owner, mine: owner === 'Du', ms: proj === d.proj ? (d.ms || null) : null, desc: d.desc || '', est: d.est || 1, co: (d.co || []).slice(), kopieVon: d.src };
    ['art', 'sev', 'epic', 'rel', 'priv', 'dueTime'].forEach(k => { if (d[k] !== undefined && d[k] !== null && d[k] !== '') y[k] = d[k]; }); if (proj !== d.proj) { delete y.epic; delete y.rel; }
    TASKS.push(y); TASK[id] = y; a.kenn(y); const bk = Object.assign({}, a.state.bk), done = Object.assign({}, a.state.done), chk = Object.assign({}, a.state.chk), lbl = Object.assign({}, a.state.lbl);
    const bks = a.bucketsOf(a.pkOf(y)), want = o.bucket || d.bucket, b0 = bks.find(b => b.key === want && b.cat !== 'fertig') || bks.find(b => b.key === 'Backlog') || bks.find(b => b.cat !== 'fertig') || { key: 'Backlog' };
    bk[id] = b0.key; done[id] = false; chk[id] = (d.chk || []).map(t => ({ t, d: false })); if (d.lbl && d.lbl.length) lbl[id] = d.lbl.slice();
    a.setState({ bk, done, chk, lbl, rev: (a.state.rev || 0) + 1 }); a.logH('t:' + id, 'Angelegt', '', 'Kopie von ' + d.kenn + ' „' + d.title + '“'); return id;
  }
  function taskDup(a, id, o) {
    const x = TASK[id]; if (!x) return; const nid = taskCreate(a, taskSnap(a, x), o), s = a.state, from = s.panel && s.panel.from ? s.panel.from : (s.screen || 'arbeit');
    a.setState({ panel: { kind: 'task', id: nid, from }, pSub: 'details', akMsg: '' }); say(a, 'Kopie „' + TASK[nid].title + '“ angelegt (offen, Checkliste ohne Haken). Du kannst sie jetzt anpassen.', () => { a.trashTask(nid); });
    setTimeout(() => { const f = document.querySelector('[role=complementary] input[type=text], aside input[type=text], [data-panel] input[type=text]'); if (f && /titel|name/i.test((f.getAttribute('aria-label') || '') + f.id)) { f.focus(); } }, 150); return nid;
  }
  const CLIP = { d: null };
  function taskCopy(a, id) { const x = TASK[id]; if (!x) return; CLIP.d = taskSnap(a, x); toast('„' + shortT(x.title) + '“ kopiert. Mit Strg+V in einer Liste oder einem Board als Duplikat einfügen.'); }
  function taskPaste(a, el) {
    const d = CLIP.d; if (!d) return toast('Noch nichts kopiert. Erst eine Aufgabe mit Strg+C oder im Rechtsklick-Menü kopieren.'); const s = a.state, o = {};
    if (s.screen === 'projekt' && PNAME_OF[s.proj]) o.proj = PNAME_OF[s.proj]; else if (s.screen === 'pn') { const u = (s.uprojs || []).find(z => z.key === s.upSel); if (u) o.proj = u.name; }
    const tg = el && el.closest ? el.closest('[data-paste-bucket]') : null; if (tg) o.bucket = tg.getAttribute('data-paste-bucket');
    const nid = taskCreate(a, d, o); a.setState({ panel: { kind: 'task', id: nid, from: s.screen || 'arbeit' }, pSub: 'details', akMsg: '' }); say(a, 'Duplikat „' + TASK[nid].title + '“ eingefügt' + (o.proj ? ' in „' + o.proj + '“' : '') + (o.bucket ? ', Spalte „' + a.bucketName(TASK[nid], a.bucketOf(TASK[nid])) + '“' : '') + '.', () => { a.trashTask(nid); });
  }
  // Checkliste aus anderer Aufgabe übernehmen: Suche mit Auswahlliste, Punkte kommen unten dazu, ohne Haken
  function chkImport(a, id) {
    const x = TASK[id]; if (!x) return; const c = col(); let q, list;
    modal('Checkliste aus anderer Aufgabe übernehmen', (b, ctl) => {
      b.appendChild(mk('div', 'font-size:13px;color:' + c.muted, 'Such eine Aufgabe mit Checkliste aus. Ihre Punkte werden unten angehängt, ohne Haken.'));
      q = mk('input', inputCss(c), null, { type: 'search', 'aria-label': 'Aufgabe suchen', placeholder: 'Titel oder Kennung …', 'aria-controls': 'ec-ck-list' }); b.appendChild(q);
      list = mk('div', 'display:flex;flex-direction:column;gap:2px;max-height:min(46vh,320px);overflow:auto', null, { role: 'listbox', id: 'ec-ck-list', 'aria-label': 'Aufgaben mit Checkliste' }); b.appendChild(list);
      const fill = () => { const w = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean); list.innerHTML = '';
        const hits = TASKS.filter(z => z.id !== id && TASK[z.id] && chkOf(a, z.id).length && w.every(k => (z.title + ' ' + a.kenn(z) + ' ' + (z.proj || '')).toLowerCase().indexOf(k) >= 0)).slice(0, 30);
        if (!hits.length) list.appendChild(mk('div', 'padding:10px;color:' + c.muted, 'Keine Aufgabe mit Checkliste gefunden.'));
        hits.forEach(z => { const n = chkOf(a, z.id).length, it = mk('button', 'display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:44px;padding:8px 10px;border-radius:8px;border:1px solid ' + c.border + ';background:' + c.surface2 + ';color:' + c.text + ';font:inherit;text-align:left;cursor:pointer', null, { type: 'button', role: 'option' });
          it.appendChild(mk('span', 'font-weight:600;overflow-wrap:anywhere', a.kenn(z) + ' ' + z.title)); it.appendChild(mk('span', 'font-size:12px;color:' + c.muted, n + (n === 1 ? ' Punkt' : ' Punkte') + ' · ' + (z.proj || '')));
          it.addEventListener('click', () => { const add = chkOf(a, z.id).map(k => ({ t: k.t, d: false })), cur = chkOf(a, id), chk = Object.assign({}, a.state.chk, { [id]: cur.concat(add) }); a.setState({ chk }); ctl.close(); say(a, add.length + (add.length === 1 ? ' Punkt' : ' Punkte') + ' aus „' + z.title + '“ unten angehängt, ohne Haken.', () => { a.setState({ chk: Object.assign({}, a.state.chk, { [id]: cur }) }); }); }); list.appendChild(it); }); };
      q.addEventListener('input', fill); fill();
    }, [{ l: 'Schließen' }], { focus: 'input[type=search]' });
  }
  const guard = (id, fn) => { const a = app(), x = TASK[id]; if (!a || !x) return; if (!taskOk(a, x)) return toast(taskWhy(a, x)); return fn(a, x); };
  window.ecTask = { dup: (id, o) => guard(id, a => taskDup(a, id, o)), copy: id => taskCopy(app(), id), paste: el => taskPaste(app(), el), chkImport: id => guard(id, a => chkImport(a, id)) };

  // ---------- Zurückstellen ----------
  const zsText = z => z ? (z.art === 'wartet' ? '⏸ wartet auf ' + (z.wer ? (z.wer === 'Du' ? 'dich' : z.wer) + (z.text ? ': ' : '') : '') + (z.text || (z.wer ? '' : 'Rückmeldung')) : '⏸ später') + (z.bis ? ' · Wiedervorlage ' + dm(z.bis) : '') : '';
  window.ecZsText = zsText;
  function zsSet(a, x, z) {
    const o = x.zs; x.zs = z; delete x.zsWieder; a.logH('t:' + x.id, 'Zurückgestellt', o ? zsText(o) : 'aktiv', zsText(z));
    if (z.art === 'wartet' && (z.wer || z.text)) a.setState({ wait: Object.assign({}, a.state.wait, { [x.id]: { who: z.wer === 'Du' ? 'mir' : (z.wer || 'extern'), why: z.text || '', until: z.bis ? dm(z.bis) : '', since: TODAY_DM } }) });
    bump(a); say(a, '„' + shortT(x.title) + '“ ist zurückgestellt (' + zsText(z).replace('⏸ ', '') + '). Status und Fälligkeit bleiben erhalten.', () => { if (o) x.zs = o; else delete x.zs; bump(a); });
  }
  function zsDialog(a, id) {
    const x = TASK[id]; if (!x) return; const c = col(), ppl = peopleOf(x).filter(p => p.k !== 'Du'); const st = Object.assign({ art: 'wartet', wer: '', text: '', bis: '' }, x.zs || {}); let body;
    const chipCss = on => 'min-height:36px;padding:0 12px;border-radius:999px;border:2px solid ' + (on ? c.acc : c.border) + ';background:' + (on ? c.soft : c.surface) + ';color:' + c.text + ';font:inherit;font-size:13px;font-weight:600;cursor:pointer';
    const draw = () => { body.innerHTML = '';
      body.appendChild(mk('div', 'font-size:13px;color:' + c.muted, 'Die Aufgabe ruht, bis du sie fortsetzt. Status und Fälligkeit bleiben. Sie verschwindet aus Meine Arbeit, Mein Tag, Fokus und der Auslastung; in Listen und Boards bleibt sie sichtbar, gedämpft.'));
      const g = mk('div', 'display:flex;flex-wrap:wrap;gap:6px', null, { role: 'radiogroup', 'aria-label': 'Grund' });
      [['wartet', '⏳ Wartet auf …'], ['spaeter', '🕓 Später, gerade keine Priorität']].forEach(([k, l]) => { const b = mk('button', chipCss(st.art === k), l, { type: 'button', role: 'radio', 'aria-checked': st.art === k ? 'true' : 'false' }); b.addEventListener('click', () => { st.art = k; draw(); }); g.appendChild(b); }); body.appendChild(g);
      if (st.art === 'wartet') { body.appendChild(mk('label', 'font-weight:600', 'Worauf wartest du?'));
        const t = mk('input', inputCss(c), null, { type: 'text', 'aria-label': 'Worauf wartest du?', placeholder: 'z. B. Angebot vom Lieferanten' }); t.value = st.text; t.addEventListener('input', () => { st.text = t.value; }); body.appendChild(t);
        body.appendChild(mk('label', 'font-weight:600', 'Auf wen? (optional)')); const sel = mk('select', inputCss(c), null, { 'aria-label': 'Auf wen wartest du?' }); sel.appendChild(mk('option', null, 'niemand Bestimmtes', { value: '' })); ppl.forEach(p => sel.appendChild(mk('option', null, p.n, { value: p.k }))); sel.value = st.wer; sel.addEventListener('change', () => { st.wer = sel.value; }); body.appendChild(sel); }
      body.appendChild(mk('label', 'font-weight:600', 'Wiedervorlage (optional)'));
      const ch = mk('div', 'display:flex;flex-wrap:wrap;gap:6px', null, { role: 'group', 'aria-label': 'Wiedervorlage' });
      [['', 'Keine'], [isoPlus(1), 'Morgen'], [montag(), 'Nächste Woche'], [isoPlus(14), 'In 2 Wochen']].forEach(([v, l]) => { const b = mk('button', chipCss(st.bis === v), l, { type: 'button', 'aria-pressed': st.bis === v ? 'true' : 'false' }); b.addEventListener('click', () => { st.bis = v; draw(); }); ch.appendChild(b); }); body.appendChild(ch);
      const di = mk('input', inputCss(c), null, { type: 'date', 'aria-label': 'Wiedervorlage: Datum wählen', min: isoPlus(1) }); di.value = st.bis; di.addEventListener('change', () => { st.bis = di.value; draw(); }); body.appendChild(di);
      body.appendChild(mk('div', 'font-size:12px;color:' + c.muted, st.bis ? 'Am ' + dm(st.bis) + ' wird die Aufgabe wieder aktiv und du bekommst einen Hinweis.' : 'Ohne Datum bleibt sie zurückgestellt, bis du „Fortsetzen“ wählst.')); };
    modal('⏸ Zurückstellen: ' + shortT(x.title, 50), (b) => { body = b; draw(); }, [{ l: 'Abbrechen' }, { l: 'Zurückstellen', primary: true, run: () => { if (st.bis && st.bis <= TODAY_ISO) { toast('Die Wiedervorlage muss in der Zukunft liegen.'); return false; } zsSet(a, x, { art: st.art, wer: st.art === 'wartet' ? st.wer : '', text: st.art === 'wartet' ? st.text.trim() : '', bis: st.bis || '', seit: TODAY_ISO, von: 'Du' }); } }], { w: 460 });
  }
  function zsResume(a, id, auto) {
    const x = TASK[id]; if (!x || !x.zs) return; const o = x.zs; delete x.zs; if (auto) x.zsWieder = TODAY_ISO; a.logH('t:' + id, auto ? 'Wieder aktiv (Wiedervorlage)' : 'Fortgesetzt', zsText(o), 'aktiv'); bump(a);
    say(a, '„' + shortT(x.title) + '“ ist wieder aktiv.', () => { x.zs = o; bump(a); });
    if (x.due && x.due < TODAY_ISO && !a.isDone(x)) { const c = col();
      modal('Fälligkeit liegt in der Vergangenheit, neu setzen?', (b, ctl) => { b.appendChild(mk('div', null, '„' + x.title + '“ war am ' + dm(x.due) + ' fällig. Neuer Termin:')); const g = mk('div', 'display:flex;flex-wrap:wrap;gap:6px');
        [['Heute', TODAY_ISO], ['Morgen', isoPlus(1)], ['Nächste Woche', montag()]].forEach(([l, v]) => { const bt = mk('button', 'min-height:38px;padding:0 14px;border-radius:999px;border:2px solid ' + c.acc + ';background:' + c.soft + ';color:' + c.text + ';font:inherit;font-weight:600;cursor:pointer', l, { type: 'button' }); bt.addEventListener('click', () => { a.changeDue(id, v); ctl.close(); }); g.appendChild(bt); }); b.appendChild(g);
        const di = mk('input', inputCss(c), null, { type: 'date', 'aria-label': 'Datum wählen' }); di.addEventListener('change', () => { if (di.value) { a.changeDue(id, di.value); ctl.close(); } }); b.appendChild(di); }, [{ l: 'So lassen' }]);
    }
  }
  window.ecZs = { dialog: id => guard(id, a => zsDialog(a, id)), resume: id => guard(id, a => zsResume(a, id, false)),
    tick: a => { if (a._zsT) return; const due = TASKS.filter(x => x.zs && x.zs.bis && x.zs.bis <= TODAY_ISO && TASK[x.id]); if (!due.length) return; a._zsT = setTimeout(() => { a._zsT = 0; due.forEach(x => { if (x.zs && x.zs.bis && x.zs.bis <= TODAY_ISO) { const o = x.zs; delete x.zs; x.zsWieder = TODAY_ISO; a.logH('t:' + x.id, 'Wieder aktiv (Wiedervorlage)', zsText(o), 'aktiv'); } }); bump(a); }, 0); } };

  function taskItems(a, id) {
    const x = TASK[id]; if (!x) return []; const ok = taskOk(a, x), off = ok ? false : taskWhy(a, x), plain = !x.story && !x.kb, s = a.state, from = s.screen || 'arbeit', dn = a.isDone(x), pk = a.pkOf(x);
    const due = iso => () => a.changeDue(id, iso), el = () => document.querySelector('[data-ctx="t:' + id + '"]');
    const bks = plain ? a.bucketsOf(pk).map(b => [b.key, b.name]) : [['Backlog', 'Backlog'], ['Fokus', 'Fokus'], ['Warten auf', 'Warten auf'], ['Erledigt', 'Erledigt']], curB = a.bucketOf(x);
    const own = a.ownerOf(x), zs = x.zs;
    return [{ head: ecArt(x) === 'aufgabe' ? 'Aufgabe · ' + a.kenn(x) : VTYP[ecArt(x)][0] + ' · ' + a.kenn(x) },
      { l: 'Öffnen', i: '↗', run: () => a.openTask(id, from) },
      { l: 'Umbenennen', i: '✎', off: off || (plain ? false : 'Titel von Stories und Karten änderst du dort, wo sie angelegt sind.'), run: () => inlineEdit(el(), x.title, 'Neuer Titel', v => { const o = x.title; x.title = v; a.logH('t:' + id, 'Titel', o, v); bump(a); say(a, 'Titel geändert.', () => { x.title = o; bump(a); }); }) },
      { l: dn ? 'Wieder öffnen' : 'Als erledigt markieren', i: dn ? '↺' : '✓', off, run: () => a.toggleDone(id) },
      { l: 'Status setzen', i: '▤', off, sub: bks.map(([k, n]) => ({ l: (k === curB ? '● ' : '') + n, run: () => a.bucketTo(id, k) })) },
      { l: 'Zuweisen', i: '👤', off, sub: peopleOf(x).map(p => ({ l: (p.k === own ? '● ' : '') + p.n, run: () => a.reassign(id, p.k) })) },
      { l: 'Fälligkeit', i: '📅', off, sub: [{ l: 'Heute (' + dm(TODAY_ISO) + ')', run: due(TODAY_ISO) }, { l: 'Morgen (' + dm(isoPlus(1)) + ')', run: due(isoPlus(1)) }, { l: 'Nächste Woche (' + dm(montag()) + ')', run: due(montag()) }, { l: 'Datum wählen …', run: () => dateDlg('Fällig am', x.due, v => a.changeDue(id, v)) }] },
      { l: 'Priorität', i: '⚑', off, sub: Object.keys(PRIO).map(p => ({ l: (p === x.prio ? '● ' : '') + p, run: () => { const o = x.prio; a.logH('t:' + id, 'Priorität', o, p); x.prio = p; bump(a); say(a, 'Priorität: ' + p + '.', () => { x.prio = o; bump(a); }); } })) },
      zs ? { l: 'Fortsetzen', i: '▶', off, run: () => zsResume(a, id, false) } : { l: 'Zurückstellen …', i: '⏸', off: off || (dn ? 'Erledigte Aufgaben lassen sich nicht zurückstellen.' : false), run: () => zsDialog(a, id) },
      { sep: true },
      { l: 'Duplizieren', i: '⧉', off: plain ? false : 'Stories und Karten lassen sich nur dort duplizieren, wo sie angelegt sind.', run: () => taskDup(a, id) },
      { l: 'Kopieren', i: '⎘', kbd: 'Strg+C', run: () => taskCopy(a, id) },
      CLIP.d ? { l: 'Einfügen als Duplikat', i: '📋', kbd: 'Strg+V', run: () => taskPaste(a, el()) } : null,
      { l: 'Link kopieren', i: '🔗', run: () => { const url = location.origin + location.pathname + '#' + a.kenn(x); try { navigator.clipboard.writeText(url); toast('Link kopiert: ' + url); } catch (e) { toast('Link: ' + url); } } },
      { sep: true },
      { l: 'Löschen …', i: '🗑', danger: true, off: off || (plain ? false : 'Stories und Karten löschst du dort, wo sie angelegt sind.'), run: () => confirmDlg('Aufgabe löschen?', '„' + x.title + '“ (' + a.kenn(x) + ') in den Papierkorb legen? 30 Tage lang lässt sie sich wiederherstellen.', 'Ja, löschen', () => { a.trashTask(id); toast('„' + shortT(x.title) + '“ liegt im Papierkorb.', { l: '↶ Rückgängig', run: () => a.restoreTask(id) }); }) }].filter(Boolean);
  }

  // ---------- Auslösen ----------
  const ctxOf = t => { const e = t && t.closest ? t.closest('[data-ctx],[data-nid]') : null; if (!e) return null; const v = e.getAttribute('data-ctx') || ''; let m = /^([nt]):(.+)$/.exec(v); if (!m && e.getAttribute('data-nid')) m = [0, 'n', e.getAttribute('data-nid')]; return m ? { kind: m[1], id: m[2], el: e } : null; };
  function openFor(cx, x, y, key) {
    const a = app(); if (!a) return false; const items = cx.kind === 'n' ? nodeItems(a, cx.id) : taskItems(a, cx.id); if (!items.length) return false; hdlHide(); menuOpen(items, { x, y, key, label: cx.kind === 'n' ? 'Menü für Planelement' : 'Menü für Aufgabe' }); return true;
  }
  let swallow = 0, LP = null;
  document.addEventListener('contextmenu', e => { if (M.el && M.el.contains(e.target)) { e.preventDefault(); return; } if (isEdit(e.target) || (e.target.closest && e.target.closest('[role=dialog]'))) return;
    const cx = ctxOf(e.target); if (!cx) return; e.preventDefault(); if (M.el && Date.now() - swallow < 900) return; const kb = e.clientX === 0 && e.clientY === 0 && e.button === 0 && e.detail === 0;
    if (kb) { const r = cx.el.getBoundingClientRect(); openFor(cx, r.left + 12, r.bottom - 4, true); } else openFor(cx, e.clientX, e.clientY, false); });
  document.addEventListener('keydown', e => { if (M.el || DR.on) return; if (!(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) return; if (isEdit(e.target)) return; const cx = ctxOf(document.activeElement); if (!cx) return; e.preventDefault(); const r = cx.el.getBoundingClientRect(); openFor(cx, Math.max(8, r.left + 12), Math.min(r.bottom - 4, innerHeight - 16), true); });
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || isEdit(e.target) || M.el) return; const cx = ctxOf(e.target); if (!cx) return; LPc(); const x = e.clientX, y = e.clientY;
    LP = { x, y, t: setTimeout(() => { LP = null; swallow = Date.now(); openFor(cx, x, y, false); }, 500) }; }, { passive: true });
  const LPc = () => { if (LP) { clearTimeout(LP.t); LP = null; } };
  document.addEventListener('pointermove', e => { if (LP && Math.hypot(e.clientX - LP.x, e.clientY - LP.y) > 10) LPc(); }, { passive: true });
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, LPc, { passive: true })); window.addEventListener('scroll', LPc, true);
  document.addEventListener('click', e => { if (Date.now() - swallow < 700) { e.preventDefault(); e.stopPropagation(); } }, true);
  // Strg/Cmd+C und +V für Aufgaben (nicht in Eingabefeldern, nicht bei markiertem Text)
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || M.el || document.querySelector('[role=dialog][aria-modal=true]') || isEdit(e.target)) return; const k = String(e.key).toLowerCase(); if (k !== 'c' && k !== 'v') return; const a = app(); if (!a) return;
    if (k === 'c') { if (String(window.getSelection && window.getSelection()) !== '') return; const cx = ctxOf(document.activeElement), p = a.state.panel; const id = cx && cx.kind === 't' ? cx.id : (p && p.kind === 'task' ? p.id : null); if (id && TASK[id]) { e.preventDefault(); taskCopy(a, id); } }
    else { const here = document.querySelector('[data-ctx^="t:"]') || document.querySelector('[data-paste-bucket]'); if (!here || !CLIP.d) { if (here && !CLIP.d) { /* nichts kopiert: stiller Hinweis nur auf Wunsch */ } return; } e.preventDefault(); taskPaste(a, document.querySelector('[data-paste-bucket]:hover') || document.activeElement); }
  });
  // ---------- Verifikationslinie am Untermeilenstein (V-Ansicht) ----------
  // Die Vorlage zeichnet jede Linie zunächst am Ebenen-Kasten. Ist der Kasten offen und der Untermeilenstein sichtbar (data-vl-a = Spezifikation links, data-vl-b = Prüfung rechts),
  // misst diese Funktion die Zeile und setzt den Endpunkt an ihren Rand zur Mitte des V; die Marke wandert mit. Wiederholbar: ohne Änderung schreibt sie nichts.
  let snapBusy = false;
  function ecVerSnap() {
    if (snapBusy) return; const root = document.querySelector('[data-vmodell]'); if (!root) return;
    const marks = root.querySelectorAll('line[data-vl]'); if (!marks.length) return; snapBusy = true;
    try {
      const C = root.getBoundingClientRect(); if (!C.width || !C.height) return;
      const num = v => Math.round(v * 100) / 100;
      // Punkt am Rand der Zeile, der zur Mitte des V zeigt (links: rechter Rand, rechts: linker Rand), in Prozent der V-Fläche
      const pt = (id, side) => { if (!id) return null; const el = root.querySelector('[data-nid="' + id + '"]'); if (!el) return null; const r = el.getBoundingClientRect(); if (!r.width || !r.height) return null;
        return [num(((side === 'L' ? r.right : r.left) - C.left) / C.width * 100), num((r.top + r.height / 2 - C.top) / C.height * 100)]; };
      const done = {};
      marks.forEach(ln => {
        const a = pt(ln.getAttribute('data-vl-a'), 'L'), b = pt(ln.getAttribute('data-vl-b'), 'R'); if (!a && !b) return;
        const cur = ['x1', 'y1', 'x2', 'y2'].map(k => +ln.getAttribute(k)), nv = [a ? a[0] : cur[0], a ? a[1] : cur[1], b ? b[0] : cur[2], b ? b[1] : cur[3]];
        ['x1', 'y1', 'x2', 'y2'].forEach((k, i) => { if (Math.abs(nv[i] - cur[i]) > 0.01) ln.setAttribute(k, String(nv[i])); });
        done[ln.getAttribute('data-vl')] = nv; });
      Object.keys(done).forEach(k => { const nv = done[k], chip = Array.prototype.find.call(root.querySelectorAll('[data-vlc]'), z => z.getAttribute('data-vlc') === k); if (!chip) return;
        const L = num((nv[0] + nv[2]) / 2) + '%', T = num((nv[1] + nv[3]) / 2) + '%'; if (chip.style.left !== L) chip.style.left = L; if (chip.style.top !== T) chip.style.top = T; });
    } finally { snapBusy = false; }
  }
  window.ecVerSnap = ecVerSnap;
  try {
    let snapT = 0; const later = () => { if (snapT) return; snapT = requestAnimationFrame(() => { snapT = 0; ecVerSnap(); }); };
    new MutationObserver(recs => { const v = document.querySelector('[data-vmodell]'); if (!v || !recs.some(r => v.contains(r.target) || r.target.contains(v))) return; ecVerSnap(); later(); })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['x1', 'y1', 'x2', 'y2', 'style', 'data-vl-a', 'data-vl-b'] });
    window.addEventListener('resize', later);
  } catch (er) { /* ohne Browser */ }
  // ---------- Titel im Seitenfeld: mehrzeilig, wächst mit dem Text ----------
  // Moderne Browser wachsen von selbst (CSS field-sizing). Für die anderen messen wir die Höhe nach. Enter beendet die Eingabe (kein Zeilenumbruch im Titel).
  document.addEventListener('keydown', e => { const t = e.target; if (e.key === 'Enter' && t && t.matches && t.matches('textarea[data-single]') && !e.isComposing) { e.preventDefault(); if (t.blur) t.blur(); } });
  try {
    if (!(window.CSS && CSS.supports && CSS.supports('field-sizing', 'content'))) {
      let gT = 0; const grow = () => { document.querySelectorAll('textarea[data-grow]').forEach(el => { el.style.height = 'auto'; el.style.height = (el.scrollHeight + el.offsetHeight - el.clientHeight) + 'px'; }); };
      const mo = new MutationObserver(recs => { if (gT || !recs.some(r => r.type === 'childList' || (r.target.matches && r.target.matches('textarea[data-grow]')))) return; gT = requestAnimationFrame(() => { gT = 0; grow(); mo.takeRecords(); }); });
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'value'] });
      document.addEventListener('input', e => { if (e.target && e.target.matches && e.target.matches('textarea[data-grow]')) grow(); }); window.addEventListener('resize', () => { gT = gT || requestAnimationFrame(() => { gT = 0; grow(); }); });
    }
  } catch (er) { /* ohne Browser */ }
  window.ecCtxReady = true;
}
