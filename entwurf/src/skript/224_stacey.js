
    // Stacey
    const zoneOf = (x, y) => { const v = x + y; return v <= 2 ? 'Einfach' : (v <= 4 ? 'Kompliziert' : (v <= 6 ? 'Komplex' : 'Chaotisch')); };
    const ZC = { 'Einfach': '#DDF0DE', 'Kompliziert': '#DCEAF7', 'Komplex': '#FCEBCB', 'Chaotisch': '#F7D9DC' };
    const stacey = [], staceyW = [];
    for (let y = 4; y >= 0; y--) for (let x = 0; x <= 4; x++) {
      const z = zoneOf(x, y), selC = s.sx === x && s.sy === y;
      const corner = (x === 0 && y === 0) || (x === 4 && y === 4) || (x === 2 && y === 2) || (x === 3 && y === 0);
      staceyW.push({ x, y, zone: z, bg: ZC[z] });
      stacey.push({ mark: selC ? '●' : (corner ? z : ''), zone: z, bg: ZC[z], sel: selC, showZone: !selC && corner, ring: selC ? accent : 'transparent', aria: 'Anforderungen ' + (y + 1) + ' von 5 unklar, Lösung ' + (x + 1) + ' von 5 unsicher, ' + z, pick: () => this.setState({ sx: x, sy: y }) });
    }
    const staceyZone = zoneOf(s.sx, s.sy);
    let staceyRec = s.sy < 2 && s.sx < 2 ? 'Gantt (Wasserfall)' : (s.sy < 2 ? 'V-Modell' : (s.sx < 2 ? 'Inkrementell' : 'Scrum'));
    if (staceyZone === 'Chaotisch') staceyRec = 'Erst Klarheit schaffen (Prototyp), dann Scrum';
