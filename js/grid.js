window.CobaltGrid = (() => {
  const COLS = 40;
  const ROWS = 26;
  const CELL = 20;

  const EMPTY = 0;
  const CAPTURED = 1;
  const OBSTACLE = 2;
  const TRAIL = 3;

  function create(walls = []) {
    const cells = new Uint8Array(COLS * ROWS);
    for (const w of walls) {
      for (let r = w.row; r < w.row + w.h; r++) {
        for (let c = w.col; c < w.col + w.w; c++) {
          if (c >= 0 && c < COLS && r >= 0 && r < ROWS) {
            cells[r * COLS + c] = OBSTACLE;
          }
        }
      }
    }

    let totalCapturable = 0;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== OBSTACLE) totalCapturable++;
    }

    return {
      cells,
      trailCells: [],
      trailSet: new Set(),
      capturedFlash: [], // { col, row, age }
      totalCapturable,
      capturedCount: 0
    };
  }

  function idx(col, row) {
    return row * COLS + col;
  }

  function inBounds(col, row) {
    return col >= 0 && col < COLS && row >= 0 && row < ROWS;
  }

  function worldToCell(x, y) {
    const col = Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
    const row = Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL)));
    return { col, row };
  }

  function cellCenter(col, row) {
    return { x: col * CELL + CELL * 0.5, y: row * CELL + CELL * 0.5 };
  }

  function getPercent(grid) {
    if (grid.totalCapturable === 0) return 0;
    return (grid.capturedCount / grid.totalCapturable) * 100;
  }

  function clearTrail(grid) {
    for (const t of grid.trailCells) {
      const i = idx(t.col, t.row);
      if (grid.cells[i] === TRAIL) {
        grid.cells[i] = EMPTY;
      }
    }
    grid.trailCells = [];
    grid.trailSet.clear();
  }

  function markStartCell(grid, col, row) {
    if (!inBounds(col, row)) return;
    const cellIdx = idx(col, row);
    if (grid.cells[cellIdx] === EMPTY) {
      grid.cells[cellIdx] = TRAIL;
      grid.trailCells.push({ col, row });
      grid.trailSet.add(cellIdx);
    }
  }

  // Watertight 4-connected traversal from (c0, r0) to (c1, r1)
  function stepTrail(grid, c0, r0, c1, r1) {
    let c = c0;
    let r = r0;
    const steps = [];

    // Orthogonal Manhattan walk so diagonal crossings never skip a cell
    while (c !== c1 || r !== r1) {
      const dc = c1 - c;
      const dr = r1 - r;
      if (Math.abs(dc) >= Math.abs(dr) && dc !== 0) {
        c += Math.sign(dc);
      } else if (dr !== 0) {
        r += Math.sign(dr);
      }
      steps.push({ col: c, row: r });
    }

    for (const s of steps) {
      if (!inBounds(s.col, s.row)) continue;
      const cellIdx = idx(s.col, s.row);
      const val = grid.cells[cellIdx];

      if (val === CAPTURED) {
        if (grid.trailCells.length >= 2) {
          return { event: "SAFE_RETURN" };
        }
        continue;
      }

      if (val === OBSTACLE) {
        continue;
      }

      const key = cellIdx;
      if (val === TRAIL) {
        // Check if this is an older part of our own trail (closed self-loop)
        const existingIndex = grid.trailCells.findIndex(t => idx(t.col, t.row) === key);
        if (existingIndex !== -1 && grid.trailCells.length - existingIndex >= 7) {
          return { event: "SELF_LOOP", loopStartIdx: existingIndex };
        }
        continue;
      }

      // val === EMPTY
      grid.cells[cellIdx] = TRAIL;
      grid.trailCells.push({ col: s.col, row: s.row });
      grid.trailSet.add(key);
    }

    return { event: "NONE" };
  }

  function tryCommitLoop(grid, phase, loopRebounds, movingOres, staticOres, bossCore) {
    if (grid.trailCells.length < 2) {
      clearTrail(grid);
      return { ok: false, reason: "TOO_SHORT" };
    }

    // Enforce minimum rebound requirement for phases that require angled rebound chains
    if (loopRebounds < phase.minRebounds) {
      clearTrail(grid);
      return {
        ok: false,
        reason: "MIN_REBOUNDS",
        required: phase.minRebounds,
        actual: loopRebounds
      };
    }

    // Find all 4-connected EMPTY components (TRAIL acts as barrier)
    const visited = new Uint8Array(COLS * ROWS);
    const components = [];
    const queue = new Int32Array(COLS * ROWS);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const startIdx = idx(c, r);
        if (grid.cells[startIdx] !== EMPTY || visited[startIdx]) continue;

        let head = 0;
        let tail = 0;
        queue[tail++] = startIdx;
        visited[startIdx] = 1;
        const comp = [];

        while (head < tail) {
          const cur = queue[head++];
          comp.push(cur);
          const cc = cur % COLS;
          const cr = (cur / COLS) | 0;

          if (cc > 0) {
            const n = cur - 1;
            if (!visited[n] && grid.cells[n] === EMPTY) { visited[n] = 1; queue[tail++] = n; }
          }
          if (cc < COLS - 1) {
            const n = cur + 1;
            if (!visited[n] && grid.cells[n] === EMPTY) { visited[n] = 1; queue[tail++] = n; }
          }
          if (cr > 0) {
            const n = cur - COLS;
            if (!visited[n] && grid.cells[n] === EMPTY) { visited[n] = 1; queue[tail++] = n; }
          }
          if (cr < ROWS - 1) {
            const n = cur + COLS;
            if (!visited[n] && grid.cells[n] === EMPTY) { visited[n] = 1; queue[tail++] = n; }
          }
        }
        components.push(comp);
      }
    }

    // If only 1 EMPTY component remains, check whether trail enclosed zero interior
    // (Wait: if the entire remaining board was cut except the trail itself, components.length === 1 only if no split occurred)
    let toCapture = [];

    if (components.length >= 2) {
      // Determine which single component stays EMPTY
      let keepIdx = 0;
      let bestScore = -1;

      const compLookup = new Int16Array(COLS * ROWS).fill(-1);
      components.forEach((comp, ci) => {
        for (let i = 0; i < comp.length; i++) compLookup[comp[i]] = ci;
      });

      const oreCounts = new Array(components.length).fill(0);
      for (const mo of movingOres) {
        if (mo.neutralized) continue;
        const mc = worldToCell(mo.x, mo.y);
        const ci = compLookup[idx(mc.col, mc.row)];
        if (ci >= 0) oreCounts[ci]++;
      }

      let bossComp = -1;
      if (bossCore) {
        const bc = worldToCell(bossCore.x, bossCore.y);
        bossComp = compLookup[idx(bc.col, bc.row)];
      }

      for (let ci = 0; ci < components.length; ci++) {
        let score = components[ci].length;
        if (ci === bossComp) score += 1_000_000;
        score += oreCounts[ci] * 10_000;
        if (score > bestScore) {
          bestScore = score;
          keepIdx = ci;
        }
      }

      for (let ci = 0; ci < components.length; ci++) {
        if (ci === keepIdx) continue;
        for (let i = 0; i < components[ci].length; i++) {
          toCapture.push(components[ci][i]);
        }
      }
    }

    // If no empty cells were enclosed (e.g. straight out-and-back line), do not capture
    if (toCapture.length === 0) {
      clearTrail(grid);
      return { ok: false, reason: "NO_AREA" };
    }

    const totalNewCells = toCapture.length + grid.trailCells.length;
    const projectedPercent = ((grid.capturedCount + totalNewCells) / grid.totalCapturable) * 100;

    // Precision phase upper-bound guard
    if (phase.targetMax !== null && projectedPercent > phase.targetMax) {
      clearTrail(grid);
      return {
        ok: false,
        reason: "OVERSHOOT",
        projectedPercent,
        maxAllowed: phase.targetMax
      };
    }

    // Commit captured cells
    const newlyCapturedSet = new Set();
    for (const cellIdx of toCapture) {
      grid.cells[cellIdx] = CAPTURED;
      newlyCapturedSet.add(cellIdx);
      const c = cellIdx % COLS;
      const r = (cellIdx / COLS) | 0;
      grid.capturedFlash.push({ col: c, row: r, age: 0 });
    }
    for (const t of grid.trailCells) {
      const cellIdx = idx(t.col, t.row);
      if (grid.cells[cellIdx] !== CAPTURED) {
        grid.cells[cellIdx] = CAPTURED;
        newlyCapturedSet.add(cellIdx);
        grid.capturedFlash.push({ col: t.col, row: t.row, age: 0 });
      }
    }

    grid.capturedCount += totalNewCells;
    grid.trailCells = [];
    grid.trailSet.clear();

    // Check if any static ores or moving ores were enclosed inside newly captured territory
    let harvestedStatic = 0;
    const harvestedPositions = [];
    for (const so of staticOres) {
      if (!so.harvested && grid.cells[idx(so.col, so.row)] === CAPTURED) {
        so.harvested = true;
        so.harvestAnim = 1.0;
        harvestedStatic++;
        harvestedPositions.push(cellCenter(so.col, so.row));
      }
    }
    let neutralizedMoving = 0;
    const neutralizedPositions = [];
    for (const mo of movingOres) {
      if (!mo.neutralized) {
        const mc = worldToCell(mo.x, mo.y);
        if (grid.cells[idx(mc.col, mc.row)] === CAPTURED) {
          mo.neutralized = true;
          neutralizedMoving++;
          neutralizedPositions.push({ x: mo.x, y: mo.y });
        }
      }
    }

    return {
      ok: true,
      cellsCaptured: totalNewCells,
      newPercent: getPercent(grid),
      harvestedStatic,
      neutralizedMoving,
      harvestedPositions,
      neutralizedPositions
    };
  }

  return {
    COLS,
    ROWS,
    CELL,
    EMPTY,
    CAPTURED,
    OBSTACLE,
    TRAIL,
    create,
    idx,
    inBounds,
    worldToCell,
    cellCenter,
    getPercent,
    clearTrail,
    markStartCell,
    stepTrail,
    tryCommitLoop
  };
})();
