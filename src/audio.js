(() => {
  'use strict';

  const PREFS_KEY = 'armor_hero_audio_prefs_v1';

  let audioCtx = null;
  let sfxBus = null;
  let bgmBus = null;
  let bgmFilter = null;
  let sharedNoiseBuf = null;

  let sfxOn = true;
  let bgmOn = true;
  let bgmMode = 'idle'; // 'idle' | 'combat' | 'boss'
  let bgmMuffled = false;
  let bgmTimerId = null;
  let nextStepTime = 0;
  let stepIndex = 0;

  // Load saved audio preferences
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (typeof p.sfxOn === 'boolean') sfxOn = p.sfxOn;
      if (typeof p.bgmOn === 'boolean') bgmOn = p.bgmOn;
    }
  } catch { /* ignore storage errors */ }

  function savePrefs() {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify({ sfxOn, bgmOn }));
    } catch { /* ignore storage errors */ }
  }

  function ensureAudio(allowEvenIfSfxMuted = false) {
    if (!allowEvenIfSfxMuted && !sfxOn && !bgmOn) return null;
    try {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        audioCtx = new Ctx();

        sfxBus = audioCtx.createGain();
        sfxBus.gain.value = sfxOn ? 1.0 : 0.0;
        sfxBus.connect(audioCtx.destination);

        bgmFilter = audioCtx.createBiquadFilter();
        bgmFilter.type = 'lowpass';
        bgmFilter.frequency.value = bgmMuffled ? 560 : 5200;
        bgmFilter.Q.value = 0.85;

        bgmBus = audioCtx.createGain();
        bgmBus.gain.value = bgmOn ? (bgmMuffled ? 0.42 : 0.78) : 0.0;

        bgmBus.connect(bgmFilter);
        bgmFilter.connect(audioCtx.destination);

        // Pre-generate 1.2s white noise buffer once and reuse across all noise SFX & drums
        const len = Math.max(1, Math.floor(audioCtx.sampleRate * 1.2));
        sharedNoiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const ch = sharedNoiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (audioCtx.state === 'suspended') void audioCtx.resume();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    if (!sfxOn) return;
    const ctx = ensureAudio();
    if (!ctx || !sfxBus) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freqStart), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t0 + duration);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(0.012, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(sfxBus);
    osc.start(t0);
    osc.stop(t0 + duration + 0.015);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
  }

  function playNoise(duration, filterFreq = 1200, gainPeak = 0.06, delay = 0) {
    if (!sfxOn) return;
    const ctx = ensureAudio();
    if (!ctx || !sfxBus || !sharedNoiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = sharedNoiseBuf;
    const maxOffset = Math.max(0, sharedNoiseBuf.duration - duration - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;

    const g = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    g.gain.setValueAtTime(gainPeak, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(sfxBus);
    src.start(t0, offset, Math.min(duration + 0.01, sharedNoiseBuf.duration - offset));
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
  }

  // ---- Dynamic Adaptive Tokusatsu Synth BGM (Zero External Audio Files) ----
  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // Heroic D-minor tokusatsu progression: Dm -> Bb -> C -> A7 (32 sixteenth steps = 2 bars, looped over 64 steps)
  const COMBAT_BASS = [
    38, 0, 38, 50, 38, 0, 45, 38, 38, 0, 50, 0, 45, 0, 41, 0,
    34, 0, 34, 46, 34, 0, 41, 34, 36, 0, 36, 48, 33, 0, 40, 45
  ];
  const COMBAT_LEAD = [
    62, 0, 65, 0, 69, 0, 67, 65, 62, 0, 69, 0, 74, 0, 72, 69,
    70, 0, 69, 65, 62, 0, 65, 69, 67, 0, 64, 0, 69, 0, 67, 64
  ];
  const BOSS_BASS = [
    38, 38, 50, 38, 41, 38, 45, 38, 38, 38, 50, 45, 44, 0, 41, 38,
    34, 34, 46, 34, 36, 36, 48, 36, 33, 33, 45, 33, 40, 43, 45, 48
  ];
  const BOSS_LEAD = [
    74, 0, 72, 74, 77, 0, 76, 74, 72, 0, 69, 72, 74, 72, 69, 0,
    70, 0, 74, 70, 72, 0, 76, 72, 73, 0, 76, 79, 81, 0, 79, 76
  ];

  function scheduleBgmTone(t0, freq, dur, type, peak, detune = 0) {
    if (!audioCtx || !bgmBus) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (detune) osc.detune.setValueAtTime(detune, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(bgmBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.015);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
  }

  function scheduleBgmKick(t0, strong = false) {
    if (!audioCtx || !bgmBus) return;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(strong ? 150 : 132, t0);
    osc.frequency.exponentialRampToValueAtTime(38, t0 + 0.11);
    g.gain.setValueAtTime(strong ? 0.13 : 0.1, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
    osc.connect(g);
    g.connect(bgmBus);
    osc.start(t0);
    osc.stop(t0 + 0.14);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
  }

  function scheduleBgmHat(t0, open = false, strong = false) {
    if (!audioCtx || !bgmBus || !sharedNoiseBuf) return;
    const dur = open ? 0.09 : 0.032;
    const src = audioCtx.createBufferSource();
    src.buffer = sharedNoiseBuf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = open ? 5800 : 7800;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(strong ? 0.038 : 0.022, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(bgmBus);
    src.start(t0, 0.1, dur + 0.01);
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
  }

  function scheduleBgmSnare(t0) {
    if (!audioCtx || !bgmBus || !sharedNoiseBuf) return;
    const src = audioCtx.createBufferSource();
    src.buffer = sharedNoiseBuf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 0.9;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.055, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);
    src.connect(filter);
    filter.connect(g);
    g.connect(bgmBus);
    src.start(t0, 0.25, 0.1);
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
    scheduleBgmTone(t0, 210, 0.07, 'triangle', 0.045);
  }

  function scheduleBgmStep(idx, t0) {
    const isBoss = bgmMode === 'boss';
    const stepDur = 60 / (isBoss ? 152 : 138) / 4; // 16th note
    const pos = idx % 32;
    const bar = Math.floor(idx / 16) % 4;

    // Drums: driving tokusatsu rock/electro beat
    if (pos % 4 === 0) scheduleBgmKick(t0, isBoss);
    if (isBoss && (pos % 16 === 6 || pos % 16 === 14)) scheduleBgmKick(t0, false);
    if (pos % 8 === 4) scheduleBgmSnare(t0);
    if (isBoss ? (pos % 2 === 1 || pos % 4 === 2) : (pos % 2 === 1)) {
      scheduleBgmHat(t0, pos % 8 === 6, isBoss);
    }

    // Bass pulse
    const bassMidi = (isBoss ? BOSS_BASS : COMBAT_BASS)[pos];
    if (bassMidi > 0) {
      scheduleBgmTone(t0, midiToFreq(bassMidi), stepDur * 1.45, 'sawtooth', isBoss ? 0.046 : 0.036);
      scheduleBgmTone(t0, midiToFreq(bassMidi - 12), stepDur * 1.35, 'triangle', 0.045);
    }

    // Heroic synth lead (plays on bars 0-1 and 2-3 with subtle octave lift on boss/bar 3)
    const leadMidi = (isBoss ? BOSS_LEAD : COMBAT_LEAD)[pos];
    if (leadMidi > 0) {
      const lift = (!isBoss && bar === 1) ? 0 : 0;
      const f = midiToFreq(leadMidi + lift);
      scheduleBgmTone(t0, f, stepDur * 1.85, isBoss ? 'sawtooth' : 'square', isBoss ? 0.025 : 0.018, 5);
      scheduleBgmTone(t0, f, stepDur * 1.85, 'triangle', isBoss ? 0.026 : 0.022, -5);
    }

    // Subtle fifth pad accent on beat 1 of each bar
    if (pos % 16 === 0) {
      const root = pos === 0 ? 50 : 46;
      scheduleBgmTone(t0, midiToFreq(root), stepDur * 7.5, 'triangle', 0.022);
      scheduleBgmTone(t0, midiToFreq(root + 7), stepDur * 7.5, 'sine', 0.016);
    }
  }

  function bgmTick() {
    if (!bgmOn || bgmMode === 'idle' || !audioCtx || audioCtx.state !== 'running') return;
    const stepDur = 60 / (bgmMode === 'boss' ? 152 : 138) / 4;
    const lookAhead = 0.14;
    if (nextStepTime < audioCtx.currentTime - 0.1) {
      nextStepTime = audioCtx.currentTime + 0.03;
    }
    while (nextStepTime < audioCtx.currentTime + lookAhead) {
      scheduleBgmStep(stepIndex, nextStepTime);
      nextStepTime += stepDur;
      stepIndex = (stepIndex + 1) % 64;
    }
  }

  function syncBgmFilterAndBus() {
    if (!audioCtx || !bgmBus || !bgmFilter) return;
    const now = audioCtx.currentTime;
    const targetGain = (!bgmOn || bgmMode === 'idle') ? 0.0 : (bgmMuffled ? 0.36 : 0.78);
    const targetFreq = bgmMuffled ? 520 : (bgmMode === 'boss' ? 6800 : 5000);
    bgmBus.gain.setTargetAtTime(targetGain, now, 0.08);
    bgmFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
  }

  function startBgmSchedulerIfNeeded() {
    if (bgmTimerId !== null) return;
    bgmTimerId = window.setInterval(bgmTick, 45);
  }

  function stopBgmScheduler() {
    if (bgmTimerId !== null) {
      window.clearInterval(bgmTimerId);
      bgmTimerId = null;
    }
  }

  function setBgmState(mode, muffled = false) {
    const modeChanged = mode !== bgmMode;
    bgmMode = mode || 'idle';
    bgmMuffled = !!muffled;
    if (bgmMode === 'idle') {
      syncBgmFilterAndBus();
      stopBgmScheduler();
      return;
    }
    if (bgmOn) {
      const ctx = ensureAudio(true);
      if (ctx) {
        if (modeChanged) {
          nextStepTime = ctx.currentTime + 0.04;
          stepIndex = 0;
        }
        startBgmSchedulerIfNeeded();
      }
    }
    syncBgmFilterAndBus();
  }

  function setSfxEnabled(on) {
    sfxOn = !!on;
    if (sfxBus && audioCtx) sfxBus.gain.setTargetAtTime(sfxOn ? 1.0 : 0.0, audioCtx.currentTime, 0.02);
    savePrefs();
  }

  function setBgmEnabled(on) {
    bgmOn = !!on;
    if (bgmOn && bgmMode !== 'idle') {
      const ctx = ensureAudio(true);
      if (ctx) {
        nextStepTime = ctx.currentTime + 0.04;
        startBgmSchedulerIfNeeded();
      }
    } else if (!bgmOn) {
      stopBgmScheduler();
    }
    syncBgmFilterAndBus();
    savePrefs();
  }

  // ---- Layered Hero-Differentiated Tokusatsu Action SFX ----
  const sfx = {
    slash(stage = 0, heroId = 'yanlong') {
      if (heroId === 'emperor') {
        playNoise(0.1, 2200 + stage * 420, 0.058);
        playTone(460 + stage * 130, 210, 0.11, 'triangle', 0.062);
        playTone(920 + stage * 220, 1480 + stage * 180, 0.095, 'sine', 0.042, 0.012);
        if (stage === 2) {
          playTone(784, 1568, 0.16, 'triangle', 0.052, 0.025);
        }
      } else if (heroId === 'fengying') {
        playNoise(0.075, 2400 + stage * 420, 0.05);
        playTone(540 + stage * 110, 220, 0.075, 'sine', 0.042);
      } else if (heroId === 'heixi') {
        playNoise(0.11, 1050 + stage * 220, 0.058);
        playTone(260 + stage * 45, 95, 0.11, 'triangle', 0.062);
      } else if (heroId === 'dihu') {
        playNoise(0.095, 1180 + stage * 260, 0.062);
        playTone(230 + stage * 55, 84, 0.1, 'sawtooth', 0.052);
      } else if (heroId === 'xueao') {
        playNoise(0.12, 1650 + stage * 280, 0.065);
        playTone(195 + stage * 40, 68, 0.13, 'sawtooth', 0.062);
        playTone(920 + stage * 130, 480, 0.07, 'square', 0.025, 0.015);
      } else {
        playNoise(0.09, 1500 + stage * 350, 0.055);
        playTone(320 + stage * 70, 120, 0.09, 'sawtooth', 0.045);
      }
    },
    hit(heavy = false, heroId = 'yanlong') {
      if (heroId === 'emperor') {
        playTone(heavy ? 180 : 240, heavy ? 54 : 82, heavy ? 0.13 : 0.085, 'triangle', heavy ? 0.11 : 0.072);
        playTone(heavy ? 1320 : 980, 520, 0.08, 'sine', 0.04);
        playNoise(0.055, heavy ? 1100 : 1850, heavy ? 0.07 : 0.045);
      } else if (heroId === 'xueao') {
        playTone(heavy ? 155 : 205, heavy ? 44 : 66, heavy ? 0.13 : 0.085, 'sawtooth', heavy ? 0.1 : 0.068);
        playTone(heavy ? 1120 : 880, 420, 0.06, 'triangle', 0.032);
        playNoise(0.055, heavy ? 920 : 1600, heavy ? 0.07 : 0.045);
      } else if (heroId === 'fengying') {
        playTone(heavy ? 280 : 340, heavy ? 92 : 130, heavy ? 0.09 : 0.065, 'triangle', heavy ? 0.085 : 0.062);
        playNoise(0.04, heavy ? 1700 : 2300, heavy ? 0.055 : 0.038);
      } else {
        playTone(heavy ? 185 : 230, heavy ? 52 : 74, heavy ? 0.12 : 0.08, 'triangle', heavy ? 0.11 : 0.075);
        playNoise(0.05, heavy ? 780 : 1400, heavy ? 0.07 : 0.045);
      }
    },
    dash(heroId = 'yanlong') {
      if (heroId === 'emperor') {
        playNoise(0.13, 3200, 0.068);
        playTone(580, 1680, 0.11, 'sine', 0.058);
        playTone(1120, 420, 0.14, 'triangle', 0.055, 0.03);
      } else if (heroId === 'fengying') {
        playNoise(0.11, 2900, 0.058);
        playTone(760, 290, 0.1, 'sine', 0.045);
      } else if (heroId === 'dihu') {
        playNoise(0.13, 1200, 0.068);
        playTone(180, 420, 0.11, 'triangle', 0.06);
      } else if (heroId === 'heixi' || heroId === 'xueao') {
        playNoise(0.14, 980, 0.07);
        playTone(220, 72, 0.14, 'triangle', 0.072);
      } else {
        playNoise(0.14, 2100, 0.065);
        playTone(460, 180, 0.12, 'sine', 0.04);
      }
    },
    emperorShield() {
      [523, 659, 784, 1046].forEach((f, i) => playTone(f, f * 1.06, 0.24, 'sine', 0.052, i * 0.035));
      playNoise(0.16, 2600, 0.05);
    },
    emperorLaser() {
      playTone(1420, 420, 0.14, 'sawtooth', 0.05);
      playTone(1880, 960, 0.12, 'sine', 0.048, 0.01);
      playNoise(0.08, 3200, 0.045);
    },
    emperorSpear(idx = 0) {
      const notes = [523, 587, 659, 784, 880];
      const f = notes[idx % notes.length];
      playTone(f * 2, f * 0.5, 0.2, 'sawtooth', 0.062);
      playTone(145 + idx * 14, 42, 0.24, 'triangle', 0.105, 0.04);
      playNoise(0.16, 1100 + idx * 240, 0.075, 0.03);
    },
    emperorFiveSaints(idx = 0) {
      const notes = [523, 587, 659, 784, 1046];
      const f = notes[idx % notes.length];
      playTone(f, f * 1.25, 0.22, 'triangle', 0.068);
      playTone(f * 1.5, f * 2.0, 0.18, 'sine', 0.052, 0.03);
      playTone(170, 52, 0.22, 'sawtooth', 0.085, 0.02);
      playNoise(0.15, 1400 + idx * 280, 0.068, 0.02);
    },
    emperorFinalSlash() {
      playTone(180, 32, 0.62, 'sawtooth', 0.14);
      playTone(1046, 523, 0.48, 'triangle', 0.085, 0.03);
      [523, 659, 784, 1046, 1568].forEach((f, i) => playTone(f, f * 1.03, 0.42, 'sine', 0.046, 0.04 + i * 0.028));
      playNoise(0.46, 980, 0.12);
    },
    perfectEvade() {
      playTone(680, 1180, 0.14, 'sine', 0.07);
      playTone(920, 1560, 0.18, 'triangle', 0.05, 0.05);
    },
    boomerangThrow() {
      playNoise(0.18, 1750, 0.075);
      playTone(340, 620, 0.12, 'sawtooth', 0.055);
      playTone(620, 380, 0.15, 'triangle', 0.05, 0.11);
    },
    boomerangSpin() {
      playNoise(0.12, 2200, 0.045);
      playTone(480, 560, 0.1, 'sine', 0.035);
    },
    boomerangCatch() {
      playTone(540, 880, 0.09, 'triangle', 0.055);
    },
    bow() {
      playTone(640, 980, 0.08, 'triangle', 0.045);
      playNoise(0.06, 2600, 0.035);
    },
    flamePunch(heroId = 'yanlong') {
      if (heroId === 'xueao') {
        playTone(130, 520, 0.11, 'sawtooth', 0.085);
        playTone(980, 260, 0.2, 'square', 0.045, 0.05);
        playNoise(0.22, 1300, 0.09, 0.04);
      } else if (heroId === 'heixi') {
        playTone(170, 58, 0.26, 'triangle', 0.12);
        playNoise(0.24, 680, 0.1, 0.02);
      } else {
        playTone(150, 420, 0.09, 'sawtooth', 0.085);
        playTone(220, 62, 0.24, 'triangle', 0.12, 0.05);
        playNoise(0.22, 860, 0.095, 0.04);
      }
    },
    ultCharge() {
      playTone(220, 660, 0.34, 'sawtooth', 0.075);
      playTone(440, 880, 0.28, 'triangle', 0.065, 0.06);
    },
    ultBoom(heroId = 'yanlong') {
      playTone(heroId === 'xueao' ? 135 : 160, 38, 0.48, 'sawtooth', 0.13);
      playNoise(0.38, heroId === 'fengying' ? 1600 : 720, 0.11);
      playTone(heroId === 'fengying' ? 980 : 720, 360, 0.3, 'triangle', 0.075, 0.04);
    },
    crystal(combo = 0) {
      const f = Math.min(1480, 740 + combo * 35);
      playTone(f, f * 1.38, 0.085, 'sine', 0.042);
    },
    levelUp() {
      [523, 659, 784, 1046].forEach((f, i) => playTone(f, f * 1.03, 0.2, 'triangle', 0.06, i * 0.065));
    },
    evolution() {
      [440, 554, 659, 880, 1108].forEach((f, i) => playTone(f, f * 1.04, 0.26, 'sawtooth', 0.055, i * 0.06));
    },
    bossSpawn() {
      playTone(130, 52, 0.6, 'sawtooth', 0.12);
      playTone(195, 78, 0.55, 'triangle', 0.09, 0.12);
    },
    hurt() {
      playTone(130, 55, 0.16, 'sawtooth', 0.1);
      playNoise(0.11, 520, 0.07);
    },
    slam() {
      playTone(115, 36, 0.25, 'triangle', 0.12);
      playNoise(0.18, 420, 0.085);
    },
    victory() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => playTone(f, f * 1.02, 0.28, 'triangle', 0.07, i * 0.09));
    }
  };

  window.ArmorAudio = {
    ensureAudio,
    playTone,
    playNoise,
    sfx,
    setSfxEnabled,
    setBgmEnabled,
    isSfxEnabled: () => sfxOn,
    isBgmEnabled: () => bgmOn,
    setBgmState
  };
})();
