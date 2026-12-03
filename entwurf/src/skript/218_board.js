
    // Board
    const projTasks = TASKS.filter(x => x.proj === 'SM42 Schraubstation');
    const board = ['Backlog', 'Fokus', 'Warten auf', 'Erledigt'].map(b => {
      const cards = projTasks.filter(x => this.bucketOf(x) === b).map(x => ({ title: x.title, ini: ini(x.owner), avColor: AV[x.owner] || accent, chip: this.chip(this.taskStatus(x), t, accent), dueLabel: this.dueLabel(x), open: () => this.openTask(x.id, 'aufgaben') }));
      return { name: b, color: BUCKET[b], count: cards.length, cards };
    });
