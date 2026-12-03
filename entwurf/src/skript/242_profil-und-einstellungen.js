
    // Profil und Einstellungen
    const PF = s.prof, setPf = patch => this.setState({ prof: Object.assign({}, this.state.prof, patch) });
    const pk4 = (on, label, go) => ({ label, pressed: on ? 'true' : 'false', ring: on ? accent : t.border, bg: on ? t.soft : t.surface, go });
    const tg = (on, label, go) => ({ label, checked: on ? 'true' : 'false', track: on ? GREEN : t.strong, justify: on ? 'flex-end' : 'flex-start', go });
    const SKILL_SUG = ['EPLAN', 'Python', 'Hydraulik', 'Siemens S7-1500', 'Risikobeurteilung (CE)', 'Englisch verhandlungssicher'].filter(k => !(k in PF.levels));