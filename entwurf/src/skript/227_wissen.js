
    // Wissen
    const wPass = w => (s.wcat === 'alle' || w.cat === s.wcat) && (!s.wtag || w.tags.includes(s.wtag));
    const helpOf = w => w.help + (s.wHelp[w.id] ? 1 : 0);
    const openW = id => () => this.setState({ panel: { kind: 'wissen', id, from: 'wissen' }, wMsg: '' });
    const wCard = w => ({ id: w.id, cat: w.cat, color: W_CAT[w.cat], title: w.title, date: w.date, tags: w.tags, origin: w.origin, help: helpOf(w),
      teaser: w.f[0][1], hasKind: !!w.kind, kindLabel: w.kind === 'gut' ? 'Lief gut' : 'Verbessern', kindBg: w.kind === 'gut' ? GREEN : '#A33F06',
      ring: s.panel && s.panel.kind === 'wissen' && s.panel.id === w.id ? accent : t.border, reason: w.reason, open: openW(w.id) });
    const wList = WISSEN.filter(wPass).map(wCard);
    const wSuggest = WISSEN.filter(w => w.reason).map(wCard);
    const wCats = [['alle', 'Alle', t.strong]].concat(Object.keys(W_CAT).map(k => [k, k === 'Vorlage' ? 'Vorlagen' : k, W_CAT[k]])).map(([k, label, color]) => ({
      label, color, count: k === 'alle' ? WISSEN.length : WISSEN.filter(w => w.cat === k).length,
      pressed: s.wcat === k ? 'true' : 'false', ring: s.wcat === k ? accent : t.border, bg: s.wcat === k ? t.soft : t.surface,
      go: () => this.setState({ wcat: k }) }));
    const tagCount = {}; WISSEN.forEach(w => w.tags.forEach(tg => { tagCount[tg] = (tagCount[tg] || 0) + 1; }));
    const topTags = Object.entries(tagCount).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 7);
    const maxTag = topTags.length ? topTags[0][1] : 1;
    const wTopics = topTags.map(([label, count]) => ({ label, count, w: pct(count / maxTag * 100), pressed: s.wtag === label ? 'true' : 'false', bg: s.wtag === label ? t.soft : 'transparent',
      go: () => this.setState({ wtag: s.wtag === label ? null : label }) }));
    const llBy = {}; WISSEN.filter(w => w.cat === 'Lessons Learned').forEach(w => { const o2 = llBy[w.origin] = llBy[w.origin] || { g: 0, v: 0 }; o2[w.kind === 'gut' ? 'g' : 'v']++; });
    const wProj = Object.entries(llBy).map(([name, c]) => ({ name, count: (c.g + c.v) + ' Einträge', gw: pct(c.g / (c.g + c.v) * 100), vw: pct(c.v / (c.g + c.v) * 100) }));
