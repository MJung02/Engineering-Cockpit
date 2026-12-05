/* Engineering Cockpit – schlanke Laufzeit für den Entwurf (ohne claude.ai).
   Versteht: {{pfad}}-Platzhalter in Text und Attributen, <sc-if value>, <sc-for list as>,
   on*-Ereignisse (click, input, dragstart, dragover, drop, dragend, keydown) und setState. */
(function () {
  'use strict';
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var EV = { onclick: 'click', oninput: 'input', ondragstart: 'dragstart', ondragover: 'dragover', ondrop: 'drop', ondragend: 'dragend', onkeydown: 'keydown', onchange: 'change' };

  function parts(str) {
    var out = [], last = 0, m; HOLE.lastIndex = 0;
    while ((m = HOLE.exec(str))) { if (m.index > last) out.push(str.slice(last, m.index)); out.push({ p: m[1].split('.') }); last = m.index + m[0].length; }
    if (last < str.length) out.push(str.slice(last));
    return out;
  }

  function compile(node) {
    var res = [];
    for (var i = 0; i < node.childNodes.length; i++) {
      var n = node.childNodes[i];
      if (n.nodeType === 3) { res.push({ t: 'x', parts: parts(n.nodeValue) }); continue; }
      if (n.nodeType !== 1) continue;
      var tag = n.localName;
      if (tag === 'helmet' || tag === 'script') continue;
      if (tag === 'sc-if') { res.push({ t: 'if', p: parts(n.getAttribute('value') || '')[0].p || [], c: compile(n) }); continue; }
      if (tag === 'sc-for') { res.push({ t: 'for', p: parts(n.getAttribute('list') || '')[0].p || [], as: n.getAttribute('as'), c: compile(n) }); continue; }
      var at = [], ev = [];
      for (var k = 0; k < n.attributes.length; k++) {
        var a = n.attributes[k], nm = a.name;
        if (EV[nm.toLowerCase()]) ev.push([EV[nm.toLowerCase()], parts(a.value)]);
        else at.push([nm, parts(a.value)]);
      }
      res.push({ t: 'e', tag: tag, ns: n.namespaceURI, at: at, ev: ev, c: compile(tag === 'template' ? n.content : n) });
    }
    return res;
  }

  function lookup(p, sc) {
    var v, i, f = false;
    for (i = sc.length - 1; i >= 0; i--) { if (sc[i] && Object.prototype.hasOwnProperty.call(sc[i], p[0])) { v = sc[i][p[0]]; f = true; break; } }
    if (!f) return undefined;
    for (i = 1; i < p.length; i++) { if (v == null) return undefined; v = v[p[i]]; }
    return v;
  }
  function val(ps, sc) {
    if (ps.length === 1 && typeof ps[0] === 'object') return lookup(ps[0].p, sc);
    var s = '';
    for (var i = 0; i < ps.length; i++) { var x = ps[i]; if (typeof x === 'string') s += x; else { var v = lookup(x.p, sc); s += v == null ? '' : String(v); } }
    return s;
  }

  function build(cn, sc, out) {
    for (var i = 0; i < cn.length; i++) {
      var c = cn[i];
      if (c.t === 'x') { var tv = val(c.parts, sc); out.push(tv == null ? '' : String(tv)); continue; }
      if (c.t === 'if') { if (lookup(c.p, sc)) build(c.c, sc, out); continue; }
      if (c.t === 'for') { var l = lookup(c.p, sc); if (Array.isArray(l)) for (var j = 0; j < l.length; j++) { var fr = {}; fr[c.as] = l[j]; build(c.c, sc.concat([fr]), out); } continue; }
      var at = {}, ev = {};
      for (var a = 0; a < c.at.length; a++) { var v = val(c.at[a][1], sc); if (v == null || v === false) continue; at[c.at[a][0]] = v === true ? '' : String(v); }
      for (var e = 0; e < c.ev.length; e++) { var h = val(c.ev[e][1], sc); if (typeof h === 'function') ev[c.ev[e][0]] = h; }
      var kids = []; build(c.c, sc, kids);
      out.push({ tag: c.tag, ns: c.ns, at: at, ev: ev, kids: kids });
    }
  }

  // Markdown für Beschreibungen und Kommentare (Element mit data-md="…"): erst alles maskieren, dann wenige sichere Formate.
  // Code-Blöcke ```…```, `Code`, **fett**, *kursiv*, ~~durch~~, # Überschriften, - / 1. Listen, - [ ] Aufgaben, > Zitat, Links nur http(s)/mailto.
  function mdEsc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function mdInline(t) {
    var codes = [];
    t = t.replace(/`([^`\n]+)`/g, function (m, c) { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    t = t.replace(/\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g, function (m, l, u) { return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + l + '</a>'; });
    t = t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, function (m, v, u) { return v + '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>'; });
    t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>').replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    t = t.replace(/(^|[\s(])@([A-Za-zÄÖÜäöüß][\wÄÖÜäöüß.-]*(?:,\s[A-ZÄÖÜ][\wäöüß-]+)?)/g, '$1<b class="ec-md-at">@$2</b>');
    return t.replace(/\u0000(\d+)\u0000/g, function (m, i) { return '<code>' + codes[+i] + '</code>'; });
  }
  function ecMd(src) {
    var L = mdEsc(String(src || '').replace(/\r\n?/g, '\n')).split('\n'), out = [], i = 0, list = null;
    function zu() { if (list) { out.push('</' + list + '>'); list = null; } }
    while (i < L.length) {
      var z = L[i], m;
      if ((m = /^```\s*([\w+#.-]*)\s*$/.exec(z))) { zu(); var c = []; i++; while (i < L.length && !/^```\s*$/.test(L[i])) c.push(L[i++]); i++; out.push('<pre><code' + (m[1] ? ' data-lang="' + m[1] + '"' : '') + '>' + c.join('\n') + '</code></pre>'); continue; }
      if ((m = /^(#{1,3})\s+(.*)$/.exec(z))) { zu(); out.push('<h' + (m[1].length + 3) + '>' + mdInline(m[2]) + '</h' + (m[1].length + 3) + '>'); i++; continue; }
      if ((m = /^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/.exec(z))) { if (list !== 'ul') { zu(); out.push('<ul class="ec-md-tasks">'); list = 'ul'; } out.push('<li>' + (m[1] === ' ' ? '☐ ' : '☑ ') + mdInline(m[2]) + '</li>'); i++; continue; }
      if ((m = /^\s*[-*]\s+(.*)$/.exec(z))) { if (list !== 'ul') { zu(); out.push('<ul>'); list = 'ul'; } out.push('<li>' + mdInline(m[1]) + '</li>'); i++; continue; }
      if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(z))) { if (list !== 'ol') { zu(); out.push('<ol>'); list = 'ol'; } out.push('<li>' + mdInline(m[1]) + '</li>'); i++; continue; }
      zu();
      if ((m = /^&gt;\s?(.*)$/.exec(z))) { var q = [m[1]]; i++; while (i < L.length && (m = /^&gt;\s?(.*)$/.exec(L[i]))) { q.push(m[1]); i++; } out.push('<blockquote>' + q.map(mdInline).join('<br>') + '</blockquote>'); continue; }
      if (!z.trim()) { i++; continue; }
      var p = [z]; i++;
      while (i < L.length && L[i].trim() && !/^(```|#{1,3}\s|\s*[-*]\s|\s*\d+[.)]\s|&gt;)/.test(L[i])) p.push(L[i++]);
      out.push('<p>' + p.map(mdInline).join('<br>') + '</p>');
    }
    zu();
    return out.join('');
  }
  window.ecMd = ecMd;
  function setMd(el, v) { if (el.__md !== v) { el.__md = v; el.innerHTML = ecMd(v); } }
  function setEv(el, ev) {
    el.__h = ev; el.__l = el.__l || {};
    for (var k in ev) if (!el.__l[k]) { el.__l[k] = 1; (function (type) { el.addEventListener(type, function (e) { var h = el.__h && el.__h[type]; if (type === 'click' && el.getAttribute && el.getAttribute('data-confirm') && !window.confirm(el.getAttribute('data-confirm'))) return; if (typeof h === 'function') { try { h(e); } catch (er) { report(er); } } }); })(k); }
  }
  function setAttrs(el, at, fresh) {
    var isVal = (el.localName === 'input' && el.type !== 'file') || el.localName === 'textarea';
    if (!fresh) for (var i = el.attributes.length - 1; i >= 0; i--) { var n = el.attributes[i].name; if (!(n in at)) el.removeAttribute(n); }
    for (var k in at) {
      if (k === 'value' && isVal) { if (el.value !== at[k]) el.value = at[k]; if (fresh) el.setAttribute('value', at[k]); continue; }
      if (fresh || el.getAttribute(k) !== at[k]) el.setAttribute(k, at[k]);
    }
    if (isVal && !('value' in at) && el.value && el.localName === 'textarea' && !fresh) { /* unkontrolliert lassen */ }
  }
  function create(v) {
    if (typeof v === 'string') return document.createTextNode(v);
    var el = v.ns && v.ns !== 'http://www.w3.org/1999/xhtml' ? document.createElementNS(v.ns, v.tag) : document.createElement(v.tag);
    if (v.tag === 'input' && v.at.type) el.setAttribute('type', v.at.type);
    setAttrs(el, v.at, true); setEv(el, v.ev);
    if ('data-md' in v.at) { setMd(el, v.at['data-md']); return el; }
    for (var i = 0; i < v.kids.length; i++) el.appendChild(create(v.kids[i]));
    return el;
  }
  function same(d, v) {
    if (typeof v === 'string') return d.nodeType === 3;
    return d.nodeType === 1 && d.localName === v.tag && (d.namespaceURI || '') === (v.ns || d.namespaceURI || '') && (v.tag !== 'input' || (d.getAttribute('type') || '') === (v.at.type || ''));
  }
  function patch(parent, kids) {
    var i;
    for (i = 0; i < kids.length; i++) {
      var v = kids[i], d = parent.childNodes[i];
      if (!d) { parent.appendChild(create(v)); continue; }
      if (!same(d, v)) { parent.replaceChild(create(v), d); continue; }
      if (typeof v === 'string') { if (d.nodeValue !== v) d.nodeValue = v; continue; }
      setAttrs(d, v.at, false); setEv(d, v.ev);
      if ('data-md' in v.at) { setMd(d, v.at['data-md']); continue; }
      patch(d, v.kids);
    }
    while (parent.childNodes.length > kids.length) parent.removeChild(parent.lastChild);
  }

  var bar = null;
  function report(er) {
    if (window.console) console.error(er);
    try { window.__ecErrN = (window.__ecErrN || 0) + 1; var k0 = String(er && er.message || er); window.__ecErrSeen = window.__ecErrSeen || {}; if (window.__ecErrN <= 5 && !window.__ecErrSeen[k0]) { window.__ecErrSeen[k0] = 1; var a0 = window.dcApp, s0 = a0 && a0.state || {}; var p0 = s0.proj || s0.upSel || ''; fetch('api/v1/clientfehler', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ msg: k0.slice(0, 500), stack: String(er && er.stack || '').slice(0, 2500), screen: s0.screen, proj: p0, ptab: s0.ptab, upTab: s0.upTab, planV: (s0.upPlanV || {})[p0], mview: JSON.stringify(s0.mview || {}).slice(0, 400), panel: JSON.stringify(s0.panel || null).slice(0, 200), url: location.hash }) }).catch(function () {}); } } catch (e2) { /* Meldung ist nur Hilfe */ }
    if (!bar) { bar = document.createElement('div'); bar.setAttribute('role', 'alert'); bar.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99999;max-width:560px;padding:10px 14px;border-radius:8px;background:#C50F1F;color:#fff;font:13px Segoe UI,system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3);cursor:pointer'; bar.onclick = function () { bar.style.display = 'none'; }; document.body.appendChild(bar); }
    bar.style.display = 'block'; bar.textContent = 'Fehler im Entwurf (bitte melden): ' + (er && er.message ? er.message : String(er)) + ' – Klick blendet aus.';
  }

  var inst = null, root = null, compiled = null, pending = false;
  function render() {
    pending = false; var vals;
    try { vals = inst.renderVals(); } catch (er) { report(er); return; }
    var out = []; build(compiled, [vals], out); patch(root, out);
  }
  function schedule() { if (!pending) { pending = true; Promise.resolve().then(render); } }

  window.DCLogic = function DCLogic(props) { this.props = props || {}; };
  window.DCLogic.prototype.setState = function (o) { if (typeof o === 'function') o = o(this.state); Object.assign(this.state, o || {}); if (inst) schedule(); };

  window.dcMount = function (Component, props, tplEl, rootEl) {
    compiled = compile(tplEl.content || tplEl); root = rootEl;
    inst = new Component(props || {});
    window.dcApp = inst; render();
    return inst;
  };
  window.dcRenderNow = render;
})();
