
    // Releases und Versionen (S4, REQ-AUFG-028): je Projekt; Vorgänge über x.rel zugeordnet; Release-Notes aus den erledigten Vorgängen
    const relV = (() => {
      const R = s.rel || {}, all = Object.values(R).filter(r => r && r.id && r.pk === mvPk);
      const pTasks = TASKS.filter(x => x.proj === PNAME && TASK[x.id]);
      const tasksOf = r => pTasks.filter(x => x.rel === r.id);
      const geplant = all.filter(r => r.status !== 'frei').sort((a, b) => String(a.datum || '9999').localeCompare(String(b.datum || '9999')) || String(a.name).localeCompare(String(b.name)));
      const frei = all.filter(r => r.status === 'frei').sort((a, b) => String(b.frei || '').localeCompare(String(a.frei || '')));
      const setR = (patch, msg) => { const o = Object.assign({}, this.state.rel || {}); Object.keys(patch).forEach(k => { if (patch[k]) o[k] = patch[k]; else delete o[k]; }); this.setState({ rel: o, relMsg: msg || '', rev: (this.state.rev || 0) + 1 }); };
      const kenn = x => this.kenn(x);
      const notesOf = r => (r.status === 'frei' && r.notes ? r.notes : ecReleaseNotes(r, tasksOf(r).filter(x => this.isDone(x)), kenn));
      const copy = txt => { let ok = false; try { navigator.clipboard.writeText(txt); ok = true; } catch (e) { ok = false; } if (typeof window !== 'undefined') window.__ecLastCopy = txt; return ok; };
      const nf = s.relNeu || {}, last = (frei[0] || geplant[geplant.length - 1] || null), vorschlag = last ? ecNaechsteVersion(last.name) : 'v1.0';
      const neuName = nf.name !== undefined ? nf.name : '';
      const anlegen = () => {
        const name = String(neuName || vorschlag || '').trim();
        if (!name) return this.setState({ relMsg: 'Bitte einen Namen eingeben, z. B. v1.0.' });
        if (all.some(r => String(r.name).toLowerCase() === name.toLowerCase())) return this.setState({ relMsg: '„' + name + '“ gibt es in diesem Projekt schon.' });
        const id = 'rel' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        this.setState({ relNeu: {}, relOpen: id });
        setR({ [id]: { id, pk: mvPk, name, datum: nf.datum || '', status: 'geplant', notiz: '' } }, 'Release „' + name + '“ angelegt. Vorgänge ordnest du in den Details unter „Version“ oder hier unten zu.');
      };
      const rows = geplant.concat(frei).map(r => {
        const tk = tasksOf(r), dn = tk.filter(x => this.isDone(x)), offen = tk.filter(x => !this.isDone(x)), isFrei = r.status === 'frei';
        const ueber = !isFrei && r.datum && r.datum < TODAY_ISO;
        const st = isFrei ? ['Freigegeben ' + ecDatDE(r.frei), GREEN, '#FFFFFF'] : (ueber ? ['Überfällig', RED, '#FFFFFF'] : ['Geplant', t.surface2, t.text]);
        const pr = tk.length ? Math.round(dn.length / tk.length * 100) : 0, open = s.relOpen === r.id;
        const naechste = geplant.find(z => z.id !== r.id);
        const typen = REL_GRP.map(([k]) => [k, tk.filter(x => ecArtRel(x) === k).length]).filter(z => z[1]).map(([k, n]) => n + ' ' + VTYP[k][1]).join(' · ');
        const ohne = !isFrei && open ? pTasks.filter(x => !x.rel && !this.isDone(x)).slice(0, 8) : [];
        const zu = (x, rid) => { if (rid) x.rel = rid; else delete x.rel; this.logH('t:' + x.id, 'Version', '', rid ? R[rid].name : ''); };
        return { id: r.id, name: r.name, datum: r.datum || '', datumTxt: r.datum ? 'Ziel ' + ecDatDE(r.datum) : 'ohne Zieldatum', isFrei, notFrei: !isFrei,
          stLabel: st[0], stBg: st[1], stFg: st[2], prog: pr + '%', progColor: isFrei || pr === 100 ? GREEN : (ueber ? RED : accent),
          zahl: tk.length ? dn.length + ' von ' + tk.length + ' erledigt' : 'noch keine Vorgänge', typen, hasTypen: !!typen,
          open, openA: open ? 'true' : 'false', caret: open ? '▴' : '▾', toggle: () => this.setState({ relOpen: open ? null : r.id, relMsg: '' }),
          notes: notesOf(r), notiz: r.notiz || '',
          setNotiz: e => { const v = e && e.target ? e.target.value : ''; const o = Object.assign({}, this.state.rel || {}); o[r.id] = Object.assign({}, o[r.id], { notiz: v }); this.setState({ rel: o }); },
          setDatum: e => { const v = e && e.target ? e.target.value : ''; setR({ [r.id]: Object.assign({}, r, { datum: v }) }, v ? 'Zieldatum für „' + r.name + '“: ' + ecDatDE(v) + '.' : ''); },
          offen: offen.map(x => ({ label: ecArtTitel(x), kid: kenn(x), go: () => this.openTask(x.id, mvFrom), raus: () => { zu(x, null); setR({}, '„' + x.title + '“ aus „' + r.name + '“ genommen.'); } })), hasOffen: offen.length > 0,
          offenTxt: offen.length + (offen.length === 1 ? ' Vorgang ist' : ' Vorgänge sind') + ' noch offen',
          ohne: ohne.map(x => ({ label: ecArtTitel(x), kid: kenn(x), go: () => { zu(x, r.id); setR({}, '„' + x.title + '“ gehört jetzt zu „' + r.name + '“.'); } })), hasOhne: ohne.length > 0,
          freiConfirm: offen.length ? (offen.length + (offen.length === 1 ? ' offener Vorgang wandert' : ' offene Vorgänge wandern') + (naechste ? ' nach „' + naechste.name + '“' : ' zurück in „ohne Version“') + '. „' + r.name + '“ jetzt freigeben?') : '„' + r.name + '“ freigeben? Die Release-Notes werden dabei eingefroren.',
          freigeben: () => {
            offen.forEach(x => zu(x, naechste ? naechste.id : null));
            const r2 = Object.assign({}, r, { status: 'frei', frei: TODAY_ISO });
            r2.notes = ecReleaseNotes(r2, dn, kenn);
            setR({ [r.id]: r2 }, '🚀 „' + r.name + '“ freigegeben mit ' + dn.length + (dn.length === 1 ? ' Vorgang' : ' Vorgängen') + '.' + (offen.length ? ' ' + offen.length + ' offen ' + (naechste ? '→ „' + naechste.name + '“.' : '→ ohne Version.') : '') + ' Die Release-Notes sind jetzt eingefroren.');
          },
          wieder: () => { const r2 = Object.assign({}, r, { status: 'geplant' }); delete r2.frei; delete r2.notes; setR({ [r.id]: r2 }, '„' + r.name + '“ ist wieder geplant; die Release-Notes werden neu erzeugt.'); },
          kopieren: () => this.setState({ relMsg: copy(notesOf(r)) ? '📋 Release-Notes von „' + r.name + '“ kopiert (Markdown).' : 'Kopieren nicht erlaubt.' }),
          loeschen: () => { tk.forEach(x => zu(x, null)); setR({ [r.id]: null }, 'Release „' + r.name + '“ gelöscht; ' + tk.length + ' Vorgänge sind wieder ohne Version.'); },
          delConfirm: 'Release „' + r.name + '“ löschen? Die Vorgänge bleiben, verlieren nur die Version.' };
      });
      const ohneN = pTasks.filter(x => !x.rel && !this.isDone(x)).length;
      return { rows, empty: !rows.length, neuName, vorschlag: 'z. B. ' + (vorschlag || 'v1.0'), neuDatum: nf.datum || '',
        setName: e => this.setState({ relNeu: Object.assign({}, this.state.relNeu, { name: e && e.target ? e.target.value : '' }) }),
        setDatum: e => this.setState({ relNeu: Object.assign({}, this.state.relNeu, { datum: e && e.target ? e.target.value : '' }) }),
        key: e => { if (e && e.key === 'Enter') anlegen(); }, anlegen, msg: s.relMsg || '', hasMsg: !!s.relMsg,
        sub: geplant.length + ' geplant · ' + frei.length + ' freigegeben · ' + ohneN + ' offene Vorgänge ohne Version' };
    })();
