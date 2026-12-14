
    // Fokus
    const mineOpen = TASKS.filter(x => x.mine && !x.zs);
    const inF = mineOpen.filter(x => this.bucketOf(x) === 'Fokus').sort((a, b) => D(a.due) - D(b.due)).map(x => x.id);
    const fList = (s.fSort || []).filter(id => inF.includes(id)).concat(inF.filter(id => !(s.fSort || []).includes(id)));
    const fH = fList.reduce((a, id) => a + estOf(TASK[id]), 0);
    const sugF = mineOpen.filter(x => this.taskStatus(x) === 'ueberfaellig' && this.bucketOf(x) !== 'Fokus');
    const fo = {
      count: fList.length, load: fH.toLocaleString('de-DE') + ' h von ' + PLAN_DAY.toLocaleString('de-DE') + ' h heute planbar', loadColor: fH > PLAN_DAY ? RED : GREEN,
      text: fH > PLAN_DAY ? 'Mehr im Fokus, als heute in deine planbare Zeit passt. Nimm etwas heraus oder plane es für morgen.' : 'Das nimmst du dir heute vor. Die Reihenfolge bestimmst du; im Board ist es die Spalte „Fokus“.',
      empty: fList.length === 0,
      rows: fList.map((id, i) => { const x = TASK[id], mv2 = d => () => { const o = fList.slice(), j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; this.setState({ fSort: o }); };
        return { rank: i + 1, title: x.title, proj: x.proj, est: estOf(x).toLocaleString('de-DE') + ' h', chip: this.chip(this.taskStatus(x), t, accent), dueLabel: this.dueLabel(x), open: () => this.openTask(id, 'arbeit'),
          up: mv2(-1), down: mv2(1), upOp: i === 0 ? '0.35' : '1', downOp: i === fList.length - 1 ? '0.35' : '1', upLabel: x.title + ' nach oben', downLabel: x.title + ' nach unten',
          done: () => this.toggleDone(id), out: () => this.toggleFocus(id), outLabel: 'Aus dem Fokus nehmen: ' + x.title }; }),
      hasSug: sugF.length > 0, sugText: sugF.length + (sugF.length === 1 ? ' überfällige Aufgabe ist' : ' überfällige Aufgaben sind') + ' nicht im Fokus: ' + sugF.map(x => x.title).join(', '),
      addSug: () => { const bk = Object.assign({}, s.bk); sugF.forEach(x => { bk[x.id] = 'Fokus'; }); this.setState({ bk }); }
    };

