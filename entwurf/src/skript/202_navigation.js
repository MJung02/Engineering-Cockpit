
    // Navigation
    const keys = ['start', 'arbeit', 'projekte', 'teams', 'wissen', 'berichte', 'eingang'];
    const navScreen = s.screen === 'projekt' || s.screen === 'antrag' || s.screen === 'mobil' || s.screen === 'schicht' ? 'projekte' : s.screen;
    const nav = {};
    keys.forEach(k => {
      const on = navScreen === k;
      nav[k] = { bg: on ? t.soft : 'transparent', fw: on ? 700 : 500, ic: on ? accent : t.muted, go: () => this.setState({ screen: k, panel: null, navOpen: false }) };
    });
    const is = { ecadmin: s.screen === 'ecadmin', ecAdmSrc: 'admin.html?eingebettet=1&thema=' + ((typeof dark !== 'undefined' && dark) ? 'dunkel' : 'hell'), papierkorb: s.screen === 'papierkorb', start: s.screen === 'start', arbeit: s.screen === 'arbeit', projekte: s.screen === 'projekte', projekt: s.screen === 'projekt', teams: s.screen === 'teams' && !((typeof EC_REAL !== 'undefined' && EC_REAL) && !window.EC_FIRMA), eingang: s.screen === 'eingang', berichte: s.screen === 'berichte', wissen: s.screen === 'wissen', antrag: s.screen === 'antrag', admin: s.screen === 'admin', mobil: s.screen === 'mobil', schicht: s.screen === 'schicht', profil: s.screen === 'profil', pnew: s.screen === 'pnew', pn: s.screen === 'pn', kickoff: s.screen === 'kickoff', import: s.screen === 'import' };
    is.other = !Object.values(is).some(Boolean);
    if (s.erst && s.erst.stage === 'app') { Object.keys(is).forEach(k => { if (k !== 'pnew' && k !== 'pn') is[k] = false; }); }
    const OTHER = {
      wissen: ['Wissen', 'Technik-Gedächtnis, Lessons Learned und Stakeholder an einer Stelle. Folgt im nächsten Entwurf.'],
      berichte: ['Berichte', 'Portfolio, Dashboards und Statusberichte. Folgt im nächsten Entwurf.']
    };
    const o = OTHER[s.screen] || ['', ''];
    const langBtn = { de: { bg: s.lang === 'de' ? t.surface : 'transparent', fg: s.lang === 'de' ? t.text : t.muted }, en: { bg: s.lang === 'en' ? t.surface : 'transparent', fg: s.lang === 'en' ? t.text : t.muted } };
