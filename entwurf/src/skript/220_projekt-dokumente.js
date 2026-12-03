
    // Projekt: Dokumente
    const DST = { final: { label: '✓ Final', bg: GREEN, fg: '#FFFFFF', bd: GREEN }, pruefung: { label: 'In Prüfung', bg: accent, fg: '#FFFFFF', bd: accent }, entwurf: { label: 'Entwurf', bg: t.surface, fg: t.text, bd: t.strong } };
    const docs = (OVK !== 'sm42' ? PDOCS[OVK] : [
      ['PDF', '#A4262C', 'Lastenheft SM42', 'Lastenheft', 'Phase Konzept', 'v1.2', 'final', '18.09. · Du'],
      ['DOC', '#2B5797', 'Pflichtenheft SM42', 'Pflichtenheft', 'Phase Konzept', 'v0.9', 'pruefung', '05.11. · Du'],
      ['PDF', '#A4262C', 'Stromlaufplan =S1', 'Zeichnung (EPLAN)', 'Meilenstein Stromlaufplan', 'v3', 'entwurf', '11.11. · T. Brandt'],
      ['3D', '#33691E', 'Grundgestell.step', '3D-Modell', 'Mechanik 3D-Konstruktion', 'v5', 'final', '23.10. · L. Wagner'],
      ['PDF', '#A4262C', 'Angebot Servoantriebe', 'Angebot', 'Servoantriebe bestellen', 'v1', 'pruefung', '04.11. · Du'],
      ['XLS', '#107C10', 'FAT-Checkliste', 'Prüfprotokoll', 'Gate G3', 'v0.1', 'entwurf', '12.11. · Du']
    ]).map(([ext, typeBg, name, kind, link, ver, stt, when]) => ({ ext, typeBg, name, kind, link, ver, st: DST[stt], when }));
    const log = (OVK !== 'sm42' ? PLOG[OVK] : [['T. Brandt', 'heute 08:12', 'Stromlaufplan v3 hochgeladen, Schutztürkreis überarbeitet.'], ['S. Keller', 'gestern', 'Pneumatikplan zurück an Konstruktion, Ventilinsel falsch dimensioniert.'], ['Du', '10.11.', 'Gate G2 verschoben, Stromlaufplan noch nicht freigegeben.'], ['L. Wagner', '06.11.', 'Lessons Learned: Schutzzaun früher anfragen, Lieferzeit 5 Wochen.']])
      .map(([who, when, text]) => ({ who, when, text, ini: ini(who), color: AV[who] }));
