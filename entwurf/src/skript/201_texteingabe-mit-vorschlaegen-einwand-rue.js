
    // Texteingabe mit Vorschlägen: Einwand, Rückfrage, Auflage, Kommentar, Warten auf
    const estOf0 = x => EST[x.id] || x.est || 1;
    const cmp = (key, o) => { const has = k2 => !!(this.state.txt && Object.prototype.hasOwnProperty.call(this.state.txt, k2)), cur0 = () => (has(key) ? this.state.txt[key] : (o.init || ''));
      const open = !!o.always || s.cmpOpen === key, val = (s.txt && Object.prototype.hasOwnProperty.call(s.txt, key)) ? s.txt[key] : (o.init || ''), err = s.cmpErr === key;
      return { open, title: o.title || '', ph: o.ph || 'Text eingeben', value: val, sendLabel: o.send || 'Senden', hasErr: err, err: o.err || 'Bitte kurz begründen, damit die andere Seite weiß, worum es geht.', bd: err ? RED : t.strong, canCancel: !o.always,
        hasChips: !!(o.chips && o.chips.length), chips: (o.chips || []).map(c => ({ label: c, go: () => { const cur = cur0(); this.setState({ txt: Object.assign({}, this.state.txt, { [key]: cur ? cur.replace(/[\s.]*$/, '. ') + c : c }), cmpErr: null }); } })),
        input: e => { const v = e && e.target ? e.target.value : ''; this.setState({ txt: Object.assign({}, this.state.txt, { [key]: v }), cmpErr: null }); },
        send: () => { const v = (cur0() || '').trim(); if (!v && !o.optional) return this.setState({ cmpErr: key }); const tx = Object.assign({}, this.state.txt); delete tx[key]; this.setState({ cmpOpen: null, cmpErr: null, txt: tx }); if (o.onSend) o.onSend(v); },
        cancel: () => this.setState({ cmpOpen: null, cmpErr: null }),
        hasKi: !!o.ki, kiNote: (s.kiNoteBy || {})[key] || '', hasKiNote: !!((s.kiNoteBy || {})[key]),
        kiTones: [['freundlich', '✨ Freundlicher'], ['formell', 'Formeller'], ['knapp', 'Kürzer'], ['frist', 'Mit Frist']].map(([k, l]) => ({ label: l, pressed: ((s.kiToneBy || {})[key] || '') === k ? 'true' : 'false', ring: ((s.kiToneBy || {})[key] || '') === k ? '#5B2D90' : t.border, bg: ((s.kiToneBy || {})[key] || '') === k ? t.soft : t.surface,
          go: () => { const cur = cur0(), r = this.polishMail(cur, k, Object.assign({ reply: true }, o.ki || {})); this.setState({ txt: Object.assign({}, this.state.txt, { [key]: r.text }), cmpErr: null, kiToneBy: Object.assign({}, this.state.kiToneBy, { [key]: k }), kiNoteBy: Object.assign({}, this.state.kiNoteBy, { [key]: '✨ Überarbeitet: ' + l.replace('✨ ', '') + '. Abkürzungen ausgeschrieben, Anrede und Gruß ergänzt, Fragen als Liste. Du kannst weiter ändern und erneut überarbeiten lassen.' }) }); } })) }; };
    const openCmp = key => () => this.setState({ cmpOpen: key, cmpErr: null });
    const noCmp = cmp('__none', { title: '' });
    const dens = s.densOv || (this.props.density ?? 'normal');
    const rowH = dens === 'kompakt' ? '40px' : (dens === 'luftig' ? '60px' : '50px');
    const primaryBtn = { bg: accent, fg: '#FFFFFF', bd: accent };
    const secondaryBtn = { bg: t.surface, fg: t.text, bd: t.strong };
