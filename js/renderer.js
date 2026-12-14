window.CobaltRenderer = (() => {
  const { WIDTH, HEIGHT } = window.CobaltPhysics;
  const { COLS, ROWS, CELL, EMPTY, CAPTURED, OBSTACLE, TRAIL } = window.CobaltGrid;

  // Ambient floating magnetic ore particles inside the mine
  const ambientDust = Array.from({ length: 48 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    vx: (Math.random() - 0.5) * 10,
    vy: -5 - Math.random() * 11,
    r: 1 + Math.random() * 2.0,
    phase: Math.random() * Math.PI * 2
  }));

  // Deeper, slower-drifting background cavern micro-orbs for subtle depth
  const bgDrifters = Array.from({ length: 24 }, (_, i) => ({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    vx: (Math.random() - 0.5) * 4,
    vy: -2.5 - Math.random() * 4.5,
    r: 2.8 + Math.random() * 4.2,
    phase: Math.random() * Math.PI * 2,
    hue: i % 4 === 0 ? "120, 140, 255" : "0, 210, 255"
  }));

  function updateAmbient(dt) {
    for (const p of ambientDust) {
      p.x += (p.vx + Math.sin(p.phase * 0.65) * 4.5) * dt;
      p.y += p.vy * dt;
      p.phase += dt * 1.9;
      if (p.y < -6) { p.y = HEIGHT + 6; p.x = Math.random() * WIDTH; }
      if (p.x < -6) p.x = WIDTH + 6;
      if (p.x > WIDTH + 6) p.x = -6;
    }
    for (const d of bgDrifters) {
      d.x += (d.vx + Math.cos(d.phase * 0.5) * 2.5) * dt;
      d.y += d.vy * dt;
      d.phase += dt * 1.1;
      if (d.y < -12) { d.y = HEIGHT + 12; d.x = Math.random() * WIDTH; }
      if (d.x < -12) d.x = WIDTH + 12;
      if (d.x > WIDTH + 12) d.x = -12;
    }
  }

  function render(ctx, state, time) {
    ctx.save();

    // Camera shake on tremor / collision
    if (state.shake > 0.2) {
      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;
      ctx.translate(sx, sy);
    }

    // 1. Deep underground mine cavern backdrop (clean high-contrast obsidian-cobalt)
    const bgGrad = ctx.createRadialGradient(WIDTH * 0.5, HEIGHT * 0.45, 40, WIDTH * 0.5, HEIGHT * 0.5, WIDTH * 0.72);
    bgGrad.addColorStop(0, "#081326");
    bgGrad.addColorStop(0.65, "#030814");
    bgGrad.addColorStop(1, "#010308");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle deep-mine industrial strata ribs
    ctx.strokeStyle = "rgba(29, 111, 255, 0.04)";
    ctx.lineWidth = 2;
    for (let x = -80; x < WIDTH + 120; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 90, HEIGHT);
      ctx.stroke();
    }

    // 2. Cobalt Alloy Planimeter Grid lines
    ctx.lineWidth = 1;
    for (let c = 0; c <= COLS; c++) {
      const x = c * CELL;
      ctx.strokeStyle = c % 5 === 0 ? "rgba(0, 240, 255, 0.16)" : "rgba(29, 111, 255, 0.08)";
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let r = 0; r <= ROWS; r++) {
      const y = r * CELL;
      ctx.strokeStyle = r % 5 === 0 ? "rgba(0, 240, 255, 0.16)" : "rgba(29, 111, 255, 0.08)";
      ctx.beginPath();
      ctx.lineTo(0, y);
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    // 3. Slow-drifting deep cavern background particles
    for (const d of bgDrifters) {
      const alpha = 0.05 + 0.045 * Math.sin(d.phase);
      ctx.fillStyle = `rgba(${d.hue}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ambient magnetic ore dust motes
    for (const p of ambientDust) {
      const alpha = 0.18 + 0.22 * Math.sin(p.phase);
      ctx.fillStyle = `rgba(0, 240, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Captured Cobalt Alloy Territory + Structural Obstacles
    const grid = state.grid;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const val = grid.cells[r * COLS + c];
        const x = c * CELL;
        const y = r * CELL;

        if (val === CAPTURED) {
          ctx.fillStyle = "rgba(18, 102, 224, 0.36)";
          ctx.fillRect(x, y, CELL, CELL);
          ctx.strokeStyle = "rgba(0, 240, 255, 0.22)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
        } else if (val === OBSTACLE) {
          // Industrial metallic mining pillar
          const pGrad = ctx.createLinearGradient(x, y, x + CELL, y + CELL);
          pGrad.addColorStop(0, "#2f4368");
          pGrad.addColorStop(1, "#162238");
          ctx.fillStyle = pGrad;
          ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
          ctx.strokeStyle = "#5d82ba";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3);
          ctx.fillStyle = "rgba(0, 240, 255, 0.35)";
          ctx.fillRect(x + 4, y + 4, 3, 3);
        }
      }
    }

    // Capture crystallization flash animation
    for (const f of grid.capturedFlash) {
      const alpha = Math.max(0, 1 - f.age / 0.55) * 0.7;
      ctx.fillStyle = `rgba(110, 250, 255, ${alpha.toFixed(3)})`;
      ctx.fillRect(f.col * CELL, f.row * CELL, CELL, CELL);
    }

    // 5. Active Unclosed Boundary Trail
    if (grid.trailCells.length > 0) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = "#00f0ff";
      ctx.shadowBlur = 12;

      // Highlight trail cells subtly
      ctx.fillStyle = "rgba(0, 240, 255, 0.14)";
      for (const t of grid.trailCells) {
        ctx.fillRect(t.col * CELL + 2, t.row * CELL + 2, CELL - 4, CELL - 4);
      }

      // Draw continuous neon energy tether through trail centers
      ctx.strokeStyle = "#5cf7ff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      grid.trailCells.forEach((t, i) => {
        const cx = t.col * CELL + CELL * 0.5;
        const cy = t.row * CELL + CELL * 0.5;
        if (i === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.lineTo(state.wheel.x, state.wheel.y);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Magnetic Waves (Telegraphed + Active)
    for (const w of state.activeWaves) {
      ctx.save();
      if (w.state === "WARN") {
        const pulse = 0.25 + 0.2 * Math.sin(time * 16);
        ctx.fillStyle = `rgba(255, 170, 43, ${pulse})`;
        if (w.axis === "H") {
          ctx.fillRect(0, w.pos - w.thickness * 0.5, WIDTH, w.thickness);
          ctx.strokeStyle = "#ffaa2b";
          ctx.setLineDash([8, 6]);
          ctx.strokeRect(0, w.pos - w.thickness * 0.5, WIDTH, w.thickness);
        } else {
          ctx.fillRect(w.pos - w.thickness * 0.5, 0, w.thickness, HEIGHT);
          ctx.strokeStyle = "#ffaa2b";
          ctx.setLineDash([8, 6]);
          ctx.strokeRect(w.pos - w.thickness * 0.5, 0, w.thickness, HEIGHT);
        }
      } else {
        ctx.shadowColor = "#ff3864";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "rgba(255, 56, 100, 0.42)";
        if (w.axis === "H") {
          ctx.fillRect(0, w.pos - w.thickness * 0.5, WIDTH, w.thickness);
          ctx.fillStyle = "rgba(255, 185, 210, 0.85)";
          ctx.fillRect(0, w.pos - 3, WIDTH, 6);
        } else {
          ctx.fillRect(w.pos - w.thickness * 0.5, 0, w.thickness, HEIGHT);
          ctx.fillStyle = "rgba(255, 185, 210, 0.85)";
          ctx.fillRect(w.pos - 3, 0, 6, HEIGHT);
        }
      }
      ctx.restore();
    }

    // 7. Magnetic Ore Tremor Rings (Telegraphed + Active)
    for (const tr of state.activeTremors) {
      ctx.save();
      if (tr.state === "WARN") {
        const progress = 1 - tr.timer / tr.warnTime;
        const pulse = 0.3 + 0.25 * Math.sin(time * 18);
        ctx.fillStyle = `rgba(255, 170, 43, ${(pulse * 0.35).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#ffaa2b";
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.radius, 0, Math.PI * 2);
        ctx.stroke();

        // Shrinking timing ring inside
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(255, 220, 120, 0.85)";
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, Math.max(4, tr.radius * (1 - progress)), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const fade = Math.max(0.2, tr.timer / tr.activeTime);
        ctx.shadowColor = "#ff3864";
        ctx.shadowBlur = 22;
        const tGrad = ctx.createRadialGradient(tr.x, tr.y, 4, tr.x, tr.y, tr.radius);
        tGrad.addColorStop(0, `rgba(255, 150, 185, ${(0.75 * fade).toFixed(2)})`);
        tGrad.addColorStop(0.65, `rgba(255, 56, 100, ${(0.45 * fade).toFixed(2)})`);
        tGrad.addColorStop(1, "rgba(255, 56, 100, 0)");
        ctx.fillStyle = tGrad;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 85, 130, ${fade.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 8. Static Charged Cobalt Ore Crystals
    for (const so of state.staticOres) {
      const cx = so.col * CELL + CELL * 0.5;
      const cy = so.row * CELL + CELL * 0.5;
      const distToWheel = Math.hypot(state.wheel.x - cx, state.wheel.y - cy);
      const prox = Math.max(0, 1 - distToWheel / 130);

      ctx.save();
      ctx.translate(cx, cy);
      if (so.harvested) {
        if (so.harvestAnim > 0) {
          ctx.save();
          ctx.strokeStyle = `rgba(255, 212, 71, ${(so.harvestAnim * 0.85).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 10 + (1 - so.harvestAnim) * 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (prox > 0.05 || so.harvestAnim > 0) {
          ctx.shadowColor = so.harvestAnim > 0 ? "#ffd447" : "#00f0ff";
          ctx.shadowBlur = 6 + prox * 12 + (so.harvestAnim || 0) * 14;
        }
        const popScale = so.harvestAnim > 0 ? 1 + so.harvestAnim * 0.45 : 1 + 0.08 * Math.sin(time * 3.8 + so.col);
        ctx.scale(popScale, popScale);
        ctx.rotate(time * 0.6);
        ctx.fillStyle = `rgba(0, 240, 255, ${(0.65 + prox * 0.25).toFixed(2)})`;
        ctx.strokeStyle = so.harvestAnim > 0 ? "#ffe58f" : "#9cfaff";
        ctx.lineWidth = 1.5;
        drawCrystal(ctx, 8);
      } else {
        const pulse = 1 + 0.14 * Math.sin(time * 4.2 + so.col * 0.9 + so.row * 0.6);
        const bobY = Math.sin(time * 2.6 + so.col * 0.8 + so.row * 0.5) * 1.6;
        ctx.translate(0, bobY);
        ctx.shadowColor = prox > 0.25 ? "#ff77aa" : "#ff3864";
        ctx.shadowBlur = 12 + prox * 16;
        ctx.fillStyle = `rgba(255, 80, 130, ${(0.18 + prox * 0.24).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, (14 + prox * 4) * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(time * 0.95 + Math.sin(time * 1.4 + so.col) * 0.18 + so.row);
        ctx.fillStyle = prox > 0.4 ? "#d45bff" : "#b829ff";
        ctx.strokeStyle = prox > 0.4 ? "#ff9ec2" : "#ff6896";
        ctx.lineWidth = 2;
        drawCrystal(ctx, 10);
      }
      ctx.restore();
    }

    // 9. Moving Magnetic Ore Spheres
    state.movingOres.forEach((mo, idx) => {
      if (mo.neutralized) return;
      const phase = idx * 1.85 + mo.r * 0.3;
      const breathe = 1 + 0.05 * Math.sin(time * 3.4 + phase);
      ctx.save();
      ctx.translate(mo.x, mo.y);

      // Subtle ground shadow beneath moving ore
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.beginPath();
      ctx.ellipse(0, mo.r * 0.78, mo.r * 0.92, mo.r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = "#ff3864";
      ctx.shadowBlur = 14 + 4 * Math.sin(time * 3.4 + phase);

      // Dual desynchronized magnetic orbit rings for organic motion
      ctx.strokeStyle = "rgba(255, 110, 160, 0.68)";
      ctx.lineWidth = 1.5;
      ctx.save();
      ctx.rotate(time * 2.4 + phase);
      ctx.beginPath();
      ctx.ellipse(0, 0, (mo.r + 5) * breathe, Math.max(4, (mo.r - 2) * breathe), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = "rgba(184, 41, 255, 0.45)";
      ctx.lineWidth = 1.1;
      ctx.save();
      ctx.rotate(-time * 1.7 + phase * 0.7);
      ctx.beginPath();
      ctx.ellipse(0, 0, (mo.r + 4) * breathe, Math.max(3, (mo.r - 4) * breathe), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const rVis = mo.r * breathe;
      const oGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, rVis);
      oGrad.addColorStop(0, "#ffd4e5");
      oGrad.addColorStop(0.5, "#ff3864");
      oGrad.addColorStop(1, "#6b0830");
      ctx.fillStyle = oGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rVis, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 10. Boss Core (Phase 20)
    if (state.bossCore) {
      const bc = state.bossCore;
      const coreBreath = 1 + 0.045 * Math.sin(time * 2.8);
      ctx.save();
      ctx.translate(bc.x, bc.y);
      ctx.shadowColor = "#ff3864";
      ctx.shadowBlur = 22 + 5 * Math.sin(time * 2.8);

      // Outer rotating shield rings
      ctx.strokeStyle = "#ffaa2b";
      ctx.lineWidth = 3;
      ctx.save();
      ctx.rotate(time * 1.4 + Math.sin(time * 0.9) * 0.2);
      ctx.setLineDash([14, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, (bc.r + 10) * coreBreath, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = "#00f0ff";
      ctx.lineWidth = 2;
      ctx.save();
      ctx.rotate(-time * 2.1);
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, bc.r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const coreGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, bc.r * coreBreath);
      coreGrad.addColorStop(0, "#ffffff");
      coreGrad.addColorStop(0.35, "#ff5588");
      coreGrad.addColorStop(1, "#45062b");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, (bc.r - 2) * coreBreath, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 11. Angled Bumper Walls
    for (const b of state.bumpers) {
      drawBumper(ctx, b, b === state.hoveredBumper, false, true, time);
    }

    // Ghost preview for portable bumper placement
    if (state.bumperPreview && state.bumperPreview.visible) {
      drawBumper(ctx, state.bumperPreview, false, true, state.bumperPreview.valid);
    }

    // 12. Predictive Rebound Trajectory Sightline (when docked)
    if (state.wheel.docked && state.trajectoryPreview) {
      const { points, bouncePoints } = state.trajectoryPreview;
      ctx.save();
      ctx.strokeStyle = "rgba(0, 240, 255, 0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -time * 40;
      ctx.beginPath();
      points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      ctx.setLineDash([]);
      for (const bp of bouncePoints) {
        ctx.fillStyle = "#ffd447";
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 13. Boundary Wheel
    drawWheel(ctx, state.wheel, time);

    // 14. Spark, Sparkle & Capture Particles
    for (const p of state.particles) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      if (p.sparkle) {
        const twinkle = 0.55 + 0.45 * Math.sin(p.age * 24);
        const s = p.r * twinkle * (1 - (p.age / p.life) * 0.4);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot || 0) + p.age * (p.rotSpeed || 4));
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.28, -s * 0.28);
        ctx.lineTo(s, 0);
        ctx.lineTo(s * 0.28, s * 0.28);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.28, s * 0.28);
        ctx.lineTo(-s, 0);
        ctx.lineTo(-s * 0.28, -s * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 14b. Brief obstacle collision impact rings
    if (state.impactRings) {
      for (const ir of state.impactRings) {
        const t = ir.age / ir.life;
        const alpha = Math.max(0, 1 - t);
        const radius = ir.r + (ir.maxR - ir.r) * t;
        ctx.save();
        ctx.strokeStyle = ir.color || "#9ec8ff";
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = 2.2 * (1 - t * 0.5);
        ctx.beginPath();
        ctx.arc(ir.x, ir.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 15. Floating Score / Status Popups
    ctx.font = "bold 14px Consolas, monospace";
    ctx.textAlign = "center";
    for (const pop of state.popups) {
      const alpha = Math.max(0, 1 - pop.age / pop.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pop.color || "#00f0ff";
      ctx.shadowColor = "rgba(0,0,0,0.9)";
      ctx.shadowBlur = 4;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    // Celebratory level-complete radial glow & expanding ring
    if (state.victoryFlash > 0) {
      ctx.save();
      const vGrad = ctx.createRadialGradient(
        WIDTH * 0.5, HEIGHT * 0.5, 30,
        WIDTH * 0.5, HEIGHT * 0.5, WIDTH * 0.65
      );
      vGrad.addColorStop(0, `rgba(255, 212, 71, ${(state.victoryFlash * 0.16).toFixed(3)})`);
      vGrad.addColorStop(1, `rgba(0, 240, 255, ${(state.victoryFlash * 0.24).toFixed(3)})`);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      ctx.strokeStyle = `rgba(255, 212, 71, ${(state.victoryFlash * 0.85).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(WIDTH * 0.5, HEIGHT * 0.5, 36 + (1 - state.victoryFlash) * 260, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 16. Outer Cobalt Alloy Perimeter Rail Frame
    ctx.strokeStyle = state.damageFlash > 0.2 ? "#ff3864" : "#00f0ff";
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, WIDTH - 3, HEIGHT - 3);

    // Damage impact shockwave & crimson edge vignette flash
    if (state.damageFlash > 0) {
      ctx.save();
      const vig = ctx.createRadialGradient(
        WIDTH * 0.5, HEIGHT * 0.5, WIDTH * 0.22,
        WIDTH * 0.5, HEIGHT * 0.5, WIDTH * 0.68
      );
      vig.addColorStop(0, "rgba(255, 56, 100, 0)");
      vig.addColorStop(1, `rgba(255, 56, 100, ${(state.damageFlash * 0.34).toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      if (state.damagePos) {
        ctx.strokeStyle = `rgba(255, 92, 130, ${(state.damageFlash * 0.85).toFixed(3)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(state.damagePos.x, state.damagePos.y, 12 + (1 - state.damageFlash) * 46, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Corner industrial anchors
    const corners = [[6, 6], [WIDTH - 6, 6], [6, HEIGHT - 6], [WIDTH - 6, HEIGHT - 6]];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = "#8ceeff";
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawCrystal(ctx, size) {
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.75, -size * 0.2);
    ctx.lineTo(size * 0.55, size * 0.85);
    ctx.lineTo(-size * 0.55, size * 0.85);
    ctx.lineTo(-size * 0.75, -size * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawBumper(ctx, bumper, isHovered, isGhost, isValid = true, time = 0) {
    const { ax, ay, bx, by } = window.CobaltPhysics.getBumperEndpoints(bumper);
    ctx.save();
    ctx.lineCap = "round";

    if (isGhost) {
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = isValid ? "#00f0ff" : "#ff3864";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const flash = bumper.flash > 0;
    const isPortable = bumper.portable;
    const pulse = (isPortable || bumper.rotatable) ? (0.5 + 0.5 * Math.sin(time * 4.2 + bumper.x * 0.02)) : 0;
    const baseColor = flash
      ? "#ffffff"
      : isPortable
        ? "#00f0ff"
        : bumper.rotatable
          ? "#ffd447"
          : "#4d94ff";

    ctx.shadowColor = baseColor;
    ctx.shadowBlur = flash ? 22 : isHovered ? 16 : 10 + pulse * 6;

    // Outer neon bumper bar
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Inner metallic core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = flash ? "#c9ffff" : "#0b1a36";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Subtle pulsing power-up halo around portable bumper hub
    if (isPortable) {
      ctx.strokeStyle = `rgba(0, 240, 255, ${(0.25 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, 7 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center hub marker (shows portable or rotatable pivot)
    ctx.fillStyle = isPortable ? "#00f0ff" : bumper.rotatable ? "#ffd447" : "#89b8ff";
    ctx.beginPath();
    ctx.arc(bumper.x, bumper.y, (isHovered ? 5.5 : 4) + pulse * 0.8, 0, Math.PI * 2);
    ctx.fill();

    // End caps
    ctx.fillStyle = "#e6f7ff";
    ctx.beginPath();
    ctx.arc(ax, ay, 2.5, 0, Math.PI * 2);
    ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawWheel(ctx, wheel, time) {
    const runWeight = Math.max(0, Math.min(1, wheel.moveBlend || 0));
    const idleWeight = 1 - runWeight;
    const breathPhase = Math.sin(time * 3.2);
    const breathScale = 1 + idleWeight * 0.045 * breathPhase;
    const breathY = idleWeight * Math.sin(time * 2.4) * 1.1;

    ctx.save();
    ctx.translate(wheel.x, wheel.y);

    // Subtle ground shadow beneath the Boundary Wheel (softly reacts to breathing float)
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, wheel.r * 0.78, wheel.r * (0.95 - idleWeight * 0.04 * breathPhase), wheel.r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, breathY);
    ctx.scale(breathScale, breathScale);

    // Invulnerability blink
    if (wheel.invuln > 0 && Math.floor(time * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Brief white-cyan rim flash on obstacle collision
    if (wheel.impactFlash > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(wheel.impactFlash * 0.9).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, wheel.r + 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Outer glow halo smoothly blended between idle and running
    ctx.shadowColor = runWeight > 0.5 ? "#45c4ff" : "#00f0ff";
    ctx.shadowBlur = 16 + runWeight * 7;

    // Docked idle animation: breathing halo + rotating orbital shield arcs (fades smoothly into running)
    if (idleWeight > 0.02) {
      const breath = 0.5 + 0.5 * Math.sin(time * 3.6);
      const idleRadius = wheel.r + 5 + breath * 2.2;

      ctx.strokeStyle = `rgba(0, 240, 255, ${((0.35 + breath * 0.3) * idleWeight).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, idleRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.rotate(time * 1.6);
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = `rgba(140, 248, 255, ${((0.45 + breath * 0.35) * idleWeight).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, idleRadius + 3.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Running speed-aura ring (fades smoothly in when moving)
    if (runWeight > 0.02) {
      ctx.save();
      ctx.rotate(-time * 4.5);
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = `rgba(92, 247, 255, ${(0.5 * runWeight).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, wheel.r + 3.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle start-movement ripple ring
    if (wheel.movePulse > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(110, 250, 255, ${(wheel.movePulse * 0.6).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, wheel.r + 4 + (1 - wheel.movePulse) * 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Gyroscopic spinning wheel tire
    const wGrad = ctx.createRadialGradient(-2, -2, 2, 0, 0, wheel.r);
    wGrad.addColorStop(0, "#ffffff");
    wGrad.addColorStop(0.45, "#00f0ff");
    wGrad.addColorStop(1, "#0d47a1");
    ctx.fillStyle = wGrad;
    ctx.beginPath();
    ctx.arc(0, 0, wheel.r, 0, Math.PI * 2);
    ctx.fill();

    // Rotating inner spokes (idle gyroscopic sway smoothly attenuates as wheel runs)
    ctx.shadowBlur = 0;
    const idleSway = idleWeight * Math.sin(time * 2.2) * 0.14;
    ctx.rotate(wheel.spin + idleSway);
    ctx.strokeStyle = "#041229";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (wheel.r - 1), Math.sin(a) * (wheel.r - 1));
      ctx.stroke();
    }

    const corePulse = wheel.docked ? 3 + Math.sin(time * 4) * 0.7 : 3;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, corePulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  return { updateAmbient, render };
})();
