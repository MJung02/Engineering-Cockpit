
  renderVals() { EC_CHK = this.state.chk || {}; if ((typeof EC_REAL !== 'undefined' && EC_REAL)) { EC_UKEYS = new Set((this.state.uprojs || []).map(u => u.key)); (this.state.uprojs || []).forEach(ecRegProject); ecFillInbox(this.state); this.applyTeams(); ecPortSync(this); ecRoadRange(); } this.applyTeams();
    this._pc = this.planCodes();
    if (!this._invChk && typeof location !== 'undefined' && !(typeof EC_REAL !== 'undefined' && EC_REAL)) { this._invChk = true; const m = /#einladung=([A-Za-z0-9_-]+)/.exec(location.hash || ''); if (m) { const iv = this.invDecode(m[1]); setTimeout(() => this.setState(this.erStartPatch(iv || { bad: true })), 0); } }
    if (typeof document !== 'undefined' && !this._cfmHook) { this._cfmHook = true; document.addEventListener('click', e => { const b = e.target && e.target.closest ? e.target.closest('[data-confirm]') : null; if (!b || window.__ecAutoConfirm) return; if (b.__ecOk) { b.__ecOk = false; return; } e.preventDefault(); e.stopPropagation(); this._cfmBtn = b; this._cfmFn = b.__h && b.__h.click; this._cfmOkLabel = b.getAttribute('data-confirm-ok') || ''; this.setState({ cfm: b.getAttribute('data-confirm') }); }, true); }
    if (typeof window !== 'undefined') { clearTimeout(this._ddT); this._ddT = setTimeout(() => this.drawDeps(), 60); if (!this._ddR) { this._ddR = true; window.addEventListener('resize', () => this.drawDeps()); } }
    if (typeof window !== 'undefined' && !window.__ecNodes) window.__ecNodes = { NODE, PARENT };
    if (typeof window !== 'undefined' && window.ecZs) window.ecZs.tick(this);
    if (!this._tabHook && typeof document !== 'undefined') { this._tabHook = true; document.addEventListener('click', e => { const b = e.target && e.target.closest ? e.target.closest('[role=tab]') : null; if (b) setTimeout(() => { try { const L = b.closest('[role=tablist]'); if (L && L.scrollWidth > L.clientWidth) L.scrollTo({ left: b.offsetLeft - (L.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); } catch (x) { /* alt */ } }, 30); }, true); }
    Object.assign(PRIO, PRIO0, this.state.prioC || {});
    TASKS.forEach(x => this.kenn(x));
    const { t, accent, accentText } = this.theme();
    const s = this.state;
    const tr = TR[s.lang];