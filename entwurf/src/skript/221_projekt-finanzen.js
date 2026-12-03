
    // Projekt: Finanzen
    const FC = [t.strong, accent, '#8A3707', GREEN];
    const FB = OVK !== 'sm42' ? PFIN[OVK].B : [['Budget (Plan)', 480000], ['Ist', 212400], ['Obligo', 96000], ['Prognose', 455000]];
    const fMax = Math.max.apply(null, FB.map(b => b[1])), overF = FB[3][1] > FB[0][1];
    const B = FB.map((b, i) => [b[0], b[1], i === 3 && overF ? RED : FC[i]]);
    const budget = B.map(([label, v, color]) => ({ label, color, w: pct(v / fMax * 100), value: v.toLocaleString('de-DE') + ' €' }));
    const finSum = overF ? { label: '! Prognose ' + Math.round((FB[3][1] / FB[0][1] - 1) * 100) + ' % über Budget', bg: RED } : { label: '✓ Prognose im Budget', bg: GREEN };