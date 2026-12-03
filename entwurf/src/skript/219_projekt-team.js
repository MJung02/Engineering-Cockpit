
    // Projekt: Team
    const ROLE_BG = { Owner: '#5B2D90', Bearbeiter: '#0F6CBD', Mitwirkender: '#0E6E7A', Leser: '#5C5C5C', Gast: '#8A3707' };
    const members = PMEMBERS[OVK]
      .map(([name, role, tm2, p]) => ({ name, role, team: tm2, pct: p, ini: name === 'Kunde' ? 'KD' : ini(name), color: AV[name], roleBg: ROLE_BG[role] }));
    const RQ = PRACI[OVK], raciM0 = OVK === 'sm42' ? s.raci : ((s.raciBy || {})[OVK] || RQ.init), raciM = RQ.rows.map((nm0, r) => RQ.cols.map((c0, ci) => { const m0 = Array.isArray(raciM0) ? raciM0[r] : null; return (Array.isArray(m0) ? m0[ci] : '') || ''; }));
    const raciRows = RQ.rows.map((name, r) => {
      const row = raciM[r];
      const a = row.filter(v => v === 'A').length, rr = row.filter(v => v === 'R').length;
      const ok = a === 1 && rr >= 1;
      const check = ok ? '✓ in Ordnung' : (a === 0 ? '! kein A' : (a > 1 ? '! mehrere A' : '! kein R'));
      return { name, check, checkColor: ok ? GREEN : RED, rowBg: ok ? 'transparent' : (this.props.dark ? '#3A1F22' : '#FDF3F4'),
        cells: row.map((v, c) => ({ v, bg: v ? RACI_COL[v] : t.surface, fg: '#FFFFFF', bd: v ? RACI_COL[v] : t.border, aria: name + ', ' + RQ.cols[c] + ': ' + (v || 'leer'),
          pick: () => { const m = raciM.map(x => x.slice()); m[r][c] = CYCLE[(CYCLE.indexOf(v) + 1) % CYCLE.length]; if (OVK === 'sm42') this.setState({ raci: m }); else this.setState({ raciBy: Object.assign({}, s.raciBy, { [OVK]: m }) }); } })) };
    });
    const akv = (OVK !== 'sm42' ? PAKV[OVK] : [
      ['Du', 'Projekt planen und steuern, Kundenkontakt', 'Budget bis 50.000 €, Gate-Antrag', 'Termin, Kosten, Ergebnis', false],
      ['T. Brandt', 'Stromlaufplan, Klemmenplan, Schaltschrankbau begleiten', 'EPLAN, Elektrofachkraft', 'Normgerechte Elektrokonstruktion', false],
      ['S. Keller', 'SPS-Programmierung, Inbetriebnahme', 'TIA Portal, Safety, Freigabe IBN', 'Funktion und Sicherheit der Steuerung', false],
      ['L. Wagner', 'Mechanik-Konstruktion, Montage, Schutzzaun', 'SolidWorks, Bestellungen bis 10.000 €', 'Mechanik und Abnahme Schutzzaun (Sicherheitsbewertung fehlt)', true]
    ]).map(([name, a, k, v, warn]) => ({ name, a, k, v, warn, ini: ini(name), color: AV[name], vColor: warn ? RED : t.text, vBg: warn ? '#FDE7E9' : '#DFF6DD', vFg: warn ? '#A4262C' : '#0E4F0E', cardBd: warn ? RED : t.border }));
    const akvBtn = { table: { bg: s.akv === 'tabelle' ? t.surface : 'transparent', fg: s.akv === 'tabelle' ? t.text : t.muted }, diagram: { bg: s.akv === 'diagramm' ? t.surface : 'transparent', fg: s.akv === 'diagramm' ? t.text : t.muted } };
