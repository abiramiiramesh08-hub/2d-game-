window.CobaltAudio = (() => {
  let ctx = null;
  let sfxEnabled = true;
  let musicEnabled = true;
  let musicTimer = null;
  let stepIndex = 0;
  let intensity = 1; // 1 = normal, 2 = deep, 3 = boss/high phase

  // Deep mine minor pentatonic / Dorian synth bass & pulse notes (Hz)
  const BASS_SEQ = [55.0, 55.0, 65.41, 73.42, 55.0, 82.41, 73.42, 61.74];
  const ARP_SEQ = [220, 261.63, 329.63, 293.66, 392.0, 329.63, 261.63, 246.94];

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setSettings(sfx, music) {
    sfxEnabled = sfx;
    musicEnabled = music;
    if (!musicEnabled) {
      stopMusic();
    } else {
      startMusic();
    }
  }

  function setIntensity(level) {
    intensity = Math.max(1, Math.min(3, level));
  }

  function playTone(freq, duration, type = "sine", volume = 0.14, slideTo = null) {
    if (!sfxEnabled) return;
    const ac = ensureContext();
    if (!ac) return;

    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function sfxLaunch() {
    playTone(210, 0.16, "triangle", 0.14, 480);
  }

  function sfxRebound(combo = 1) {
    const base = 420 * Math.pow(1.12, Math.min(combo - 1, 8));
    playTone(base, 0.13, "triangle", 0.16, base * 1.28);
    playTone(base * 1.5, 0.08, "sine", 0.07);
  }

  function sfxWallBounce() {
    playTone(170, 0.09, "square", 0.06, 120);
  }

  function sfxCapture(cellsCount = 20) {
    const notes = cellsCount > 80 ? [329.63, 440, 523.25, 659.25] : [329.63, 440, 523.25];
    notes.forEach((n, idx) => {
      setTimeout(() => playTone(n, 0.22, "triangle", 0.14), idx * 55);
    });
  }

  function sfxPlaceBumper() {
    playTone(300, 0.08, "sine", 0.1, 450);
  }

  function sfxRotateBumper() {
    playTone(540, 0.05, "sine", 0.07, 620);
  }

  function sfxTremorWarn() {
    playTone(95, 0.28, "sawtooth", 0.06, 75);
  }

  function sfxTremorActive() {
    playTone(72, 0.32, "sawtooth", 0.1, 44);
  }

  function sfxHit() {
    playTone(190, 0.28, "sawtooth", 0.18, 52);
    setTimeout(() => playTone(115, 0.25, "square", 0.12, 42), 60);
  }

  function sfxError() {
    playTone(220, 0.14, "sawtooth", 0.11, 150);
  }

  function sfxVictory() {
    const fanfare = [392, 493.88, 587.33, 783.99];
    fanfare.forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.26, "triangle", 0.16), idx * 90);
    });
  }

  function sfxGameOver() {
    const desc = [330, 277.18, 220, 146.83];
    desc.forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.28, "sawtooth", 0.12), idx * 120);
    });
  }

  function sfxClick() {
    playTone(620, 0.05, "sine", 0.07, 740);
  }

  function sfxPauseOpen() {
    playTone(523.25, 0.09, "triangle", 0.11, 440);
    setTimeout(() => playTone(349.23, 0.14, "sine", 0.09, 293.66), 55);
  }

  function startMusic() {
    if (!musicEnabled || musicTimer) return;
    const ac = ensureContext();
    if (!ac) return;

    const intervalMs = intensity >= 3 ? 210 : intensity === 2 ? 250 : 290;
    musicTimer = setInterval(() => {
      if (!musicEnabled || !ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;

      // Deep sub-mine bass pulse
      const bassFreq = BASS_SEQ[stepIndex % BASS_SEQ.length];
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = intensity >= 2 ? 320 : 210;

      bOsc.type = "sawtooth";
      bOsc.frequency.setValueAtTime(bassFreq, now);
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.045, now + 0.02);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

      bOsc.connect(filter);
      filter.connect(bGain);
      bGain.connect(ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.25);

      // Subtle crystalline cobalt arpeggio on alternating steps
      if (stepIndex % 2 === 0 || intensity >= 2) {
        const arpFreq = ARP_SEQ[(stepIndex + (intensity >= 3 ? 2 : 0)) % ARP_SEQ.length];
        const aOsc = ctx.createOscillator();
        const aGain = ctx.createGain();
        aOsc.type = "sine";
        aOsc.frequency.setValueAtTime(arpFreq, now);
        aGain.gain.setValueAtTime(0.001, now);
        aGain.gain.linearRampToValueAtTime(0.022, now + 0.015);
        aGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
        aOsc.connect(aGain);
        aGain.connect(ctx.destination);
        aOsc.start(now);
        aOsc.stop(now + 0.2);
      }

      stepIndex++;
    }, intervalMs);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function refreshMusicTempo() {
    if (musicEnabled) {
      stopMusic();
      startMusic();
    }
  }

  return {
    ensureContext,
    setSettings,
    setIntensity,
    startMusic,
    stopMusic,
    refreshMusicTempo,
    sfxLaunch,
    sfxRebound,
    sfxWallBounce,
    sfxCapture,
    sfxPlaceBumper,
    sfxRotateBumper,
    sfxTremorWarn,
    sfxTremorActive,
    sfxHit,
    sfxError,
    sfxVictory,
    sfxGameOver,
    sfxClick,
    sfxPauseOpen
  };
})();
