
    // Filter nach Status (Standard: nur laufende); Auswahl je Person gespeichert
    const PF_DEF = [['laufend', 'Laufend'], ['pausiert', '⏸ Pausiert'], ['abgebrochen', '✕ Abgebrochen'], ['abgeschlossen', '✓ Abgeschlossen']];
    const projF = Object.assign({ laufend: true }, s.showArch ? { abgeschlossen: true } : {}, s.projF || {}), pfCount = k => projectsAll0.filter(p => (p.pst || 'laufend') === k).length;
    const projectsAll = projectsAll0.filter(p => projF[p.pst || 'laufend']);
    const projArch = { has: projectsAll0.length > 0, chips: PF_DEF.map(([k, l]) => { const on = !!projF[k], n = pfCount(k); return { label: l + ' (' + n + ')', pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, fw: on ? '700' : '500', op: n || on ? '1' : '0.55',
        go: () => { const nf = Object.assign({}, projF, { [k]: !on }); if (!Object.keys(nf).some(x => nf[x])) nf.laufend = true; this.setState({ projF: nf, showArch: false }); } }; }),
      empty: !projectsAll.length && projectsAll0.length > 0, emptyText: 'Keine Projekte mit diesem Filter. Oben einen Status zuschalten.' };

    const uniqA = arr => arr.filter((v, i) => arr.indexOf(v) === i);