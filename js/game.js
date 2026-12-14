(() => {
  const { WIDTH, HEIGHT, BUMPER_HALF_THICK } = window.CobaltPhysics;
  const { COLS, ROWS, CELL, EMPTY, CAPTURED, OBSTACLE } = window.CobaltGrid;

  const $ = id => document.getElementById(id);

  const screens = {
    menu: $("screen-menu"),
    levels: $("screen-levels"),
    guide: $("screen-guide"),
    pause: $("screen-pause"),
    victory: $("screen-victory"),
    grandVictory: $("screen-grand-victory"),
    gameover: $("screen-gameover")
  };

  const hudEl = $("hud");
  const stageEl = $("stage");
  const canvas = $("game-canvas");
  const ctx = canvas.getContext("2d");
  const bgCanvas = $("bg-canvas");
  const bgCtx = bgCanvas.getContext("2d");

  const toastEl = $("toast-banner");
  let toastTimer = 0;

  let saveData = window.CobaltStorage.load();
  window.CobaltAudio.setSettings(saveData.sfxEnabled, saveData.musicEnabled);

  // Mode: "MENU" | "LEVELS" | "GUIDE" | "PLAYING" | "PAUSED" | "VICTORY" | "GRAND_VICTORY" | "GAMEOVER"
  let mode = "MENU";
  let currentPhaseNum = 1;
  let state = null;

  // Input tracking
  const keys = new Set();
  const mouse = { x: WIDTH * 0.5, y: HEIGHT * 0.5, inside: false, activeAim: false };
  let placeBumperMode = false;
  let placementAngle = 45;
  let mobileAimDelta = 0;
  let mobileMoveDir = null;

  // Background ambient particles for menus
  const bgMotes = Array.from({ length: 55 }, () => ({
    x: Math.random(),
    y: Math.random(),
    vy: -0.015 - Math.random() * 0.03,
    vx: (Math.random() - 0.5) * 0.015,
    r: 1.2 + Math.random() * 2.2,
    phase: Math.random() * Math.PI * 2
  }));

  function resizeBg() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeBg);
  resizeBg();

  function showToast(msg, kind = "info", duration = 2.0) {
    toastEl.textContent = msg;
    toastEl.className = "toast-banner";
    if (kind === "warn") toastEl.classList.add("warn");
    if (kind === "danger") toastEl.classList.add("danger");
    toastTimer = duration;
  }

  function hideAllOverlays() {
    Object.values(screens).forEach(el => el.classList.add("hidden"));
  }

  function setMode(nextMode) {
    mode = nextMode;
    hideAllOverlays();

    const inGame = ["PLAYING", "PAUSED", "VICTORY", "GRAND_VICTORY", "GAMEOVER"].includes(mode);
    hudEl.classList.toggle("hidden", !inGame);
    stageEl.classList.toggle("hidden", !inGame);

    if (mode === "MENU") screens.menu.classList.remove("hidden");
    else if (mode === "LEVELS") screens.levels.classList.remove("hidden");
    else if (mode === "GUIDE") screens.guide.classList.remove("hidden");
    else if (mode === "PAUSED") screens.pause.classList.remove("hidden");
    else if (mode === "VICTORY") screens.victory.classList.remove("hidden");
    else if (mode === "GRAND_VICTORY") screens.grandVictory.classList.remove("hidden");
    else if (mode === "GAMEOVER") screens.gameover.classList.remove("hidden");
  }

  function refreshAudioUI() {
    const sfxText = saveData.sfxEnabled ? "SFX: ON" : "SFX: OFF";
    const bgmText = saveData.musicEnabled ? "MUSIC: ON" : "MUSIC: OFF";
    $("menu-btn-sfx").textContent = sfxText;
    $("menu-btn-music").textContent = bgmText;
    $("btn-sfx").classList.toggle("muted", !saveData.sfxEnabled);
    $("btn-music").classList.toggle("muted", !saveData.musicEnabled);
    $("menu-btn-sfx").classList.toggle("active", saveData.sfxEnabled);
    $("menu-btn-music").classList.toggle("active", saveData.musicEnabled);
  }

  function refreshMenuStats() {
    saveData = window.CobaltStorage.load();
    const totals = window.CobaltStorage.getTotals(saveData);
    $("menu-cleared").textContent = `${totals.cleared} / 20`;
    $("menu-stars").textContent = `${totals.stars} / 60`;
    $("menu-total-score").textContent = totals.totalScore.toLocaleString();

    const nextPhase = Math.min(20, saveData.highestUnlocked || 1);
    $("btn-play-continue").textContent =
      totals.cleared > 0 ? `CONTINUE (PHASE ${String(nextPhase).padStart(2, "0")})` : "LAUNCH MISSION";
    refreshAudioUI();
  }

  function renderLevelsGrid() {
    saveData = window.CobaltStorage.load();
    const container = $("levels-grid");
    container.innerHTML = "";

    const unlockBtn = $("btn-unlock-all");
    unlockBtn.textContent = `Unlock All Phases: ${saveData.unlockAll ? "ON" : "OFF"}`;
    unlockBtn.classList.toggle("active", !!saveData.unlockAll);

    for (const p of window.CobaltPhases.PHASES) {
      const pData = saveData.phases[p.id];
      const unlocked = saveData.unlockAll || p.id <= (saveData.highestUnlocked || 1);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card";
      if (!unlocked) card.classList.add("locked");
      if (p.id === 20) card.classList.add("boss");

      const starsCount = pData ? pData.stars : 0;
      const starsStr = "★".repeat(starsCount) + "☆".repeat(3 - starsCount);
      const bestText = pData && pData.cleared ? `${pData.bestPercent}%` : `Goal ${p.targetMin}%`;
      const scoreText = pData && pData.bestScore ? `${pData.bestScore.toLocaleString()} pts` : (unlocked ? "Ready" : "Locked");

      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-num">PHASE ${String(p.id).padStart(2, "0")}</span>
          <span class="level-stars">${unlocked ? starsStr : "🔒"}</span>
        </div>
        <div class="level-title">${p.name}</div>
        <div class="level-desc">${p.desc}</div>
        <div class="level-meta">
          <span>${bestText}</span>
          <span>${scoreText}</span>
        </div>
      `;

      if (unlocked) {
        card.addEventListener("click", () => {
          window.CobaltAudio.sfxClick();
          transitionToPhase(p.id);
        });
      }
      container.appendChild(card);
    }
  }

  let isTransitioning = false;

  function transitionToPhase(phaseNum) {
    if (isTransitioning) return;
    const fadeEl = $("level-fade");
    if (!fadeEl) {
      startPhase(phaseNum);
      return;
    }
    isTransitioning = true;
    fadeEl.classList.add("active");
    setTimeout(() => {
      startPhase(phaseNum);
      requestAnimationFrame(() => {
        fadeEl.classList.remove("active");
        setTimeout(() => {
          isTransitioning = false;
        }, 250);
      });
    }, 240);
  }

  function startPhase(phaseNum) {
    currentPhaseNum = phaseNum;
    const phase = window.CobaltPhases.get(phaseNum);
    const grid = window.CobaltGrid.create(phase.walls);

    const wallRects = phase.walls.map(w => ({
      x: w.col * CELL,
      y: w.row * CELL,
      w: w.w * CELL,
      h: w.h * CELL
    }));

    const bumpers = phase.bumpers.map(b => ({
      x: b.x,
      y: b.y,
      len: b.len,
      angle: b.angle,
      rotatable: !!b.rotatable,
      portable: false,
      flash: 0,
      hitCooldown: 0
    }));

    const staticOres = phase.staticOres.map(o => ({
      col: o.col,
      row: o.row,
      harvested: false
    }));

    const movingOres = phase.movingOres.map(o => ({
      x: o.x,
      y: o.y,
      vx: o.vx,
      vy: o.vy,
      r: o.r,
      neutralized: false
    }));

    const bossCore = phase.bossCore
      ? { ...phase.bossCore, pulseTimer: phase.bossCore.pulseInterval * 0.7 }
      : null;

    placeBumperMode = false;
    placementAngle = 45;

    state = {
      phase,
      grid,
      wallRects,
      bumpers,
      portableLeft: phase.portableBumpers,
      hoveredBumper: null,
      bumperPreview: { visible: false, x: 0, y: 0, len: 90, angle: placementAngle, valid: false },
      staticOres,
      movingOres,
      bossCore,
      activeTremors: [],
      activeWaves: [],
      tremorTimer: phase.tremor ? phase.tremor.interval * 0.65 : 999,
      waveTimer: phase.waves ? phase.waves.interval * 0.75 : 999,
      wheel: {
        x: WIDTH * 0.5,
        y: 10,
        r: 10,
        vx: 0,
        vy: 0,
        spin: 0,
        docked: true,
        invuln: 0,
        trailGrace: 0,
        movePulse: 0,
        wasMoving: false,
        moveBlend: 0,
        impactFlash: 0,
        aimAngle: Math.PI * 0.35,
        lastDockX: WIDTH * 0.5,
        lastDockY: 10,
        prevCell: window.CobaltGrid.worldToCell(WIDTH * 0.5, 10)
      },
      trajectoryPreview: null,
      lives: 3,
      timeLeft: phase.timeLimit,
      territoryScore: 0,
      efficiencyBonus: 0,
      oreBonus: 0,
      score: 0,
      loopRebounds: 0,
      loopsCompleted: 0,
      shake: 0,
      damageFlash: 0,
      victoryFlash: 0,
      damagePos: { x: WIDTH * 0.5, y: HEIGHT * 0.5 },
      particles: [],
      impactRings: [],
      popups: []
    };

    // Orient initial aim toward first bumper so keyboard-only players start aimed usefully
    if (bumpers.length > 0) {
      state.wheel.aimAngle = Math.atan2(bumpers[0].y - state.wheel.y, bumpers[0].x - state.wheel.x);
    }

    window.CobaltAudio.ensureContext();
    window.CobaltAudio.setIntensity(phaseNum >= 18 ? 3 : phaseNum >= 9 ? 2 : 1);
    window.CobaltAudio.refreshMusicTempo();

    updateTrajectoryPreview();
    syncHUD();
    syncControlBar();
    setMode("PLAYING");

    const ptEl = $("phase-transition");
    $("pt-badge").textContent = `PHASE ${String(phase.id).padStart(2, "0")} / 20`;
    $("pt-title").textContent = phase.name;
    $("pt-rule").textContent = phase.ruleSummary;
    ptEl.classList.remove("hidden");
    ptEl.style.animation = "none";
    void ptEl.offsetWidth;
    ptEl.style.animation = "";
    if (window._ptTimeout) clearTimeout(window._ptTimeout);
    window._ptTimeout = setTimeout(() => ptEl.classList.add("hidden"), 1650);
  }

  function syncControlBar() {
    if (!state) return;
    $("hud-bumpers").textContent = String(state.portableLeft);
    const btn = $("btn-bumper-mode");
    btn.textContent = `[B] Place Bumper: ${placeBumperMode ? "ON" : "OFF"}`;
    btn.classList.toggle("active", placeBumperMode);

    const displayAngle = state.hoveredBumper && (state.hoveredBumper.rotatable || state.hoveredBumper.portable)
      ? state.hoveredBumper.angle
      : placementAngle;
    $("hud-bumper-angle").textContent = `${Math.round(((displayAngle % 180) + 180) % 180)}°`;

    $("btn-abort-trail").classList.toggle("hidden", state.wheel.docked);
  }

  function syncHUD() {
    if (!state) return;
    const p = state.phase;
    const pct = window.CobaltGrid.getPercent(state.grid);

    $("hud-phase").textContent = `${String(p.id).padStart(2, "0")} / 20`;
    $("hud-phase-name").textContent = p.name;
    $("hud-phase-rule").textContent = p.ruleSummary;

    const targetLabel = p.targetMax !== null ? `${p.targetMin}–${p.targetMax}%` : `${p.targetMin}%`;
    $("hud-territory-text").textContent = `${pct.toFixed(1)}% / ${targetLabel}`;
    $("hud-territory-fill").style.width = `${Math.min(100, pct)}%`;
    $("hud-territory-target").style.left = `${p.targetMin}%`;

    const maxMarker = $("hud-territory-max");
    if (p.targetMax !== null) {
      maxMarker.classList.remove("hidden");
      maxMarker.style.left = `${p.targetMax}%`;
    } else {
      maxMarker.classList.add("hidden");
    }

    $("hud-rebounds").textContent = `${state.loopRebounds} / ${p.minRebounds}`;
    $("hud-score").textContent = String(state.score).padStart(6, "0");
    $("hud-timer").textContent = `${Math.max(0, Math.ceil(state.timeLeft))}s`;

    const livesEl = $("hud-lives");
    livesEl.innerHTML = "";
    livesEl.classList.toggle("low-health", state.lives === 1);
    for (let i = 0; i < 3; i++) {
      const pip = document.createElement("span");
      pip.className = "life-pip" + (i >= state.lives ? " lost" : "");
      livesEl.appendChild(pip);
    }
  }

  function isSafeDockPos(x, y) {
    if (!state) return false;
    const r = state.wheel.r;
    if (x < r - 0.5 || x > WIDTH - r + 0.5 || y < r - 0.5 || y > HEIGHT - r + 0.5) return false;

    // Check obstacle wall overlap
    for (const rect of state.wallRects) {
      const cx = Math.max(rect.x, Math.min(x, rect.x + rect.w));
      const cy = Math.max(rect.y, Math.min(y, rect.y + rect.h));
      if (Math.hypot(x - cx, y - cy) < r - 1) return false;
    }

    const onOuterRail = x <= r + 2.5 || x >= WIDTH - r - 2.5 || y <= r + 2.5 || y >= HEIGHT - r - 2.5;
    if (onOuterRail) return true;

    const cell = window.CobaltGrid.worldToCell(x, y);
    return state.grid.cells[window.CobaltGrid.idx(cell.col, cell.row)] === CAPTURED;
  }

  function getValidLaunchAngle(rawAngle) {
    if (!state) return rawAngle;
    const w = state.wheel;
    let dx = Math.cos(rawAngle);
    let dy = Math.sin(rawAngle);

    // If docked on an outer edge and aiming outward into the wall, reflect inward
    if (w.x <= w.r + 3 && dx < 0.12) dx = Math.abs(dx) < 0.25 ? 0.35 : -dx;
    if (w.x >= WIDTH - w.r - 3 && dx > -0.12) dx = Math.abs(dx) < 0.25 ? -0.35 : -dx;
    if (w.y <= w.r + 3 && dy < 0.12) dy = Math.abs(dy) < 0.25 ? 0.35 : -dy;
    if (w.y >= HEIGHT - w.r - 3 && dy > -0.12) dy = Math.abs(dy) < 0.25 ? -0.35 : -dy;

    const len = Math.hypot(dx, dy) || 1;
    return Math.atan2(dy / len, dx / len);
  }

  function updateTrajectoryPreview() {
    if (!state || !state.wheel.docked) {
      if (state) state.trajectoryPreview = null;
      return;
    }
    const angle = getValidLaunchAngle(state.wheel.aimAngle);
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    state.trajectoryPreview = window.CobaltPhysics.computeTrajectoryPreview(
      state.wheel.x,
      state.wheel.y,
      dirX,
      dirY,
      state.wheel.r,
      state.bumpers,
      state.wallRects,
      3
    );
  }

  function spawnParticles(x, y, color, count = 12, speed = 130) {
    if (!state) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.85) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 1.5 + Math.random() * 2.5,
        color,
        age: 0,
        life: 0.35 + Math.random() * 0.3
      });
    }
  }

  function spawnLaunchParticles(x, y, launchAngle) {
    if (!state) return;
    const backAngle = launchAngle + Math.PI;
    for (let i = 0; i < 12; i++) {
      const spread = (Math.random() - 0.5) * 1.15;
      const a = backAngle + spread;
      const sp = 55 + Math.random() * 115;
      state.particles.push({
        x: x + Math.cos(backAngle) * 4,
        y: y + Math.sin(backAngle) * 4,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 1.4 + Math.random() * 2.1,
        color: i % 3 === 0 ? "#ffffff" : "#5cf7ff",
        age: 0,
        life: 0.28 + Math.random() * 0.22
      });
    }
  }

  function spawnCollectSparkles(x, y) {
    if (!state) return;
    const colors = ["#ffd447", "#ffffff", "#5cf7ff"];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const sp = 28 + Math.random() * 68;
      state.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 12,
        r: 4 + Math.random() * 3.5,
        color: colors[i % colors.length],
        sparkle: true,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 8,
        age: 0,
        life: 0.42 + Math.random() * 0.28
      });
    }
  }

  function spawnPopup(x, y, text, color = "#00f0ff") {
    if (!state) return;
    state.popups.push({
      x: Math.max(60, Math.min(WIDTH - 60, x)),
      y: Math.max(24, Math.min(HEIGHT - 16, y)),
      vy: -28,
      text,
      color,
      age: 0,
      life: 1.15
    });
  }

  function launchWheel() {
    if (!state || mode !== "PLAYING" || !state.wheel.docked) return;
    const w = state.wheel;
    const launchAngle = getValidLaunchAngle(w.aimAngle);
    w.aimAngle = launchAngle;

    // Ensure launch vector actually leaves into an EMPTY cell or valid path
    const speed = state.phase.speed;
    w.docked = false;
    w.vx = Math.cos(launchAngle) * speed;
    w.vy = Math.sin(launchAngle) * speed;
    w.lastDockX = w.x;
    w.lastDockY = w.y;
    w.trailGrace = 0.14;
    w.prevCell = window.CobaltGrid.worldToCell(w.x, w.y);

    window.CobaltGrid.clearTrail(state.grid);
    window.CobaltGrid.markStartCell(state.grid, w.prevCell.col, w.prevCell.row);
    state.loopRebounds = 0;
    for (const b of state.bumpers) b.hitCooldown = 0;

    window.CobaltAudio.sfxLaunch();
    w.movePulse = 1.0;
    spawnLaunchParticles(w.x, w.y, launchAngle);
    syncHUD();
    syncControlBar();
  }

  function dockWheelAt(x, y) {
    if (!state) return;
    const w = state.wheel;
    w.docked = true;
    w.vx = 0;
    w.vy = 0;
    w.x = Math.max(w.r, Math.min(WIDTH - w.r, x));
    w.y = Math.max(w.r, Math.min(HEIGHT - w.r, y));
    w.lastDockX = w.x;
    w.lastDockY = w.y;
    w.prevCell = window.CobaltGrid.worldToCell(w.x, w.y);
    state.loopRebounds = 0;

    if (!mouse.activeAim) {
      w.aimAngle = getValidLaunchAngle(w.aimAngle);
    }
    updateTrajectoryPreview();
    syncHUD();
    syncControlBar();
  }

  function commitCurrentTrail(isSelfLoop = false) {
    if (!state) return;
    const p = state.phase;
    const res = window.CobaltGrid.tryCommitLoop(
      state.grid,
      p,
      state.loopRebounds,
      state.movingOres,
      state.staticOres,
      state.bossCore
    );

    if (!res.ok) {
      window.CobaltAudio.sfxError();
      if (res.reason === "MIN_REBOUNDS") {
        showToast(`NEED ${res.required}+ REBOUNDS PER LOOP! (GOT ${res.actual})`, "warn", 2.3);
      } else if (res.reason === "OVERSHOOT") {
        showToast(`OVERSHOOT! ${res.projectedPercent.toFixed(1)}% EXCEEDS MAX ${res.maxAllowed}%`, "danger", 2.5);
      } else if (res.reason === "NO_AREA") {
        showToast("UNCLOSED / ZERO-AREA TRAIL CLEARED", "warn", 1.8);
      } else {
        showToast("TRAIL TOO SHORT", "warn", 1.5);
      }

      if (isSafeDockPos(state.wheel.x, state.wheel.y)) {
        dockWheelAt(state.wheel.x, state.wheel.y);
      } else {
        dockWheelAt(state.wheel.lastDockX, state.wheel.lastDockY);
      }
      return;
    }

    // Successful territory capture!
    state.loopsCompleted++;
    const basePts = res.cellsCaptured * 10;
    const orePts = res.harvestedStatic * 250 + res.neutralizedMoving * 400;
    const excessRebounds = Math.max(0, state.loopRebounds - p.minRebounds);
    const effPts = excessRebounds === 0 ? 150 : excessRebounds === 1 ? 75 : 0;
    const gained = basePts + orePts + effPts;

    state.territoryScore += basePts;
    state.oreBonus += orePts;
    state.efficiencyBonus += effPts;
    state.score += gained;

    window.CobaltAudio.sfxCapture(res.cellsCaptured);
    const captureShake = (res.cellsCaptured > 120 ? 5.5 : 3.2) + ((res.harvestedStatic + res.neutralizedMoving) > 0 ? 1.5 : 0);
    state.shake = Math.max(state.shake, captureShake);
    spawnParticles(state.wheel.x, state.wheel.y, "#00f0ff", 18, 170);
    spawnPopup(state.wheel.x, state.wheel.y - 14, `+${gained} (${res.newPercent.toFixed(1)}%)`, "#5cf7ff");

    if (res.harvestedStatic > 0 || res.neutralizedMoving > 0) {
      for (const pos of (res.harvestedPositions || [])) {
        spawnParticles(pos.x, pos.y, "#ffd447", 14, 145);
        spawnCollectSparkles(pos.x, pos.y);
        spawnPopup(pos.x, pos.y - 10, "+250 ORE!", "#ffd447");
      }
      for (const pos of (res.neutralizedPositions || [])) {
        spawnParticles(pos.x, pos.y, "#ffd447", 16, 165);
        spawnCollectSparkles(pos.x, pos.y);
        spawnPopup(pos.x, pos.y - 10, "+400 ORE!", "#ffd447");
      }
      showToast("COBALT ORE ENCLOSED & NEUTRALIZED!", "info", 1.8);
    }

    // Re-dock wheel at closure point if safe, otherwise last dock position
    if (isSelfLoop || isSafeDockPos(state.wheel.x, state.wheel.y)) {
      dockWheelAt(state.wheel.x, state.wheel.y);
    } else {
      dockWheelAt(state.wheel.lastDockX, state.wheel.lastDockY);
    }

    // Check phase completion target
    const pct = res.newPercent;
    const minMet = pct >= p.targetMin;
    const maxMet = p.targetMax === null || pct <= p.targetMax;
    if (minMet && maxMet) {
      completePhase();
    }
  }

  function damagePlayer(reasonText) {
    if (!state || mode !== "PLAYING") return;
    if (state.wheel.docked || state.wheel.invuln > 0) return;

    state.lives--;
    state.shake = 16;
    state.damageFlash = 1.0;
    state.damagePos = { x: state.wheel.x, y: state.wheel.y };
    window.CobaltAudio.sfxHit();
    spawnParticles(state.wheel.x, state.wheel.y, "#ff3864", 26, 220);
    spawnPopup(state.wheel.x, state.wheel.y - 14, "-1 SHIELD!", "#ff6b8b");
    window.CobaltGrid.clearTrail(state.grid);

    if (state.lives <= 0) {
      triggerGameOver(reasonText);
      return;
    }

    state.wheel.invuln = 1.7;
    dockWheelAt(state.wheel.lastDockX, state.wheel.lastDockY);
    showToast(`${reasonText} — ${state.lives} SHIELD${state.lives === 1 ? "" : "S"} LEFT`, "danger", 2.2);
  }

  function triggerGameOver(reasonText) {
    window.CobaltAudio.sfxGameOver();
    const pct = window.CobaltGrid.getPercent(state.grid);
    $("gameover-reason").textContent = reasonText;
    $("go-territory").textContent = `${pct.toFixed(1)}%`;
    $("go-target").textContent = state.phase.targetMax !== null
      ? `${state.phase.targetMin}–${state.phase.targetMax}%`
      : `${state.phase.targetMin}%`;
    $("go-score").textContent = state.score.toLocaleString();
    syncHUD();
    setMode("GAMEOVER");
  }

  function completePhase() {
    if (!state) return;
    state.shake = Math.max(state.shake, 6.5);
    state.victoryFlash = 1.0;
    spawnParticles(state.wheel.x, state.wheel.y, "#00f0ff", 18, 190);
    spawnParticles(WIDTH * 0.5, HEIGHT * 0.5, "#ffd447", 24, 240);
    spawnPopup(WIDTH * 0.5, HEIGHT * 0.44, "PHASE CLEAR!", "#ffd447");
    window.CobaltAudio.sfxVictory();

    const p = state.phase;
    const pct = window.CobaltGrid.getPercent(state.grid);
    const clearBonus = p.id * 500;
    const noHitBonus = state.lives === 3 ? 1000 : 0;
    const timeBonus = Math.max(0, Math.ceil(state.timeLeft)) * 15;
    const finalScore = state.score + clearBonus + noHitBonus + timeBonus;

    let stars = 1;
    if (state.lives >= 2 && state.timeLeft >= p.timeLimit * 0.22) stars = 2;
    if (state.lives === 3 && state.timeLeft >= p.timeLimit * 0.38) stars = 3;

    saveData = window.CobaltStorage.recordPhaseClear(p.id, finalScore, pct, stars);

    if (p.id === 20) {
      const totals = window.CobaltStorage.getTotals(saveData);
      $("grand-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
      $("grand-phase-score").textContent = finalScore.toLocaleString();
      $("grand-total-score").textContent = totals.totalScore.toLocaleString();
      $("grand-total-stars").textContent = `${totals.stars} / 60`;

      const phasesGrid = $("grand-phases-grid");
      phasesGrid.innerHTML = "";
      for (let i = 1; i <= 20; i++) {
        const pip = document.createElement("div");
        const cleared = !!(saveData.phases[i] && saveData.phases[i].cleared);
        pip.className = "grand-phase-pip" + (cleared ? " cleared" : "");
        pip.textContent = `P${String(i).padStart(2, "0")}`;
        phasesGrid.appendChild(pip);
      }

      setMode("GRAND_VICTORY");
      return;
    }

    $("victory-title").textContent = `PHASE ${String(p.id).padStart(2, "0")} COMPLETE!`;
    $("victory-subtitle").textContent = `${p.name} Cleared`;
    $("victory-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    $("res-territory").textContent = `${pct.toFixed(1)}%`;
    $("res-lives").textContent = `${state.lives} / 3`;
    $("res-time-bonus").textContent = `+${timeBonus.toLocaleString()}`;
    $("res-score").textContent = finalScore.toLocaleString();

    $("res-breakdown").innerHTML = `
      <div class="bd-row"><span>Territory Capture</span><span class="bd-val">+${state.territoryScore.toLocaleString()}</span></div>
      <div class="bd-row"><span>Phase Clear Bonus</span><span class="bd-val">+${clearBonus.toLocaleString()}</span></div>
      <div class="bd-row"><span>Fewer-Rebound Bonus</span><span class="bd-val">+${state.efficiencyBonus.toLocaleString()}</span></div>
      <div class="bd-row"><span>No-Life-Lost Bonus</span><span class="bd-val">+${noHitBonus.toLocaleString()}</span></div>
      <div class="bd-row"><span>Ore Capture Bonus</span><span class="bd-val">+${state.oreBonus.toLocaleString()}</span></div>
      <div class="bd-row"><span>Time Bonus</span><span class="bd-val">+${timeBonus.toLocaleString()}</span></div>
    `;

    syncHUD();
    setMode("VICTORY");
  }

  function isValidBumperPlacement(x, y, angle) {
    if (!state || state.portableLeft <= 0) return false;
    const dummy = { x, y, len: 90, angle };
    const { ax, ay, bx, by } = window.CobaltPhysics.getBumperEndpoints(dummy);

    const margin = 18;
    if (ax < margin || ax > WIDTH - margin || ay < margin || ay > HEIGHT - margin) return false;
    if (bx < margin || bx > WIDTH - margin || by < margin || by > HEIGHT - margin) return false;

    // Sample points along the bumper segment to avoid obstacles, captured cells, ores, and wheel
    const samples = 9;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const sx = ax + (bx - ax) * t;
      const sy = ay + (by - ay) * t;

      const cell = window.CobaltGrid.worldToCell(sx, sy);
      const cellVal = state.grid.cells[window.CobaltGrid.idx(cell.col, cell.row)];
      if (cellVal !== EMPTY) return false;

      if (Math.hypot(sx - state.wheel.x, sy - state.wheel.y) < state.wheel.r + 14) return false;

      for (const so of state.staticOres) {
        if (so.harvested) continue;
        const oc = window.CobaltGrid.cellCenter(so.col, so.row);
        if (Math.hypot(sx - oc.x, sy - oc.y) < 18) return false;
      }

      if (state.bossCore && Math.hypot(sx - state.bossCore.x, sy - state.bossCore.y) < state.bossCore.r + 14) {
        return false;
      }
    }

    for (const b of state.bumpers) {
      if (Math.hypot(b.x - x, b.y - y) < 28) return false;
    }

    return true;
  }

  function findBumperAt(x, y, maxDist = 14) {
    if (!state) return null;
    let best = null;
    let bestD = maxDist;
    for (const b of state.bumpers) {
      const { ax, ay, bx, by } = window.CobaltPhysics.getBumperEndpoints(b);
      const d = window.CobaltPhysics.pointToSegmentDist(x, y, ax, ay, bx, by);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  function rotateActiveBumperOrDefault(deltaDeg) {
    if (!state || mode !== "PLAYING") return;
    if (!state.wheel.docked) {
      showToast("DOCK ON PERIMETER TO ADJUST BUMPERS", "warn", 1.5);
      return;
    }
    const target = state.hoveredBumper;
    if (target && (target.rotatable || target.portable)) {
      target.angle = (target.angle + deltaDeg + 360) % 360;
      window.CobaltAudio.sfxRotateBumper();
      updateTrajectoryPreview();
      syncControlBar();
    } else {
      placementAngle = (placementAngle + deltaDeg + 360) % 360;
      if (state.bumperPreview.visible) {
        state.bumperPreview.angle = placementAngle;
        state.bumperPreview.valid = isValidBumperPlacement(
          state.bumperPreview.x,
          state.bumperPreview.y,
          placementAngle
        );
      }
      window.CobaltAudio.sfxRotateBumper();
      syncControlBar();
    }
  }

  function tryPlaceOrPickupBumper(x, y, allowPickup = true) {
    if (!state || mode !== "PLAYING") return;
    if (!state.wheel.docked) {
      showToast("DOCK ON PERIMETER TO ADJUST BUMPERS", "warn", 1.5);
      return;
    }

    if (allowPickup) {
      const hit = findBumperAt(x, y, 16);
      if (hit && hit.portable) {
        state.bumpers = state.bumpers.filter(b => b !== hit);
        state.portableLeft++;
        state.hoveredBumper = null;
        window.CobaltAudio.sfxRotateBumper();
        updateTrajectoryPreview();
        syncControlBar();
        return;
      }
    }

    if (state.portableLeft <= 0) {
      window.CobaltAudio.sfxError();
      showToast("NO PORTABLE BUMPERS LEFT IN KIT", "warn", 1.6);
      return;
    }

    if (!isValidBumperPlacement(x, y, placementAngle)) {
      window.CobaltAudio.sfxError();
      showToast("CANNOT PLACE BUMPER ON WALL, ORE, OR CAPTURED ZONE", "warn", 1.7);
      return;
    }

    state.bumpers.push({
      x,
      y,
      len: 90,
      angle: placementAngle,
      rotatable: true,
      portable: true,
      flash: 0.15,
      hitCooldown: 0
    });
    state.portableLeft--;
    window.CobaltAudio.sfxPlaceBumper();
    updateTrajectoryPreview();
    syncControlBar();
  }

  function spawnTremors() {
    if (!state || !state.phase.tremor) return;
    const cfg = state.phase.tremor;
    for (let i = 0; i < cfg.count; i++) {
      let tx = 100 + Math.random() * (WIDTH - 200);
      let ty = 80 + Math.random() * (HEIGHT - 160);
      // Keep fair distance from docked wheel
      for (let tries = 0; tries < 8; tries++) {
        if (Math.hypot(tx - state.wheel.x, ty - state.wheel.y) > cfg.radius + 55) break;
        tx = 100 + Math.random() * (WIDTH - 200);
        ty = 80 + Math.random() * (HEIGHT - 160);
      }
      const rad = cfg.chaotic ? cfg.radius * (0.8 + Math.random() * 0.45) : cfg.radius;
      state.activeTremors.push({
        x: tx,
        y: ty,
        radius: rad,
        state: "WARN",
        timer: cfg.warnTime,
        warnTime: cfg.warnTime,
        activeTime: cfg.activeTime
      });
    }
    window.CobaltAudio.sfxTremorWarn();
  }

  function spawnWave() {
    if (!state || !state.phase.waves) return;
    const cfg = state.phase.waves;
    const axis = Math.random() < 0.5 ? "H" : "V";
    const dir = Math.random() < 0.5 ? 1 : -1;
    const startPos = dir > 0 ? cfg.thickness * 0.6 + 10 : (axis === "H" ? HEIGHT : WIDTH) - cfg.thickness * 0.6 - 10;
    state.activeWaves.push({
      axis,
      dir,
      pos: startPos,
      thickness: cfg.thickness,
      speed: cfg.speed,
      state: "WARN",
      timer: cfg.warnTime,
      warnTime: cfg.warnTime
    });
    window.CobaltAudio.sfxTremorWarn();
  }

  function updatePlaying(dt) {
    if (!state) return;
    const p = state.phase;
    const w = state.wheel;

    // Countdown timer
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      triggerGameOver("Mine Power Depleted — Time Expired!");
      return;
    }

    if (w.invuln > 0) w.invuln = Math.max(0, w.invuln - dt);
    if (w.trailGrace > 0) w.trailGrace = Math.max(0, w.trailGrace - dt);
    if (w.movePulse > 0) w.movePulse = Math.max(0, w.movePulse - dt * 3.0);
    if (w.impactFlash > 0) w.impactFlash = Math.max(0, w.impactFlash - dt * 5.5);
    const isMovingNow = !w.docked || w.wasMoving;
    w.moveBlend += ((isMovingNow ? 1 : 0) - w.moveBlend) * Math.min(1, dt * 8.5);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (state.damageFlash > 0) state.damageFlash = Math.max(0, state.damageFlash - dt * 2.8);

    for (const so of state.staticOres) {
      if (so.harvestAnim > 0) so.harvestAnim = Math.max(0, so.harvestAnim - dt * 2.2);
    }

    // Decay bumper flash & hit cooldown
    for (const b of state.bumpers) {
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
      if (b.hitCooldown > 0) b.hitCooldown = Math.max(0, b.hitCooldown - dt);
    }

    // Decay capture flashes
    for (let i = state.grid.capturedFlash.length - 1; i >= 0; i--) {
      state.grid.capturedFlash[i].age += dt;
      if (state.grid.capturedFlash[i].age >= 0.55) {
        state.grid.capturedFlash.splice(i, 1);
      }
    }

    // Update particles & popups
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.age += dt;
      if (pt.age >= pt.life) state.particles.splice(i, 1);
    }
    for (let i = state.impactRings.length - 1; i >= 0; i--) {
      const ir = state.impactRings[i];
      ir.age += dt;
      if (ir.age >= ir.life) state.impactRings.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y += pop.vy * dt;
      pop.age += dt;
      if (pop.age >= pop.life) state.popups.splice(i, 1);
    }

    // Update Moving Ores with subtle speed & directional drift for smoother motion
    for (let mi = 0; mi < state.movingOres.length; mi++) {
      const mo = state.movingOres[mi];
      if (mo.neutralized) continue;
      if (mo.driftPhase === undefined) mo.driftPhase = mi * 2.1;
      mo.driftPhase += dt * 1.9;

      // Slight smooth directional steering variation
      const turn = Math.sin(mo.driftPhase) * 0.22 * dt;
      const cosT = Math.cos(turn);
      const sinT = Math.sin(turn);
      const nvx = mo.vx * cosT - mo.vy * sinT;
      const nvy = mo.vx * sinT + mo.vy * cosT;
      mo.vx = nvx;
      mo.vy = nvy;

      // Slight smooth speed modulation
      const speedScale = 1 + 0.08 * Math.cos(mo.driftPhase * 1.35);
      mo.x += mo.vx * speedScale * dt;
      mo.y += mo.vy * speedScale * dt;

      if (mo.x < mo.r + 2) { mo.x = mo.r + 2; mo.vx = Math.abs(mo.vx); }
      if (mo.x > WIDTH - mo.r - 2) { mo.x = WIDTH - mo.r - 2; mo.vx = -Math.abs(mo.vx); }
      if (mo.y < mo.r + 2) { mo.y = mo.r + 2; mo.vy = Math.abs(mo.vy); }
      if (mo.y > HEIGHT - mo.r - 2) { mo.y = HEIGHT - mo.r - 2; mo.vy = -Math.abs(mo.vy); }

      for (const rect of state.wallRects) {
        window.CobaltPhysics.resolveWheelRect(mo, rect);
      }

      // Bounce off CAPTURED cells so moving ores stay inside uncaptured cavern
      const minC = Math.max(0, Math.floor((mo.x - mo.r - 2) / CELL));
      const maxC = Math.min(COLS - 1, Math.floor((mo.x + mo.r + 2) / CELL));
      const minR = Math.max(0, Math.floor((mo.y - mo.r - 2) / CELL));
      const maxR = Math.min(ROWS - 1, Math.floor((mo.y + mo.r + 2) / CELL));
      for (let rr = minR; rr <= maxR; rr++) {
        for (let cc = minC; cc <= maxC; cc++) {
          if (state.grid.cells[window.CobaltGrid.idx(cc, rr)] === CAPTURED) {
            window.CobaltPhysics.resolveWheelRect(mo, { x: cc * CELL, y: rr * CELL, w: CELL, h: CELL });
          }
        }
      }
    }

    // Update Magnetic Tremors
    if (p.tremor) {
      state.tremorTimer -= dt;
      if (state.tremorTimer <= 0) {
        state.tremorTimer = p.tremor.interval;
        spawnTremors();
      }
    }
    if (state.bossCore) {
      state.bossCore.pulseTimer -= dt;
      if (state.bossCore.pulseTimer <= 0) {
        state.bossCore.pulseTimer = state.bossCore.pulseInterval;
        state.activeTremors.push({
          x: state.bossCore.x,
          y: state.bossCore.y,
          radius: 105,
          state: "WARN",
          timer: 1.4,
          warnTime: 1.4,
          activeTime: 0.85
        });
        window.CobaltAudio.sfxTremorWarn();
      }
    }

    for (let i = state.activeTremors.length - 1; i >= 0; i--) {
      const tr = state.activeTremors[i];
      tr.timer -= dt;
      if (tr.state === "WARN" && tr.timer <= 0) {
        tr.state = "ACTIVE";
        tr.timer = tr.activeTime;
        state.shake = Math.max(state.shake, 5);
        window.CobaltAudio.sfxTremorActive();
      } else if (tr.state === "ACTIVE" && tr.timer <= 0) {
        state.activeTremors.splice(i, 1);
      }
    }

    // Update Magnetic Waves
    if (p.waves) {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        state.waveTimer = p.waves.interval;
        spawnWave();
      }
    }
    for (let i = state.activeWaves.length - 1; i >= 0; i--) {
      const wave = state.activeWaves[i];
      if (wave.state === "WARN") {
        wave.timer -= dt;
        if (wave.timer <= 0) {
          wave.state = "ACTIVE";
          state.shake = Math.max(state.shake, 4.0);
          window.CobaltAudio.sfxTremorActive();
        }
      } else {
        wave.pos += wave.dir * wave.speed * dt;
        const limit = wave.axis === "H" ? HEIGHT : WIDTH;
        if (wave.pos < -wave.thickness || wave.pos > limit + wave.thickness) {
          state.activeWaves.splice(i, 1);
        }
      }
    }

    // Wheel Movement
    if (w.docked) {
      let ix = 0;
      let iy = 0;
      if (keys.has("ArrowLeft") || keys.has("KeyA") || mobileMoveDir === "left") ix -= 1;
      if (keys.has("ArrowRight") || keys.has("KeyD") || mobileMoveDir === "right") ix += 1;
      if (keys.has("ArrowUp") || keys.has("KeyW") || mobileMoveDir === "up") iy -= 1;
      if (keys.has("ArrowDown") || keys.has("KeyS") || mobileMoveDir === "down") iy += 1;

      let movedThisFrame = false;
      if (ix !== 0 || iy !== 0) {
        const len = Math.hypot(ix, iy);
        const dockSpeed = 255;
        const stepX = (ix / len) * dockSpeed * dt;
        const stepY = (iy / len) * dockSpeed * dt;

        let moved = false;
        if (isSafeDockPos(w.x + stepX, w.y + stepY)) {
          w.x += stepX;
          w.y += stepY;
          moved = true;
        } else {
          if (ix !== 0 && isSafeDockPos(w.x + stepX, w.y)) {
            w.x += stepX;
            moved = true;
          }
          if (iy !== 0 && isSafeDockPos(w.x, w.y + stepY)) {
            w.y += stepY;
            moved = true;
          }
        }

        if (moved) {
          movedThisFrame = true;
          if (!w.wasMoving) {
            w.movePulse = 0.85;
            spawnParticles(w.x, w.y, "#5cf7ff", 5, 65);
          }
          w.spin += dockSpeed * dt * 0.05;
          w.lastDockX = w.x;
          w.lastDockY = w.y;
          mouse.activeAim = false;
        } else if (!mouse.activeAim) {
          // Pressing inward arrow while docked on an edge nudges keyboard aim smoothly
          const desired = Math.atan2(iy, ix);
          const diff = Math.atan2(Math.sin(desired - w.aimAngle), Math.cos(desired - w.aimAngle));
          w.aimAngle += diff * Math.min(1, dt * 4.5);
        }
      }
      w.wasMoving = movedThisFrame;

      // Keyboard / Mobile fine-aim rotation
      let aimRot = mobileAimDelta;
      if (keys.has("Comma") || keys.has("BracketLeft")) aimRot -= 1;
      if (keys.has("Period") || keys.has("BracketRight")) aimRot += 1;
      if (aimRot !== 0) {
        mouse.activeAim = false;
        w.aimAngle += aimRot * dt * 2.2;
      }

      updateTrajectoryPreview();
    } else {
      // Active Tracing: strictly physics + indirect bumper rebounds (no arbitrary steering!)
      const totalDist = p.speed * dt;
      const steps = Math.max(1, Math.ceil(totalDist / 4));
      const subDt = dt / steps;

      for (let s = 0; s < steps; s++) {
        if (w.docked || mode !== "PLAYING") break;

        w.x += w.vx * subDt;
        w.y += w.vy * subDt;
        w.spin += p.speed * subDt * 0.08;

        // Angled Bumper collisions (count toward loopRebounds)
        for (const b of state.bumpers) {
          if (b.hitCooldown > 0) continue;
          const hit = window.CobaltPhysics.resolveWheelBumper(w, b);
          if (hit) {
            b.flash = 0.24;
            b.hitCooldown = 0.07;
            w.impactFlash = 0.85;
            state.loopRebounds++;
            state.shake = Math.max(state.shake, 2.2);
            window.CobaltAudio.sfxRebound(state.loopRebounds);
            spawnParticles(hit.x, hit.y, "#ffd447", 10, 140);
            state.impactRings.push({ x: hit.x, y: hit.y, r: 5, maxR: 30, color: "#ffd447", age: 0, life: 0.26 });
            spawnPopup(hit.x, hit.y - 12, `REBOUND ×${state.loopRebounds}`, "#ffd447");
            break;
          }
        }

        // Structural Wall collisions (bounce physically, do not count as bumper rebound)
        for (const rect of state.wallRects) {
          const hit = window.CobaltPhysics.resolveWheelRect(w, rect);
          if (hit) {
            w.impactFlash = 1.0;
            state.shake = Math.max(state.shake, 1.8);
            window.CobaltAudio.sfxWallBounce();
            spawnParticles(hit.x, hit.y, "#9ec8ff", 9, 115);
            state.impactRings.push({ x: hit.x, y: hit.y, r: 4, maxR: 26, color: "#9ec8ff", age: 0, life: 0.24 });
            break;
          }
        }

        // Grid Trail Step
        const curCell = window.CobaltGrid.worldToCell(w.x, w.y);
        if (curCell.col !== w.prevCell.col || curCell.row !== w.prevCell.row) {
          const tRes = window.CobaltGrid.stepTrail(
            state.grid,
            w.prevCell.col,
            w.prevCell.row,
            curCell.col,
            curCell.row
          );
          w.prevCell = curCell;

          if (tRes.event === "SAFE_RETURN" && w.trailGrace <= 0) {
            commitCurrentTrail(false);
            break;
          }
          if (tRes.event === "SELF_LOOP") {
            commitCurrentTrail(true);
            break;
          }
        }

        // Outer Perimeter Wall Return
        const hitOuter =
          w.x <= w.r + 0.5 ||
          w.x >= WIDTH - w.r - 0.5 ||
          w.y <= w.r + 0.5 ||
          w.y >= HEIGHT - w.r - 0.5;

        if (hitOuter) {
          w.x = Math.max(w.r, Math.min(WIDTH - w.r, w.x));
          w.y = Math.max(w.r, Math.min(HEIGHT - w.r, w.y));
          if (w.trailGrace <= 0) {
            if (state.grid.trailCells.length >= 2) {
              commitCurrentTrail(false);
            } else {
              window.CobaltGrid.clearTrail(state.grid);
              dockWheelAt(w.x, w.y);
            }
            break;
          } else {
            // Immediate corner graze right after launch: bounce inward
            if (w.x <= w.r + 0.5 || w.x >= WIDTH - w.r - 0.5) w.vx = -w.vx;
            if (w.y <= w.r + 0.5 || w.y >= HEIGHT - w.r - 0.5) w.vy = -w.vy;
          }
        }
      }

      // Hazard Collisions during active tracing
      if (!w.docked && w.invuln <= 0 && mode === "PLAYING") {
        // 1. Static Ores
        for (const so of state.staticOres) {
          if (so.harvested) continue;
          const oc = window.CobaltGrid.cellCenter(so.col, so.row);
          if (Math.hypot(w.x - oc.x, w.y - oc.y) < w.r + 9) {
            damagePlayer("STRUCK CHARGED COBALT ORE!");
            break;
          }
        }

        // 2. Moving Ores (vs wheel and active trail)
        if (!w.docked && mode === "PLAYING") {
          for (const mo of state.movingOres) {
            if (mo.neutralized) continue;
            if (Math.hypot(w.x - mo.x, w.y - mo.y) < w.r + mo.r - 2) {
              damagePlayer("HIT BY MOVING MAGNETIC ORE!");
              break;
            }
            if (state.grid.trailCells.length >= 2) {
              let cutTrail = false;
              for (let ti = 0; ti < state.grid.trailCells.length; ti++) {
                const tc = window.CobaltGrid.cellCenter(
                  state.grid.trailCells[ti].col,
                  state.grid.trailCells[ti].row
                );
                if (Math.hypot(tc.x - mo.x, tc.y - mo.y) < mo.r + 6) {
                  cutTrail = true;
                  break;
                }
              }
              if (cutTrail) {
                damagePlayer("MAGNETIC ORE SEVERED TRAIL!");
                break;
              }
            }
          }
        }

        // 3. Boss Core (Phase 20)
        if (!w.docked && mode === "PLAYING" && state.bossCore) {
          const bc = state.bossCore;
          if (Math.hypot(w.x - bc.x, w.y - bc.y) < w.r + bc.r - 2) {
            damagePlayer("STRUCK THE COBALT CORE!");
          }
        }

        // 4. Active Tremors
        if (!w.docked && mode === "PLAYING") {
          for (const tr of state.activeTremors) {
            if (tr.state !== "ACTIVE") continue;
            if (Math.hypot(w.x - tr.x, w.y - tr.y) < tr.radius + w.r - 5) {
              damagePlayer("CAUGHT IN MAGNETIC TREMOR!");
              break;
            }
          }
        }

        // 5. Active Waves
        if (!w.docked && mode === "PLAYING") {
          for (const wave of state.activeWaves) {
            if (wave.state !== "ACTIVE") continue;
            const dist = wave.axis === "H" ? Math.abs(w.y - wave.pos) : Math.abs(w.x - wave.pos);
            if (dist < wave.thickness * 0.5 + w.r - 4) {
              damagePlayer("HIT BY MAGNETIC WAVE!");
              break;
            }
          }
        }
      }
    }

    syncHUD();
  }

  function renderBackground(time) {
    const bw = bgCanvas.width;
    const bh = bgCanvas.height;
    bgCtx.clearRect(0, 0, bw, bh);

    bgCtx.strokeStyle = "rgba(29, 111, 255, 0.08)";
    bgCtx.lineWidth = 1;
    const step = 48;
    for (let x = 0; x < bw; x += step) {
      bgCtx.beginPath();
      bgCtx.moveTo(x, 0);
      bgCtx.lineTo(x, bh);
      bgCtx.stroke();
    }
    for (let y = 0; y < bh; y += step) {
      bgCtx.beginPath();
      bgCtx.moveTo(0, y);
      bgCtx.lineTo(bw, y);
      bgCtx.stroke();
    }

    for (const m of bgMotes) {
      m.x += m.vx * 0.016;
      m.y += m.vy * 0.016;
      if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
      if (m.x < 0) m.x = 1;
      if (m.x > 1) m.x = 0;
      const a = 0.2 + 0.25 * Math.sin(time * 2 + m.phase);
      bgCtx.fillStyle = `rgba(0, 240, 255, ${a.toFixed(2)})`;
      bgCtx.beginPath();
      bgCtx.arc(m.x * bw, m.y * bh, m.r, 0, Math.PI * 2);
      bgCtx.fill();
    }
  }

  // Canvas Pointer Coordinates
  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WIDTH,
      y: ((clientY - rect.top) / rect.height) * HEIGHT
    };
  }

  canvas.addEventListener("mousemove", e => {
    const pt = getCanvasCoords(e.clientX, e.clientY);
    mouse.x = pt.x;
    mouse.y = pt.y;
    mouse.inside = true;
    mouse.activeAim = true;

    if (!state || mode !== "PLAYING") return;

    state.hoveredBumper = findBumperAt(pt.x, pt.y, 16);

    if (placeBumperMode && state.wheel.docked) {
      state.bumperPreview = {
        visible: true,
        x: pt.x,
        y: pt.y,
        len: 90,
        angle: placementAngle,
        valid: isValidBumperPlacement(pt.x, pt.y, placementAngle)
      };
    } else {
      state.bumperPreview.visible = false;
    }

    if (state.wheel.docked) {
      state.wheel.aimAngle = Math.atan2(pt.y - state.wheel.y, pt.x - state.wheel.x);
      updateTrajectoryPreview();
    }
    syncControlBar();
  });

  canvas.addEventListener("mouseleave", () => {
    mouse.inside = false;
    if (state) {
      state.hoveredBumper = null;
      state.bumperPreview.visible = false;
    }
  });

  canvas.addEventListener("mousedown", e => {
    if (!state || mode !== "PLAYING") return;
    window.CobaltAudio.ensureContext();
    const pt = getCanvasCoords(e.clientX, e.clientY);

    if (e.button === 2) {
      tryPlaceOrPickupBumper(pt.x, pt.y, true);
      return;
    }

    if (e.button === 0) {
      if (placeBumperMode) {
        tryPlaceOrPickupBumper(pt.x, pt.y, true);
      } else if (state.wheel.docked) {
        state.wheel.aimAngle = Math.atan2(pt.y - state.wheel.y, pt.x - state.wheel.x);
        launchWheel();
      }
    }
  });

  canvas.addEventListener("contextmenu", e => e.preventDefault());

  canvas.addEventListener("wheel", e => {
    if (!state || mode !== "PLAYING") return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 15 : -15;
    rotateActiveBumperOrDefault(delta);
  }, { passive: false });

  // Touch support on canvas for mobile devices
  canvas.addEventListener("touchstart", e => {
    if (!state || mode !== "PLAYING") return;
    window.CobaltAudio.ensureContext();
    const touch = e.touches[0];
    if (!touch) return;
    const pt = getCanvasCoords(touch.clientX, touch.clientY);
    if (placeBumperMode) {
      tryPlaceOrPickupBumper(pt.x, pt.y, true);
    } else if (state.wheel.docked) {
      state.wheel.aimAngle = Math.atan2(pt.y - state.wheel.y, pt.x - state.wheel.x);
      updateTrajectoryPreview();
    }
  }, { passive: true });

  // Keyboard Controls
  window.addEventListener("keydown", e => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (e.repeat) return;

    if (e.code === "Escape") {
      if (["PLAYING", "PAUSED", "VICTORY", "GRAND_VICTORY", "GAMEOVER", "LEVELS", "GUIDE"].includes(mode)) {
        window.CobaltAudio.sfxClick();
        refreshMenuStats();
        setMode("MENU");
      }
      return;
    }

    if (e.code === "KeyP") {
      if (mode === "PLAYING") {
        window.CobaltAudio.sfxPauseOpen();
        $("pause-phase-label").textContent = `Phase ${state.phase.id} – ${state.phase.name}`;
        setMode("PAUSED");
      } else if (mode === "PAUSED") {
        window.CobaltAudio.sfxClick();
        setMode("PLAYING");
      }
      return;
    }

    if (e.code === "KeyR") {
      if (["PLAYING", "PAUSED", "GAMEOVER", "VICTORY"].includes(mode)) {
        window.CobaltAudio.sfxClick();
        transitionToPhase(currentPhaseNum);
      }
      return;
    }

    if (mode === "PLAYING" && state) {
      if (e.code === "Space") {
        if (state.wheel.docked) launchWheel();
      } else if (e.code === "KeyB") {
        placeBumperMode = !placeBumperMode;
        if (!placeBumperMode) state.bumperPreview.visible = false;
        window.CobaltAudio.sfxClick();
        syncControlBar();
      } else if (e.code === "KeyQ") {
        rotateActiveBumperOrDefault(-15);
      } else if (e.code === "KeyE") {
        rotateActiveBumperOrDefault(15);
      }
    }
  });

  window.addEventListener("keyup", e => {
    keys.delete(e.code);
  });

  // UI Button Wiring
  function toggleSfx() {
    saveData.sfxEnabled = !saveData.sfxEnabled;
    window.CobaltStorage.save(saveData);
    window.CobaltAudio.setSettings(saveData.sfxEnabled, saveData.musicEnabled);
    refreshAudioUI();
    window.CobaltAudio.sfxClick();
  }

  function toggleMusic() {
    saveData.musicEnabled = !saveData.musicEnabled;
    window.CobaltStorage.save(saveData);
    window.CobaltAudio.setSettings(saveData.sfxEnabled, saveData.musicEnabled);
    refreshAudioUI();
    window.CobaltAudio.sfxClick();
  }

  $("btn-play-continue").addEventListener("click", () => {
    window.CobaltAudio.ensureContext();
    window.CobaltAudio.sfxClick();
    const target = Math.min(20, saveData.highestUnlocked || 1);
    transitionToPhase(target);
  });

  $("btn-open-levels").addEventListener("click", () => {
    window.CobaltAudio.ensureContext();
    window.CobaltAudio.sfxClick();
    renderLevelsGrid();
    setMode("LEVELS");
  });

  $("btn-open-guide").addEventListener("click", () => {
    window.CobaltAudio.ensureContext();
    window.CobaltAudio.sfxClick();
    setMode("GUIDE");
  });

  $("menu-btn-sfx").addEventListener("click", toggleSfx);
  $("menu-btn-music").addEventListener("click", toggleMusic);
  $("btn-sfx").addEventListener("click", toggleSfx);
  $("btn-music").addEventListener("click", toggleMusic);

  $("btn-levels-back").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    refreshMenuStats();
    setMode("MENU");
  });

  $("btn-unlock-all").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    saveData.unlockAll = !saveData.unlockAll;
    window.CobaltStorage.save(saveData);
    renderLevelsGrid();
  });

  $("btn-reset-progress").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    saveData = window.CobaltStorage.reset();
    window.CobaltAudio.setSettings(saveData.sfxEnabled, saveData.musicEnabled);
    renderLevelsGrid();
    refreshMenuStats();
  });

  $("btn-guide-back").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    refreshMenuStats();
    setMode("MENU");
  });

  $("btn-pause").addEventListener("click", () => {
    if (mode === "PLAYING" && state) {
      window.CobaltAudio.sfxPauseOpen();
      $("pause-phase-label").textContent = `Phase ${state.phase.id} – ${state.phase.name}`;
      setMode("PAUSED");
    } else if (mode === "PAUSED") {
      window.CobaltAudio.sfxClick();
      setMode("PLAYING");
    }
  });

  $("btn-restart").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    transitionToPhase(currentPhaseNum);
  });

  $("btn-resume").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    setMode("PLAYING");
  });

  $("btn-pause-restart").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    transitionToPhase(currentPhaseNum);
  });

  $("btn-pause-levels").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    renderLevelsGrid();
    setMode("LEVELS");
  });

  $("btn-pause-menu").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    refreshMenuStats();
    setMode("MENU");
  });

  $("btn-next-phase").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    transitionToPhase(Math.min(20, currentPhaseNum + 1));
  });

  $("btn-victory-replay").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    transitionToPhase(currentPhaseNum);
  });

  $("btn-victory-levels").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    renderLevelsGrid();
    setMode("LEVELS");
  });

  $("btn-grand-play-again").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    transitionToPhase(1);
  });

  $("btn-grand-levels").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    renderLevelsGrid();
    setMode("LEVELS");
  });

  $("btn-grand-menu").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    refreshMenuStats();
    setMode("MENU");
  });

  $("btn-go-retry").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    transitionToPhase(currentPhaseNum);
  });

  $("btn-go-levels").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    renderLevelsGrid();
    setMode("LEVELS");
  });

  $("btn-go-menu").addEventListener("click", () => {
    window.CobaltAudio.sfxClick();
    refreshMenuStats();
    setMode("MENU");
  });

  // Control bar buttons
  $("btn-bumper-mode").addEventListener("click", () => {
    if (!state) return;
    placeBumperMode = !placeBumperMode;
    if (!placeBumperMode) state.bumperPreview.visible = false;
    window.CobaltAudio.sfxClick();
    syncControlBar();
  });

  $("btn-rotate-left").addEventListener("click", () => rotateActiveBumperOrDefault(-15));
  $("btn-rotate-right").addEventListener("click", () => rotateActiveBumperOrDefault(15));

  $("btn-clear-bumpers").addEventListener("click", () => {
    if (!state || mode !== "PLAYING") return;
    if (!state.wheel.docked) {
      showToast("DOCK ON PERIMETER TO RECALL BUMPERS", "warn", 1.5);
      return;
    }
    const portableCount = state.bumpers.filter(b => b.portable).length;
    if (portableCount > 0) {
      state.bumpers = state.bumpers.filter(b => !b.portable);
      state.portableLeft += portableCount;
      window.CobaltAudio.sfxRotateBumper();
      updateTrajectoryPreview();
      syncControlBar();
      showToast("PORTABLE BUMPERS RECALLED", "info", 1.4);
    }
  });

  $("btn-abort-trail").addEventListener("click", () => {
    if (!state || mode !== "PLAYING" || state.wheel.docked) return;
    window.CobaltGrid.clearTrail(state.grid);
    window.CobaltAudio.sfxError();
    dockWheelAt(state.wheel.lastDockX, state.wheel.lastDockY);
    showToast("TRAIL ABORTED — RE-DOCKED ON PERIMETER", "warn", 1.6);
  });

  // Mobile Touch Control Wiring
  document.querySelectorAll(".m-btn[data-dir]").forEach(btn => {
    const dir = btn.getAttribute("data-dir");
    const start = e => { e.preventDefault(); mobileMoveDir = dir; };
    const stop = e => { e.preventDefault(); if (mobileMoveDir === dir) mobileMoveDir = null; };
    btn.addEventListener("touchstart", start, { passive: false });
    btn.addEventListener("touchend", stop, { passive: false });
    btn.addEventListener("touchcancel", stop, { passive: false });
    btn.addEventListener("mousedown", () => { mobileMoveDir = dir; });
    btn.addEventListener("mouseup", () => { if (mobileMoveDir === dir) mobileMoveDir = null; });
    btn.addEventListener("mouseleave", () => { if (mobileMoveDir === dir) mobileMoveDir = null; });
  });

  const bindHold = (el, val) => {
    el.addEventListener("touchstart", e => { e.preventDefault(); mobileAimDelta = val; }, { passive: false });
    el.addEventListener("touchend", e => { e.preventDefault(); mobileAimDelta = 0; }, { passive: false });
    el.addEventListener("mousedown", () => { mobileAimDelta = val; });
    el.addEventListener("mouseup", () => { mobileAimDelta = 0; });
    el.addEventListener("mouseleave", () => { mobileAimDelta = 0; });
  };
  bindHold($("btn-mobile-aim-left"), -1);
  bindHold($("btn-mobile-aim-right"), 1);

  $("btn-mobile-launch").addEventListener("click", () => {
    window.CobaltAudio.ensureContext();
    launchWheel();
  });

  // Main Animation Loop
  let lastTs = performance.now();
  function loop(ts) {
    const rawDt = (ts - lastTs) / 1000;
    lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const time = ts / 1000;

    renderBackground(time);
    window.CobaltRenderer.updateAmbient(dt);

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) {
        toastEl.classList.add("hidden");
      }
    }

    if (mode === "PLAYING") {
      updatePlaying(dt);
    } else if (state && ["VICTORY", "GRAND_VICTORY"].includes(mode)) {
      if (state.victoryFlash > 0) state.victoryFlash = Math.max(0, state.victoryFlash - dt * 1.4);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 24);
      if (mode === "GRAND_VICTORY") {
        state._grandSparkTimer = (state._grandSparkTimer || 0) - dt;
        if (state._grandSparkTimer <= 0) {
          state._grandSparkTimer = 0.55;
          const sx = 120 + Math.random() * (WIDTH - 240);
          const sy = 90 + Math.random() * (HEIGHT - 220);
          spawnParticles(sx, sy, Math.random() < 0.5 ? "#ffd447" : "#00f0ff", 14, 150);
        }
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.age += dt;
        if (pt.age >= pt.life) state.particles.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pop = state.popups[i];
        pop.y += pop.vy * dt;
        pop.age += dt;
        if (pop.age >= pop.life) state.popups.splice(i, 1);
      }
    }

    if (state && ["PLAYING", "PAUSED", "VICTORY", "GRAND_VICTORY", "GAMEOVER"].includes(mode)) {
      window.CobaltRenderer.render(ctx, state, time);
    }

    requestAnimationFrame(loop);
  }

  refreshMenuStats();
  setMode("MENU");
  requestAnimationFrame(loop);
})();
