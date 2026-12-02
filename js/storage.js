window.CobaltStorage = (() => {
  const KEY = "cobalt_rebound_save_v1";

  const defaultState = () => ({
    highestUnlocked: 1,
    unlockAll: false,
    sfxEnabled: true,
    musicEnabled: true,
    phases: {} // { [phaseNum]: { cleared: bool, stars: 0-3, bestScore: num, bestPercent: num } }
  });

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return {
        ...defaultState(),
        ...parsed,
        phases: parsed.phases || {}
      };
    } catch {
      return defaultState();
    }
  }

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function recordPhaseClear(phaseNum, score, percent, stars) {
    const state = load();
    const prev = state.phases[phaseNum] || { cleared: false, stars: 0, bestScore: 0, bestPercent: 0 };
    state.phases[phaseNum] = {
      cleared: true,
      stars: Math.max(prev.stars, stars),
      bestScore: Math.max(prev.bestScore, score),
      bestPercent: Math.max(prev.bestPercent, Number(percent.toFixed(1)))
    };
    if (phaseNum >= state.highestUnlocked && phaseNum < 20) {
      state.highestUnlocked = phaseNum + 1;
    }
    save(state);
    return state;
  }

  function getTotals(state) {
    let cleared = 0;
    let stars = 0;
    let totalScore = 0;
    for (let i = 1; i <= 20; i++) {
      const p = state.phases[i];
      if (p) {
        if (p.cleared) cleared++;
        stars += p.stars || 0;
        totalScore += p.bestScore || 0;
      }
    }
    return { cleared, stars, totalScore };
  }

  function reset() {
    const fresh = defaultState();
    save(fresh);
    return fresh;
  }

  return { load, save, recordPhaseClear, getTotals, reset };
})();
