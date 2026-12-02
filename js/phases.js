window.CobaltPhases = (() => {
  // Playfield: 800 x 520, Grid: 40 cols x 26 rows (20px cells)
  // Bumper angle is in degrees (0 = horizontal, 45 = diagonal /, 135 = diagonal \)
  const PHASES = [
    {
      id: 1,
      name: "Mine Awakening",
      desc: "Basic grid introduction. Simple boundary capture. Very slow movement.",
      ruleSummary: "Capture 35% territory • Aim & launch into the mine",
      speed: 135,
      targetMin: 35,
      targetMax: null,
      minRebounds: 0,
      timeLimit: 120,
      portableBumpers: 1,
      walls: [],
      bumpers: [
        { x: 400, y: 260, len: 100, angle: 45, rotatable: true }
      ],
      staticOres: [],
      movingOres: [],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 2,
      name: "First Rebound",
      desc: "Introduce angled bumper walls. Teach basic rebound mechanics.",
      ruleSummary: "Capture 40% • Requires 1+ bumper rebound per loop",
      speed: 155,
      targetMin: 40,
      targetMax: null,
      minRebounds: 1,
      timeLimit: 120,
      portableBumpers: 2,
      walls: [],
      bumpers: [
        { x: 280, y: 210, len: 110, angle: 45, rotatable: false },
        { x: 520, y: 310, len: 110, angle: 135, rotatable: true }
      ],
      staticOres: [],
      movingOres: [],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 3,
      name: "Cobalt Collection",
      desc: "Introduce cobalt ore obstacles. Capture the required territory.",
      ruleSummary: "Capture 45% • Avoid or enclose static Cobalt Ores • 1+ rebound",
      speed: 165,
      targetMin: 45,
      targetMax: null,
      minRebounds: 1,
      timeLimit: 120,
      portableBumpers: 2,
      walls: [],
      bumpers: [
        { x: 250, y: 260, len: 100, angle: 135, rotatable: true },
        { x: 550, y: 260, len: 100, angle: 45, rotatable: true }
      ],
      staticOres: [
        { col: 19, row: 7 },
        { col: 12, row: 18 },
        { col: 28, row: 18 }
      ],
      movingOres: [],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 4,
      name: "Magnetic Disturbance",
      desc: "Introduce slow magnetic tremors.",
      ruleSummary: "Capture 50% • Dodge telegraphed slow tremors • 1+ rebound",
      speed: 175,
      targetMin: 50,
      targetMax: null,
      minRebounds: 1,
      timeLimit: 120,
      portableBumpers: 2,
      walls: [],
      bumpers: [
        { x: 300, y: 170, len: 100, angle: 45, rotatable: false },
        { x: 500, y: 350, len: 100, angle: 45, rotatable: true }
      ],
      staticOres: [
        { col: 20, row: 13 },
        { col: 9, row: 9 }
      ],
      movingOres: [],
      tremor: { interval: 6.5, warnTime: 1.8, activeTime: 1.1, radius: 95, count: 1, chaotic: false },
      waves: null,
      bossCore: null
    },
    {
      id: 5,
      name: "Double Rebound",
      desc: "Two angled bumper walls. Require multiple direction changes.",
      ruleSummary: "Capture 50% • Requires 2+ bumper rebounds per loop",
      speed: 180,
      targetMin: 50,
      targetMax: null,
      minRebounds: 2,
      timeLimit: 130,
      portableBumpers: 2,
      walls: [],
      bumpers: [
        { x: 260, y: 180, len: 115, angle: 35, rotatable: false },
        { x: 540, y: 330, len: 115, angle: 145, rotatable: false }
      ],
      staticOres: [
        { col: 20, row: 6 },
        { col: 20, row: 20 }
      ],
      movingOres: [],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 6,
      name: "Narrow Passage",
      desc: "Introduce narrow grid pathways.",
      ruleSummary: "Capture 52% • Thread the mine shafts • 1+ rebound",
      speed: 185,
      targetMin: 52,
      targetMax: null,
      minRebounds: 1,
      timeLimit: 130,
      portableBumpers: 2,
      walls: [
        { col: 11, row: 5, w: 2, h: 10 },
        { col: 27, row: 11, w: 2, h: 10 },
        { col: 16, row: 12, w: 8, h: 2 }
      ],
      bumpers: [
        { x: 130, y: 370, len: 95, angle: 45, rotatable: true },
        { x: 670, y: 150, len: 95, angle: 45, rotatable: true },
        { x: 400, y: 120, len: 90, angle: 135, rotatable: false }
      ],
      staticOres: [
        { col: 6, row: 8 },
        { col: 33, row: 18 }
      ],
      movingOres: [],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 7,
      name: "Moving Ore",
      desc: "Add moving magnetic ore obstacles.",
      ruleSummary: "Capture 55% • Watch patrolling magnetic ores • 1+ rebound",
      speed: 190,
      targetMin: 55,
      targetMax: null,
      minRebounds: 1,
      timeLimit: 130,
      portableBumpers: 3,
      walls: [],
      bumpers: [
        { x: 240, y: 260, len: 100, angle: 130, rotatable: true },
        { x: 560, y: 260, len: 100, angle: 50, rotatable: true }
      ],
      staticOres: [],
      movingOres: [
        { x: 400, y: 150, vx: 85, vy: 55, r: 13 },
        { x: 400, y: 370, vx: -85, vy: 55, r: 13 }
      ],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 8,
      name: "Precision Capture",
      desc: "Require accurate territory capture.",
      ruleSummary: "PRECISION: Lock between 55% and 66% • Do not overshoot!",
      speed: 190,
      targetMin: 55,
      targetMax: 66,
      minRebounds: 1,
      timeLimit: 135,
      portableBumpers: 3,
      walls: [
        { col: 18, row: 11, w: 4, h: 4 }
      ],
      bumpers: [
        { x: 220, y: 170, len: 95, angle: 45, rotatable: true },
        { x: 580, y: 170, len: 95, angle: 135, rotatable: true },
        { x: 400, y: 400, len: 105, angle: 20, rotatable: false }
      ],
      staticOres: [
        { col: 9, row: 19 },
        { col: 30, row: 19 }
      ],
      movingOres: [],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 9,
      name: "Multiple Bumpers",
      desc: "Introduce different bumper angles.",
      ruleSummary: "Capture 58% • Master steep & shallow angles • 2+ rebounds",
      speed: 200,
      targetMin: 58,
      targetMax: null,
      minRebounds: 2,
      timeLimit: 135,
      portableBumpers: 3,
      walls: [],
      bumpers: [
        { x: 210, y: 150, len: 95, angle: 22.5, rotatable: false },
        { x: 590, y: 150, len: 95, angle: 157.5, rotatable: false },
        { x: 400, y: 270, len: 100, angle: 60, rotatable: true },
        { x: 260, y: 390, len: 95, angle: 120, rotatable: true },
        { x: 540, y: 390, len: 95, angle: 30, rotatable: false }
      ],
      staticOres: [
        { col: 20, row: 7 },
        { col: 10, row: 13 },
        { col: 30, row: 13 }
      ],
      movingOres: [],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 10,
      name: "Deep Mine Challenge",
      desc: "Combine previous mechanics. Introduce faster movement.",
      ruleSummary: "Capture 60% • Faster wheel + moving ore + tremors • 2+ rebounds",
      speed: 230,
      targetMin: 60,
      targetMax: null,
      minRebounds: 2,
      timeLimit: 135,
      portableBumpers: 3,
      walls: [
        { col: 12, row: 12, w: 2, h: 5 },
        { col: 26, row: 9, w: 2, h: 5 }
      ],
      bumpers: [
        { x: 180, y: 160, len: 95, angle: 45, rotatable: true },
        { x: 400, y: 260, len: 105, angle: 135, rotatable: false },
        { x: 620, y: 360, len: 95, angle: 45, rotatable: true }
      ],
      staticOres: [
        { col: 8, row: 20 },
        { col: 31, row: 6 }
      ],
      movingOres: [
        { x: 400, y: 130, vx: 105, vy: 65, r: 13 }
      ],
      tremor: { interval: 6.0, warnTime: 1.6, activeTime: 1.0, radius: 90, count: 1, chaotic: false },
      waves: null,
      bossCore: null
    },
    {
      id: 11,
      name: "Magnetic Waves",
      desc: "Add periodic magnetic disturbances.",
      ruleSummary: "Capture 60% • Cross sweeping magnetic waves safely • 2+ rebounds",
      speed: 225,
      targetMin: 60,
      targetMax: null,
      minRebounds: 2,
      timeLimit: 140,
      portableBumpers: 3,
      walls: [],
      bumpers: [
        { x: 240, y: 180, len: 100, angle: 35, rotatable: false },
        { x: 560, y: 180, len: 100, angle: 145, rotatable: false },
        { x: 400, y: 350, len: 110, angle: 45, rotatable: true }
      ],
      staticOres: [
        { col: 14, row: 16 },
        { col: 25, row: 16 }
      ],
      movingOres: [],
      tremor: null,
      waves: { interval: 5.5, warnTime: 1.5, speed: 240, thickness: 28 },
      bossCore: null
    },
    {
      id: 12,
      name: "Complex Grid",
      desc: "Introduce more complicated grid arrangements.",
      ruleSummary: "Capture 62% • Navigate multi-chamber cobalt architecture • 2+ rebounds",
      speed: 230,
      targetMin: 62,
      targetMax: null,
      minRebounds: 2,
      timeLimit: 145,
      portableBumpers: 3,
      walls: [
        { col: 8, row: 5, w: 6, h: 2 },
        { col: 26, row: 5, w: 6, h: 2 },
        { col: 8, row: 19, w: 6, h: 2 },
        { col: 26, row: 19, w: 6, h: 2 },
        { col: 19, row: 8, w: 2, h: 10 }
      ],
      bumpers: [
        { x: 160, y: 260, len: 90, angle: 45, rotatable: true },
        { x: 640, y: 260, len: 90, angle: 135, rotatable: true },
        { x: 400, y: 95, len: 90, angle: 15, rotatable: false },
        { x: 400, y: 425, len: 90, angle: 165, rotatable: false }
      ],
      staticOres: [
        { col: 13, row: 11 },
        { col: 26, row: 14 }
      ],
      movingOres: [
        { x: 260, y: 260, vx: 0, vy: 95, r: 12 }
      ],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 13,
      name: "Triple Rebound",
      desc: "Require three or more bumper interactions.",
      ruleSummary: "Capture 62% • Requires 3+ bumper rebounds per loop!",
      speed: 235,
      targetMin: 62,
      targetMax: null,
      minRebounds: 3,
      timeLimit: 150,
      portableBumpers: 3,
      walls: [],
      bumpers: [
        { x: 210, y: 150, len: 105, angle: 40, rotatable: false },
        { x: 590, y: 150, len: 105, angle: 140, rotatable: false },
        { x: 210, y: 370, len: 105, angle: 140, rotatable: true },
        { x: 590, y: 370, len: 105, angle: 40, rotatable: true }
      ],
      staticOres: [
        { col: 20, row: 13 }
      ],
      movingOres: [
        { x: 400, y: 150, vx: 110, vy: 0, r: 12 }
      ],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 14,
      name: "Ore Storm",
      desc: "Increase the frequency of magnetic disturbances.",
      ruleSummary: "Capture 65% • Rapid tremor storm + moving ores • 2+ rebounds",
      speed: 245,
      targetMin: 65,
      targetMax: null,
      minRebounds: 2,
      timeLimit: 145,
      portableBumpers: 3,
      walls: [
        { col: 19, row: 12, w: 2, h: 2 }
      ],
      bumpers: [
        { x: 240, y: 180, len: 95, angle: 50, rotatable: true },
        { x: 560, y: 180, len: 95, angle: 130, rotatable: true },
        { x: 240, y: 340, len: 95, angle: 130, rotatable: false },
        { x: 560, y: 340, len: 95, angle: 50, rotatable: false }
      ],
      staticOres: [
        { col: 7, row: 7 },
        { col: 32, row: 18 }
      ],
      movingOres: [
        { x: 300, y: 260, vx: 115, vy: 70, r: 13 },
        { x: 500, y: 260, vx: -115, vy: -70, r: 13 }
      ],
      tremor: { interval: 3.6, warnTime: 1.35, activeTime: 0.9, radius: 85, count: 2, chaotic: false },
      waves: null,
      bossCore: null
    },
    {
      id: 15,
      name: "Precision Master",
      desc: "Require higher territory capture accuracy.",
      ruleSummary: "HIGH PRECISION: Lock between 66% and 73% • 2+ rebounds",
      speed: 245,
      targetMin: 66,
      targetMax: 73,
      minRebounds: 2,
      timeLimit: 150,
      portableBumpers: 4,
      walls: [
        { col: 10, row: 11, w: 3, h: 4 },
        { col: 27, row: 11, w: 3, h: 4 }
      ],
      bumpers: [
        { x: 400, y: 160, len: 100, angle: 25, rotatable: true },
        { x: 400, y: 360, len: 100, angle: 155, rotatable: true },
        { x: 180, y: 260, len: 85, angle: 60, rotatable: false },
        { x: 620, y: 260, len: 85, angle: 120, rotatable: false }
      ],
      staticOres: [
        { col: 20, row: 5 },
        { col: 20, row: 20 }
      ],
      movingOres: [
        { x: 400, y: 260, vx: 110, vy: 75, r: 12 }
      ],
      tremor: { interval: 5.5, warnTime: 1.5, activeTime: 0.9, radius: 80, count: 1, chaotic: false },
      waves: null,
      bossCore: null
    },
    {
      id: 16,
      name: "Advanced Mine",
      desc: "Combine moving obstacles and complex bumper arrangements.",
      ruleSummary: "Capture 68% • 3 moving ores + interlocking bumpers • 2+ rebounds",
      speed: 255,
      targetMin: 68,
      targetMax: null,
      minRebounds: 2,
      timeLimit: 150,
      portableBumpers: 4,
      walls: [
        { col: 14, row: 6, w: 2, h: 6 },
        { col: 24, row: 14, w: 2, h: 6 }
      ],
      bumpers: [
        { x: 170, y: 160, len: 95, angle: 45, rotatable: false },
        { x: 630, y: 160, len: 95, angle: 135, rotatable: true },
        { x: 400, y: 260, len: 110, angle: 30, rotatable: true },
        { x: 170, y: 370, len: 95, angle: 135, rotatable: true },
        { x: 630, y: 370, len: 95, angle: 45, rotatable: false }
      ],
      staticOres: [
        { col: 8, row: 13 },
        { col: 31, row: 13 }
      ],
      movingOres: [
        { x: 260, y: 130, vx: 125, vy: 65, r: 13 },
        { x: 540, y: 390, vx: -125, vy: -65, r: 13 },
        { x: 400, y: 180, vx: 95, vy: -95, r: 12 }
      ],
      tremor: null,
      waves: null,
      bossCore: null
    },
    {
      id: 17,
      name: "Magnetic Chaos",
      desc: "Introduce unpredictable but fair magnetic disturbances.",
      ruleSummary: "Capture 68% • Chaotic telegraphed tremors & waves • 2+ rebounds",
      speed: 265,
      targetMin: 68,
      targetMax: null,
      minRebounds: 2,
      timeLimit: 150,
      portableBumpers: 4,
      walls: [
        { col: 18, row: 12, w: 4, h: 2 }
      ],
      bumpers: [
        { x: 220, y: 150, len: 95, angle: 30, rotatable: true },
        { x: 580, y: 150, len: 95, angle: 150, rotatable: true },
        { x: 220, y: 370, len: 95, angle: 150, rotatable: false },
        { x: 580, y: 370, len: 95, angle: 30, rotatable: false }
      ],
      staticOres: [
        { col: 11, row: 8 },
        { col: 28, row: 17 }
      ],
      movingOres: [
        { x: 320, y: 160, vx: 120, vy: 90, r: 13 },
        { x: 480, y: 360, vx: -120, vy: -90, r: 13 }
      ],
      tremor: { interval: 4.0, warnTime: 1.4, activeTime: 0.95, radius: 90, count: 2, chaotic: true },
      waves: { interval: 6.2, warnTime: 1.45, speed: 270, thickness: 28 },
      bossCore: null
    },
    {
      id: 18,
      name: "Extreme Rebound",
      desc: "Increase movement speed and bumper complexity.",
      ruleSummary: "Capture 70% • High-speed ricochet maze • 3+ rebounds per loop",
      speed: 295,
      targetMin: 70,
      targetMax: null,
      minRebounds: 3,
      timeLimit: 155,
      portableBumpers: 4,
      walls: [
        { col: 9, row: 7, w: 2, h: 4 },
        { col: 29, row: 15, w: 2, h: 4 }
      ],
      bumpers: [
        { x: 250, y: 140, len: 95, angle: 22.5, rotatable: false },
        { x: 550, y: 140, len: 95, angle: 157.5, rotatable: false },
        { x: 400, y: 260, len: 105, angle: 45, rotatable: true },
        { x: 250, y: 380, len: 95, angle: 135, rotatable: true },
        { x: 550, y: 380, len: 95, angle: 45, rotatable: false },
        { x: 140, y: 260, len: 80, angle: 70, rotatable: true }
      ],
      staticOres: [
        { col: 20, row: 6 },
        { col: 20, row: 19 }
      ],
      movingOres: [
        { x: 320, y: 220, vx: 135, vy: 85, r: 13 },
        { x: 480, y: 300, vx: -135, vy: -85, r: 13 }
      ],
      tremor: { interval: 4.8, warnTime: 1.4, activeTime: 0.9, radius: 80, count: 1, chaotic: true },
      waves: null,
      bossCore: null
    },
    {
      id: 19,
      name: "Final Preparation",
      desc: "Combine all previous mechanics. Introduce a challenging territory target.",
      ruleSummary: "Capture 75% • All hazards active • 3+ rebounds per loop",
      speed: 305,
      targetMin: 75,
      targetMax: null,
      minRebounds: 3,
      timeLimit: 160,
      portableBumpers: 4,
      walls: [
        { col: 11, row: 6, w: 4, h: 2 },
        { col: 25, row: 6, w: 4, h: 2 },
        { col: 11, row: 18, w: 4, h: 2 },
        { col: 25, row: 18, w: 4, h: 2 }
      ],
      bumpers: [
        { x: 200, y: 260, len: 95, angle: 55, rotatable: true },
        { x: 600, y: 260, len: 95, angle: 125, rotatable: true },
        { x: 400, y: 150, len: 100, angle: 25, rotatable: false },
        { x: 400, y: 370, len: 100, angle: 155, rotatable: false },
        { x: 400, y: 260, len: 85, angle: 45, rotatable: true }
      ],
      staticOres: [
        { col: 7, row: 13 },
        { col: 32, row: 13 }
      ],
      movingOres: [
        { x: 280, y: 180, vx: 140, vy: 95, r: 13 },
        { x: 520, y: 340, vx: -140, vy: -95, r: 13 },
        { x: 400, y: 90, vx: 120, vy: 0, r: 12 }
      ],
      tremor: { interval: 4.2, warnTime: 1.35, activeTime: 0.9, radius: 85, count: 2, chaotic: true },
      waves: { interval: 5.8, warnTime: 1.4, speed: 285, thickness: 28 },
      bossCore: null
    },
    {
      id: 20,
      name: "Cobalt Mine Master",
      desc: "Final boss-style arcade challenge. Complex grid. Multiple angled bumpers.",
      ruleSummary: "BOSS PHASE: Capture 85% around the Cobalt Core • 3+ rebounds",
      speed: 315,
      targetMin: 85,
      targetMax: null,
      minRebounds: 3,
      timeLimit: 180,
      portableBumpers: 4,
      walls: [
        { col: 8, row: 4, w: 3, h: 2 },
        { col: 29, row: 4, w: 3, h: 2 },
        { col: 8, row: 20, w: 3, h: 2 },
        { col: 29, row: 20, w: 3, h: 2 }
      ],
      bumpers: [
        { x: 185, y: 195, len: 95, angle: 40, rotatable: false },
        { x: 615, y: 195, len: 95, angle: 140, rotatable: false },
        { x: 185, y: 325, len: 95, angle: 140, rotatable: true },
        { x: 615, y: 325, len: 95, angle: 40, rotatable: true },
        { x: 400, y: 105, len: 95, angle: 20, rotatable: true },
        { x: 400, y: 415, len: 95, angle: 160, rotatable: true }
      ],
      staticOres: [
        { col: 6, row: 13 },
        { col: 33, row: 13 }
      ],
      movingOres: [
        { x: 250, y: 260, vx: 130, vy: 110, r: 13 },
        { x: 550, y: 260, vx: -130, vy: -110, r: 13 },
        { x: 400, y: 170, vx: 145, vy: 55, r: 12 }
      ],
      tremor: { interval: 3.8, warnTime: 1.35, activeTime: 0.9, radius: 85, count: 2, chaotic: true },
      waves: { interval: 5.0, warnTime: 1.35, speed: 300, thickness: 30 },
      bossCore: { x: 400, y: 260, r: 30, pulseInterval: 4.5 }
    }
  ];

  function get(num) {
    return PHASES[Math.max(0, Math.min(PHASES.length - 1, num - 1))];
  }

  return { PHASES, get };
})();
