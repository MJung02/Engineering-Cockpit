// Esc schließt das oberste Pop-up (Dialog, Benachrichtigungen, Assistent, Seitenfeld) – überall, ohne dass jedes Fenster es selbst können muss.
// Zurück/Vorwärts zwischen Ansichten: jede Ansicht (Bildschirm, Projekt, Reiter) wird ein Eintrag im Browser-Verlauf.
// Damit gehen die üblichen Tasten des Browsers: Alt+← / Alt+→ (Windows, Linux), Cmd+[ / Cmd+] (Mac) und die Zurück-Taste der Maus.
if (typeof document !== 'undefined' && !window.__ecEscZurueck) { window.__ecEscZurueck = true;
  const sichtbar = el => !!el && el.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const ebene = el => { let z = 0; for (let x = el; x && x.nodeType === 1; x = x.parentElement) { const v = parseInt(getComputedStyle(x).zIndex, 10); if (!isNaN(v) && v > z) z = v; } return z; };
  const FENSTER = '[role=dialog],[role=alertdialog],[aria-modal=true],aside.ec-aside';
  // oberstes offenes Fenster: höchste Ebene; bei Gleichstand das innere (verschachtelt) bzw. das spätere
  function oberstes() {
    const L = Array.prototype.filter.call(document.querySelectorAll(FENSTER), sichtbar);
    let best = null, bz = -1;
    L.forEach(el => { const z = ebene(el); if (!best || z > bz || (z === bz && (best.contains(el) || (!el.contains(best) && (best.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))))) { best = el; bz = z; } });
    return best;
  }
  const txt = b => (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim();
  function schliessKnopf(el) {
    const B = Array.prototype.filter.call(el.querySelectorAll('button,[role=button]'), b => sichtbar(b) && !b.disabled && b.closest(FENSTER) === el);
    return B.find(b => /schließen|schliessen|close/i.test(b.getAttribute('aria-label') || b.getAttribute('title') || ''))
      || B.find(b => /^[✕×✖]$/.test((b.textContent || '').trim()))
      || B.find(b => /^(abbrechen|schließen|nein|später|nicht jetzt)$/i.test(txt(b)));
  }
  // Fenster mit Abdunklung schließen per Klick auf die Abdunklung (so wie mit der Maus)
  function abdunklung(el) {
    if (getComputedStyle(el).position === 'fixed' && el.getBoundingClientRect().width >= window.innerWidth - 2) return el;
    const vor = el.previousElementSibling;
    return vor && vor.getAttribute('aria-hidden') === 'true' && getComputedStyle(vor).position === 'fixed' ? vor : null;
  }
  function esc(e) {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && t.__h && t.__h.keydown) return;                       // Feld mit eigenem Esc (Kanban, Retro, Chat …)
    if (t && t.tagName && (t.tagName === 'TEXTAREA' || t.isContentEditable) && !t.closest('[aria-modal=true]')) { e.preventDefault(); t.blur(); return; }  // erst längeren Text verlassen
    const el = oberstes(); if (!el) return;
    const k = schliessKnopf(el);
    if (k) { e.preventDefault(); k.click(); return; }
    const ab = abdunklung(el);
    if (ab) { e.preventDefault(); ab.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return; }
    const a = window.dcApp;
    if (a && el.matches('aside.ec-aside') && a.state.panel) { e.preventDefault(); a.setState({ panel: null }); }
  }
  document.addEventListener('keydown', esc);

  // ---------- Verlauf der Ansichten ----------
  const NAV = ['screen', 'proj', 'ptab', 'upSel', 'upTab', 'team', 'rview'];
  const bild = s => { const o = {}; NAV.forEach(k => { if (k in s) o[k] = s[k]; }); return o; };
  const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const H = { liste: [], pos: -1, scharf: false, zurueck: false };
  // erst nach der ersten echten Eingabe in der App mitschreiben (nicht das Einrichten beim Start)
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (window.dcApp) H.scharf = true; }, true));
  const merken = (s, neu) => {
    try {
      if (!H.liste.length) { H.liste = [s]; H.pos = 0; history.replaceState(Object.assign({}, history.state, { ecNav: 0 }), ''); }
      H.liste = H.liste.slice(0, H.pos + 1).concat([neu]).slice(-60); H.pos = H.liste.length - 1;
      history.pushState({ ecNav: H.pos }, '');
    } catch (er) { /* ohne Verlauf (z. B. in einer eingebetteten Vorschau) */ }
  };
  if (window.DCLogic && !window.DCLogic.prototype.__ecNav) {
    const orig = window.DCLogic.prototype.setState;
    window.DCLogic.prototype.setState = function (o) {
      if (this !== window.dcApp || !H.scharf || H.zurueck) return orig.call(this, o);
      if (typeof o === 'function') o = o(this.state);
      if (!o || !NAV.some(k => k in o)) return orig.call(this, o);
      const vor = bild(this.state), r = orig.call(this, o), nach = bild(this.state);
      if (!gleich(vor, nach)) merken(vor, nach);
      return r;
    };
    window.DCLogic.prototype.__ecNav = true;
  }
  window.addEventListener('popstate', e => {
    const a = window.dcApp; if (!a || !H.liste.length) return;
    const i = e.state && typeof e.state.ecNav === 'number' ? e.state.ecNav : 0, s = H.liste[i]; if (!s) return;
    H.pos = i; H.zurueck = true;
    try { a.setState(Object.assign({}, s, { panel: null, navOpen: false })); } finally { H.zurueck = false; }
  });
  window.ecNavVerlauf = H;  // für Tests
}
