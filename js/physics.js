window.CobaltPhysics = (() => {
  const WIDTH = 800;
  const HEIGHT = 520;
  const BUMPER_HALF_THICK = 5;

  function getBumperEndpoints(bumper) {
    const rad = (bumper.angle * Math.PI) / 180;
    const half = bumper.len * 0.5;
    // Negative sin so 45 deg visually tilts up-right (/)
    const dx = Math.cos(rad) * half;
    const dy = -Math.sin(rad) * half;
    return {
      ax: bumper.x - dx,
      ay: bumper.y - dy,
      bx: bumper.x + dx,
      by: bumper.y + dy
    };
  }

  function closestPointOnSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-6) return { x: ax, y: ay, t: 0 };
    let t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return {
      x: ax + t * abx,
      y: ay + t * aby,
      t
    };
  }

  function pointToSegmentDist(px, py, ax, ay, bx, by) {
    const c = closestPointOnSegment(px, py, ax, ay, bx, by);
    return Math.hypot(px - c.x, py - c.y);
  }

  function reflect(vx, vy, nx, ny) {
    const dot = vx * nx + vy * ny;
    return {
      vx: vx - 2 * dot * nx,
      vy: vy - 2 * dot * ny
    };
  }

  // Resolves wheel circle against a capsule bumper; returns contact info or null
  function resolveWheelBumper(wheel, bumper) {
    const { ax, ay, bx, by } = getBumperEndpoints(bumper);
    const closest = closestPointOnSegment(wheel.x, wheel.y, ax, ay, bx, by);
    const dx = wheel.x - closest.x;
    const dy = wheel.y - closest.y;
    const dist = Math.hypot(dx, dy);
    const minDist = wheel.r + BUMPER_HALF_THICK;

    if (dist < minDist && dist > 1e-6) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = wheel.vx * nx + wheel.vy * ny;
      // Push outside capsule
      wheel.x = closest.x + nx * (minDist + 0.4);
      wheel.y = closest.y + ny * (minDist + 0.4);
      if (dot < 0) {
        const ref = reflect(wheel.vx, wheel.vy, nx, ny);
        wheel.vx = ref.vx;
        wheel.vy = ref.vy;
        return { x: closest.x, y: closest.y, nx, ny };
      }
    }
    return null;
  }

  // Resolves wheel circle against rectangular structural wall {x, y, w, h}
  function resolveWheelRect(wheel, rect) {
    const cx = Math.max(rect.x, Math.min(wheel.x, rect.x + rect.w));
    const cy = Math.max(rect.y, Math.min(wheel.y, rect.y + rect.h));
    const dx = wheel.x - cx;
    const dy = wheel.y - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq < wheel.r * wheel.r) {
      let nx = 0;
      let ny = 0;
      let dist = Math.sqrt(distSq);

      if (dist > 1e-5) {
        nx = dx / dist;
        ny = dy / dist;
        wheel.x = cx + nx * (wheel.r + 0.4);
        wheel.y = cy + ny * (wheel.r + 0.4);
      } else {
        // Center fell inside rect; push out along shallowest axis
        const left = wheel.x - rect.x;
        const right = rect.x + rect.w - wheel.x;
        const top = wheel.y - rect.y;
        const bottom = rect.y + rect.h - wheel.y;
        const m = Math.min(left, right, top, bottom);
        if (m === left) { nx = -1; wheel.x = rect.x - wheel.r - 0.4; }
        else if (m === right) { nx = 1; wheel.x = rect.x + rect.w + wheel.r + 0.4; }
        else if (m === top) { ny = -1; wheel.y = rect.y - wheel.r - 0.4; }
        else { ny = 1; wheel.y = rect.y + rect.h + wheel.r + 0.4; }
      }

      const dot = wheel.vx * nx + wheel.vy * ny;
      if (dot < 0) {
        const ref = reflect(wheel.vx, wheel.vy, nx, ny);
        wheel.vx = ref.vx;
        wheel.vy = ref.vy;
        return { x: cx, y: cy, nx, ny };
      }
    }
    return null;
  }

  // Simulates forward trajectory for aiming sightline preview
  function computeTrajectoryPreview(startX, startY, dirX, dirY, radius, bumpers, wallRects, maxBounces = 3) {
    const points = [{ x: startX, y: startY }];
    const bouncePoints = [];
    const sim = {
      x: startX,
      y: startY,
      vx: dirX,
      vy: dirY,
      r: radius
    };
    const stepSize = 3;
    const maxSteps = 450;
    let bounces = 0;
    let leftMargin = false;

    for (let i = 0; i < maxSteps; i++) {
      sim.x += sim.vx * stepSize;
      sim.y += sim.vy * stepSize;

      if (!leftMargin && Math.hypot(sim.x - startX, sim.y - startY) > 16) {
        leftMargin = true;
      }

      if (leftMargin && (sim.x <= radius || sim.x >= WIDTH - radius || sim.y <= radius || sim.y >= HEIGHT - radius)) {
        points.push({
          x: Math.max(radius, Math.min(WIDTH - radius, sim.x)),
          y: Math.max(radius, Math.min(HEIGHT - radius, sim.y))
        });
        break;
      }

      for (let b = 0; b < bumpers.length; b++) {
        const hit = resolveWheelBumper(sim, bumpers[b]);
        if (hit) {
          points.push({ x: sim.x, y: sim.y });
          bouncePoints.push({ x: hit.x, y: hit.y });
          bounces++;
          if (bounces > maxBounces) {
            return { points, bouncePoints };
          }
          break;
        }
      }

      for (let w = 0; w < wallRects.length; w++) {
        const hit = resolveWheelRect(sim, wallRects[w]);
        if (hit) {
          points.push({ x: sim.x, y: sim.y });
          bouncePoints.push({ x: hit.x, y: hit.y });
          bounces++;
          if (bounces > maxBounces) {
            return { points, bouncePoints };
          }
          break;
        }
      }
    }

    points.push({ x: sim.x, y: sim.y });
    return { points, bouncePoints };
  }

  return {
    WIDTH,
    HEIGHT,
    BUMPER_HALF_THICK,
    getBumperEndpoints,
    closestPointOnSegment,
    pointToSegmentDist,
    reflect,
    resolveWheelBumper,
    resolveWheelRect,
    computeTrajectoryPreview
  };
})();
